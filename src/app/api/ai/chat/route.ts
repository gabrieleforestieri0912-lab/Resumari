import { NextResponse } from 'next/server';
import { getServiceClient, TABLES } from '@/lib/supabase';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import {
  DEFAULT_AI_MODEL,
  VISION_AI_MODEL,
  aiErrorMessage,
  generateChatCompletion,
  streamChatCompletion,
} from '@/lib/ai';
import { createSseStream } from '@/lib/sse';
import { getAuthenticatedUser } from '@/lib/auth';
import { hasEnoughCredits, deductCredits, CREDIT_COSTS, creditsExhaustedMessage } from '@/lib/credits';
import { getVideoContext, getVideoDetails, getYouTubeVideoId } from '@/lib/youtube';
import { sanitizeChatHistory, type HistoryTurn } from '@/lib/chat-history';
import { AI_EFFORTS, parseEffort } from '@/lib/ai-preferences';
import { channelsPromptLine, getUserChannels } from '@/lib/youtube-account';
import {
  buildTimedTranscript,
  TS_PROMPT_RULES,
  LOCATE_PROMPT_RULES,
  CONDENSED_TRANSCRIPT_NOTE,
  LOCATE_TRANSCRIPT_CHAR_BUDGET,
  isLocateQuestion,
  parseClientTranscript,
  NO_TRANSCRIPT_MESSAGE,
} from '@/lib/timestamps';

/**
 * Endpoint API per la chat AI.
 * Gestisce l'input dell'utente, il contesto (video/documenti/immagini) e la generazione della risposta.
 */
export async function POST(request: Request) {
  // 1. Controllo Rate Limit per prevenire abusi
  const ip = getClientIp(request.headers);
  const { success: rlSuccess } = rateLimit(ip);
  if (!rlSuccess) return NextResponse.json({ message: 'Troppe richieste' }, { status: 429 });

  // 2. Autenticazione utente
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ message: 'Non autorizzato' }, { status: 401 });

  // `?mode=prepare`: il client usa un modello locale sul proprio computer, che
  // il server non può raggiungere. La route prepara solo i messaggi (prompt,
  // trascrizione, cronologia) e non chiama l'AI: niente crediti consumati.
  const prepareOnly = new URL(request.url).searchParams.get('mode') === 'prepare';

  // 3. Verifica disponibilità crediti (pool mensile del piano dell'utente)
  if (!prepareOnly && !hasEnoughCredits(user, CREDIT_COSTS.chat)) {
    return NextResponse.json(
      {
        error: 'insufficient_credits',
        message: creditsExhaustedMessage(user.plan),
        plan: user.plan || 'free',
        credits: Number(user.credits) || 0,
      },
      { status: 403 }
    );
  }

  try {
    let message = '';
    let providedVideoId: string | undefined;
    let documentContext = '';
    let imageDataUrl: string | null = null;
    // Messaggi precedenti della conversazione: senza, le domande di seguito
    // ("spiegami meglio il secondo punto") non avevano contesto.
    let history: HistoryTurn[] = [];
    // Impegno scelto nella chat: quanto contesto e quanto ragionamento.
    let effortValue: unknown;
    let clientTranscript: ReturnType<typeof parseClientTranscript> = null;

    // Parsing del corpo della richiesta (supporta JSON e multipart/form-data per le immagini)
    if (request.headers.get('content-type')?.includes('multipart/form-data')) {
      const formData = await request.formData();
      message = String(formData.get('message') || '');
      history = sanitizeChatHistory(formData.get('history'));
      effortValue = formData.get('effort');
      clientTranscript = parseClientTranscript(formData.get('transcript'));
      providedVideoId = String(formData.get('videoId') || '') || undefined;
      documentContext = String(formData.get('documentContext') || '');
      const image = formData.get('image');

      if (image instanceof File) {
        if (!image.type.startsWith('image/')) {
          return NextResponse.json({ message: 'È possibile allegare solo immagini.' }, { status: 400 });
        }
        if (image.size > 10 * 1024 * 1024) {
          return NextResponse.json({ message: 'L’immagine non può superare 10 MB.' }, { status: 400 });
        }
        // Senza XKIRO_VISION_MODEL / VISION_AI_MODEL l'analisi immagini è disabilitata.
        if (!VISION_AI_MODEL) {
          return NextResponse.json(
            { message: "L'analisi delle immagini non è disponibile in questo momento: invia la domanda come testo." },
            { status: 400 },
          );
        }
        const bytes = Buffer.from(await image.arrayBuffer()).toString('base64');
        imageDataUrl = `data:${image.type};base64,${bytes}`;
      }
    } else {
      const body = await request.json();
      message = String(body.message || '');
      providedVideoId = body.videoId;
      documentContext = body.documentContext || '';
      history = sanitizeChatHistory(body.history);
      effortValue = body.effort;
      clientTranscript = parseClientTranscript(body.transcript);
    }

    const effort = AI_EFFORTS[parseEffort(effortValue)];

    if (!message.trim() && !imageDataUrl) {
      return NextResponse.json({ message: 'Inserisci un messaggio o allega un’immagine.' }, { status: 400 });
    }

    // Identificazione del video (se presente nel messaggio o fornito esplicitamente)
    const videoId = providedVideoId || getYouTubeVideoId(message);

    let systemPrompt = "Sei Resumari, un assistente AI esperto in riassunti video e analisi documenti. Rispondi in italiano.";
    systemPrompt +=
      "\nFormattazione obbligatoria (markdown): struttura ogni risposta con titoli di varie grandezze (## per le sezioni, ### per i sottotitoli), paragrafi brevi separati da righe vuote, elenchi puntati per i punti chiave e grassetto/italic per evidenziare i concetti importanti. Mai un muro di testo lineare." +
      "\nQuando citi momenti specifici di un video, usa il formato [MM:SS Titolo breve della sezione] (es. [01:23 Introduzione]).";
    // Canali collegati in Impostazioni → YouTube: "il mio canale" ha un significato.
    try {
      systemPrompt += channelsPromptLine(await getUserChannels(user.id));
    } catch {
      // Tabella non ancora migrata o database irraggiungibile: la chat funziona lo stesso.
    }
    systemPrompt += effort.instruction;
    let contextData = "";

    // Aggiunta del contesto da documenti
    if (documentContext) {
      contextData = `DOCUMENTO CONTESTO:\n${documentContext}\n\n`;
      systemPrompt += "\nAnalizza il testo del documento fornito come contesto per rispondere alla domanda.";
    }

    // Aggiunta del contesto da video (trascrizione con tempi reali e dettagli)
    if (videoId) {
      // La chat ha già la trascrizione del video attivo e la rimanda: usarla
      // evita di riscaricarla da YouTube, che oltre un certo numero di
      // richieste risponde 429. Altrimenti si scarica (con cache).
      const { transcript: transcriptData, details } = clientTranscript
        ? { transcript: { transcript: clientTranscript }, details: await getVideoDetails(videoId) }
        : await getVideoContext(videoId);
      // I tempi viaggiano con il testo: senza secondi nel contesto il modello
      // se li inventa, e il link porta nel punto sbagliato del video.
      // Chi chiede "dove/quando ne parla?" ha bisogno di granularità fine e
      // della trascrizione intera: blocchi da 10s e budget maggiore, così il
      // punto indicato è quello reale e non un arrotondamento — e i video
      // lunghi non vengono troncati proprio nella seconda metà.
      const locateMode = isLocateQuestion(message);
      const timed = buildTimedTranscript(
        transcriptData?.transcript,
        locateMode
          ? { windowSeconds: 10, maxChars: Math.max(effort.locateChars, LOCATE_TRANSCRIPT_CHAR_BUDGET) }
          : { maxChars: effort.transcriptChars },
      );

      if (timed.text) {
        contextData += `VIDEO: ${details?.title || videoId}\nTRASCRIZIONE (ogni riga è preceduta dal suo tempo reale):\n${timed.text}`;
        systemPrompt += "\nAnalizza la trascrizione del video fornita per rispondere o riassumere." + TS_PROMPT_RULES;
        if (timed.condensed) systemPrompt += CONDENSED_TRANSCRIPT_NOTE;
        if (locateMode) systemPrompt += LOCATE_PROMPT_RULES;
      } else if (!documentContext && !imageDataUrl) {
        // Da titolo e descrizione l'AI inventava contenuto e timestamp: meglio
        // dirlo, senza chiamare l'AI e senza scalare crediti.
        return NextResponse.json({ error: 'no_transcript', message: NO_TRANSCRIPT_MESSAGE }, { status: 422 });
      } else {
        systemPrompt += "\nLa trascrizione del video non è disponibile: non descrivere il video e non citare timestamp.";
      }
    }

    // Costruzione del messaggio finale per l'AI
    const userText = contextData ? `${contextData}\n\nDOMANDA: ${message}` : (message || 'Descrivi e analizza questa immagine.');
    const messages = [
      { role: 'system' as const, content: systemPrompt + (imageDataUrl ? '\nAnalizza anche l’immagine allegata in dettaglio.' : '') },
      ...history.map((turn) => ({ role: turn.role, content: turn.content })),
      {
        role: 'user' as const,
        content: imageDataUrl
          ? [
              { type: 'text' as const, text: userText },
              { type: 'image_url' as const, image_url: { url: imageDataUrl } },
            ]
          : userText,
      },
    ];

    if (prepareOnly) {
      return NextResponse.json({ messages, videoId: videoId || null });
    }

    // Selezione del modello (Vision se è presente un'immagine e se configurato)
    const aiModel = imageDataUrl && VISION_AI_MODEL ? VISION_AI_MODEL : DEFAULT_AI_MODEL;

    // Cronologia + crediti: stessi effetti di prima, condivisi fra i due regimi.
    const persist = async (aiResponse: string) => {
      const client = getServiceClient();
      const { error: saveError } = await client
        .from(TABLES.CHATS)
        .insert({
          user_id: user.id,
          video_id: videoId || null,
          chat_id: `ai-${Date.now()}`,
          title: 'AI Chat',
          messages: [
            { role: 'user', content: message, videoId: videoId || undefined },
            { role: 'assistant', content: aiResponse }
          ],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });

      if (saveError) {
        console.error('Failed to save chat:', saveError);
        return { ok: false as const, message: 'Errore nel salvataggio della chat' };
      }

      const remaining = await deductCredits(user.id, CREDIT_COSTS.chat);
      if (remaining === null) {
        return { ok: false as const, message: 'Crediti insufficienti' };
      }
      return { ok: true as const, credits: remaining };
    };

    // Streaming: il client che chiede `text/event-stream` riceve i token via
    // SSE e mostra la risposta mentre viene scritta, invece di aspettare che
    // sia completa. Le route restano JSON per tutto il resto (test, client
    // legacy, gestione errori con status code).
    if (request.headers.get('accept')?.includes('text/event-stream')) {
      return createSseStream(async ({ send, close }) => {
        let aiResponse = '';
        try {
          for await (const delta of streamChatCompletion(messages, aiModel, { reasoningEffort: effort.reasoning })) {
            aiResponse += delta;
            send('delta', { text: delta });
          }
        } catch (error) {
          console.error('Chat stream error:', error);
          send('error', { message: aiErrorMessage(error) });
          close();
          return;
        }

        const result = await persist(aiResponse);
        if (!result.ok) {
          send('error', { message: result.message });
          close();
          return;
        }
        send('done', { response: aiResponse, credits: result.credits });
        close();
      });
    }

    // Generazione della risposta tramite xKiro (le emoji dell'AI vengono
    // mantenute: nessun filtro di rimozione)
    const aiResponse = (await generateChatCompletion(messages, aiModel, { reasoningEffort: effort.reasoning })) || '';

    const result = await persist(aiResponse);
    if (!result.ok) {
      const status = result.message === 'Crediti insufficienti' ? 403 : 500;
      return NextResponse.json({ message: result.message }, { status });
    }

    return NextResponse.json({ response: aiResponse, credits: result.credits });
  } catch (error: unknown) {
    console.error('Chat API Error:', error);
    return NextResponse.json({ message: aiErrorMessage(error) }, { status: 500 });
  }
}

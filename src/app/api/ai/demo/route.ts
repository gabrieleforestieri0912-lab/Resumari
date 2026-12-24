import { NextResponse } from 'next/server';
import { aiErrorMessage, generateChatCompletion, streamChatCompletion } from '@/lib/ai';
import { createSseStream } from '@/lib/sse';
import { limitBy, getClientIp } from '@/lib/rate-limit';
import { extractYouTubeVideoId } from '@/lib/youtube-ids';
import { getVideoContext } from '@/lib/youtube';
import { buildTimedTranscript, TS_PROMPT_RULES, CONDENSED_TRANSCRIPT_NOTE, type TimedSegment } from '@/lib/timestamps';

// La demo è senza login: questi limiti fissano la spesa AI massima.
const HOUR_MS = 60 * 60 * 1000;
const DEMO_PER_IP_HOURLY = 30;
const DEMO_GLOBAL_DAILY = 2000;
const MAX_MESSAGE_LENGTH = 2000;

/**
 * Endpoint di test/demo per l'interazione con l'AI.
 * Permette di testare rapidamente la generazione di risposte senza l'intera logica di business dell'app.
 */
export async function GET() {
  return NextResponse.json({
    message: 'Demo AI endpoint',
    status: 'ok',
  });
}

/**
 * Gestisce le richieste POST per generare una risposta dall'AI.
 * Include un controllo di rate limit basato sull'indirizzo IP del client.
 */
export async function POST(request: Request) {
  // Controllo rate limit per prevenire abusi dell'endpoint demo
  const ip = getClientIp(request.headers);
  const { success: rlSuccess } = await limitBy(`demo:${ip}`, DEMO_PER_IP_HOURLY, HOUR_MS);
  if (!rlSuccess) {
    return NextResponse.json(
      { message: 'Hai raggiunto il limite della demo. Riprova tra un\'ora o registrati.' },
      { status: 429 },
    );
  }

  try {
    const { message, channel, videoId: providedVideoId } = await request.json();

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ message: 'Messaggio obbligatorio' }, { status: 400 });
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json({ message: 'Messaggio troppo lungo per la demo' }, { status: 400 });
    }

    const { success: budgetOk } = await limitBy('demo:global', DEMO_GLOBAL_DAILY, 24 * HOUR_MS);
    if (!budgetOk) {
      return NextResponse.json({ message: 'La demo è molto richiesta: riprova domani o registrati.' }, { status: 429 });
    }

    // Le istruzioni stanno solo qui: dal client arrivano dati (titolo e
    // descrizione del canale), che finiscono nel messaggio utente.
    const channelTitle = typeof channel?.title === 'string' ? channel.title.slice(0, 200) : '';
    const channelDescription = typeof channel?.description === 'string' ? channel.description.slice(0, 1000) : '';
    let systemPrompt = channelTitle
      ? 'Rispondi SEMPRE in italiano come se fossi il canale YouTube descritto nel messaggio, con risposte corpose e strutturate: apri con una panoramica, poi 2-4 sezioni con ## e ###, elenchi puntati per i punti chiave, grassetto per i concetti importanti. Parla del tuo stile, dei tuoi video più popolari, degli argomenti che tratti. Includi link ai video YouTube (formato: https://youtube.com/watch?v=VIDEOID) quando parli di un video specifico. Senza una trascrizione non scrivere timestamp: non sono verificabili.'
      : 'Rispondi in italiano con una risposta corposa e strutturata, mai di una sola riga.';

    // Il renderer della demo supporta titoli, paragrafi, elenchi e
    // grassetto/italic (niente tabelle): l'AI deve usarli sempre per
    // risposte strutturate e mai muri di testo lineari. Le risposte devono
    // essere corpose (minimo ~250 parole quando c'è un video da analizzare):
    // panoramica iniziale, 3-4 sezioni con ## e ###, elenchi puntati per i
    // punti chiave, chiusura con takeaway.
    systemPrompt +=
      '\nFormattazione obbligatoria (markdown semplice, niente tabelle, niente emoji): risposta corposa e strutturata con titoli di varie grandezze (## per le sezioni, ### per i sottotitoli), paragrafi brevi separati da righe vuote, elenchi puntati per i punti chiave e grassetto/italic per evidenziare i concetti importanti. Minimo 250 parole quando analizzi un video, mai una risposta di una sola riga.' +
      '\nQuando citi momenti specifici di un video, usa il formato [MM:SS Titolo breve della sezione] (es. [01:23 Introduzione al bootstrapping] oppure [00:45 Closure in JavaScript]). Non usare solo il secondaggio nudo, aggiungi sempre un titolo descrittivo di 2-5 parole COPIATE quasi alla lettera dalla riga di trascrizione corrispondente, così il riferimento resta verificabile.' +
      ' Chiudi OGNI risposta su un video con una sezione "## Momenti chiave" contenente un elenco puntato di 5-8 timestamp distribuiti lungo tutto il video (inizio, parte centrale e finale), uno per riga nel formato "- [MM:SS Titolo copiato dalla trascrizione]: una frase di contesto". Copia i tempi ESATTAMENTE come appaiono nelle righe [MM:SS] della trascrizione (stesso minuto e secondi, senza arrotondare né inventare), scegliendo per ogni punto la riga in cui quel contenuto viene detto davvero. Scrivili solo come testo [MM:SS Titolo], mai come HTML: il frontend li trasforma in link cliccabili.' +
      TS_PROMPT_RULES;

    // Identificazione del video: esplicito dal client o estratto dal testo
    // (stesso pattern della chat: senza trascrizione l'AI non può analizzare
    // il video — prima di questa fix il videoId veniva ignorato del tutto).
    const videoId =
      typeof providedVideoId === 'string' && /^[\w-]{11}$/.test(providedVideoId)
        ? providedVideoId
        : extractYouTubeVideoId(message);

    // Contesto video (trascrizione e dettagli): la demo è la prova gratuita,
    // quindi niente auth/crediti — solo rate limit per IP (sopra).
    let contextData = channelTitle ? `CANALE: ${channelTitle}\nDESCRIZIONE CANALE: ${channelDescription}\n\n` : '';
    let videoTitle: string | null = null;
    // Trascrizione con tempi reali: inviata al modello (che non deve inventare
    // i timestamp) e restituita al client, che la usa per riallineare i tempi
    // citati nella risposta.
    let timedSegments: TimedSegment[] = [];
    if (videoId) {
      // Cache: nella demo il video è quasi sempre lo stesso, quindi la
      // trascrizione viene scaricata da YouTube solo alla prima domanda.
      const { transcript: transcriptData, details } = await getVideoContext(videoId);
      const timed = buildTimedTranscript(transcriptData?.transcript);

      if (timed.text) {
        timedSegments = timed.segments;
        videoTitle = details?.title || videoId;
        contextData += `VIDEO: ${details?.title || videoId} (canale: ${details?.channelTitle || 'sconosciuto'})\nTRASCRIZIONE (ogni riga è preceduta dal suo tempo reale):\n${timed.text}`;
        systemPrompt += '\nAnalizza la trascrizione del video fornita per rispondere o riassumere.';
        if (timed.condensed) systemPrompt += CONDENSED_TRANSCRIPT_NOTE;
      } else if (details) {
        videoTitle = details.title;
        contextData += `TITOLO: ${details.title}\nDESCRIZIONE: ${(details.description || '').substring(0, 3000)}`;
        systemPrompt += '\nTrascrizione non disponibile, usa titolo e descrizione del video e dillo chiaramente.';
      } else {
        return NextResponse.json(
          {
            message:
              'Non riesco a caricare questo video: controlla che il link sia valido, che il video sia pubblico e che abbia i sottotitoli abilitati.',
            videoId,
          },
          { status: 422 },
        );
      }
    }

    const userText = contextData ? `${contextData}\n\nDOMANDA: ${message}` : message;
    const messages = [
      { role: 'system' as const, content: systemPrompt },
      { role: 'user' as const, content: userText },
    ];

    // Streaming SSE: il client riceve subito i metadati del video analizzato
    // (`meta`) e poi i token (`delta`), invece di aspettare la risposta intera
    // per vederla comparire di colpo.
    if (request.headers.get('accept')?.includes('text/event-stream')) {
      return createSseStream(async ({ send, close }) => {
        send('meta', {
          videoId: videoId || undefined,
          videoTitle,
          transcript: timedSegments.length > 0 ? timedSegments : undefined,
        });

        let response = '';
        try {
          for await (const delta of streamChatCompletion(messages)) {
            response += delta;
            send('delta', { text: delta });
          }
        } catch (error) {
          console.error('Demo stream error:', error);
          send('error', { message: aiErrorMessage(error) });
          close();
          return;
        }
        send('done', { response });
        close();
      });
    }

    // Generazione della risposta tramite Groq (emoji dell'AI mantenute)
    const aiResponse = (await generateChatCompletion(messages)) || '';

    return NextResponse.json({
      response: aiResponse,
      videoId: videoId || undefined,
      videoTitle,
      // Trascrizione usata dal client per verificare i timestamp della risposta.
      transcript: timedSegments.length > 0 ? timedSegments : undefined,
    });
  } catch (error: unknown) {
    console.error('Demo AI Error:', error);
    // Distingue chiave/modello/quota: senza questo tutte le cause diventavano
    // il generico "Errore durante l'elaborazione".
    return NextResponse.json({ message: aiErrorMessage(error) }, { status: 500 });
  }
}

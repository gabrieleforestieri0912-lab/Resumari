import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import DocsToc, { type TocItem } from "@/components/docs/DocsToc";
import TimestampSpecimen from "@/components/docs/TimestampSpecimen";
import { docsMono, MONO } from "@/components/docs/mono";
import { CREDIT_COSTS, PLAN_LIMITS, PLAN_NAMES, PLAN_PRICES } from "@/lib/plans";
import { API_RATE_LIMIT_PER_MINUTE, KEY_PREFIX, MAX_API_KEYS_PER_USER } from "@/lib/api-keys";

export const metadata: Metadata = {
  title: "Documentazione",
  description:
    "Come usare Resumari: trascrivere e riassumere video YouTube, fare domande con timestamp verificati, usare documenti, estensione Chrome, crediti, API REST e server MCP.",
  alternates: { canonical: "https://resumari.vercel.app/docs" },
};

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://resumari.vercel.app").replace(/\/$/, "");

/** Caratteri di un documento letti dall'AI: stesso limite di /api/document. */
const DOCUMENT_CHAR_LIMIT = 16000;

const SECTIONS: TocItem[] = [
  { id: "primi-passi", title: "Primi passi" },
  { id: "trascrivere", title: "Trascrivere un video" },
  { id: "domande", title: "Fare domande al video" },
  { id: "modello-locale", title: "Modello sul tuo computer" },
  { id: "documenti", title: "PDF e file di testo" },
  { id: "canali", title: "Canali e playlist" },
  { id: "libreria", title: "Libreria ed esportazione" },
  { id: "estensione", title: "Estensione Chrome" },
  { id: "crediti", title: "Crediti e piani" },
  { id: "api", title: "API REST" },
  { id: "mcp", title: "Server MCP" },
  { id: "account", title: "Account" },
  { id: "problemi", title: "Problemi comuni" },
];

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const integer = new Intl.NumberFormat("it-IT");

function credits(n: number) {
  return n === 1 ? "1 credito" : `${integer.format(n)} crediti`;
}

/* ------------------------------------------------------------------ */
/* Elementi tipografici                                                */
/* ------------------------------------------------------------------ */

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-zinc-200 pt-12 pb-4 first:border-t-0 first:pt-0 dark:border-zinc-800">
      <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
        <a href={`#${id}`} className="hover:underline decoration-zinc-300 underline-offset-4 dark:decoration-zinc-700">
          {title}
        </a>
      </h2>
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function H3({ children }: { children: ReactNode }) {
  return <h3 className="pt-3 text-base font-semibold text-zinc-900 dark:text-zinc-100">{children}</h3>;
}

function P({ children }: { children: ReactNode }) {
  return <p className="leading-relaxed text-zinc-700 dark:text-zinc-300">{children}</p>;
}

function List({ children, ordered = false }: { children: ReactNode; ordered?: boolean }) {
  const cls = `space-y-2 pl-5 leading-relaxed text-zinc-700 marker:text-zinc-400 dark:text-zinc-300 dark:marker:text-zinc-500 ${
    ordered ? "list-decimal" : "list-disc"
  }`;
  return ordered ? <ol className={cls}>{children}</ol> : <ul className={cls}>{children}</ul>;
}

function C({ children }: { children: ReactNode }) {
  return (
    <code className={`${MONO} rounded-md bg-zinc-100 px-1.5 py-0.5 text-[0.875em] text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100`}>
      {children}
    </code>
  );
}

function CodeBlock({ title, children }: { title?: string; children: string }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
      {title && (
        <figcaption className="border-b border-zinc-200 bg-zinc-50 px-4 py-2 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
          {title}
        </figcaption>
      )}
      <pre className={`${MONO} overflow-x-auto bg-zinc-50 p-4 text-[13px] leading-6 text-zinc-800 dark:bg-zinc-900 dark:text-zinc-200`}>
        <code>{children}</code>
      </pre>
    </figure>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
      <table className="w-full text-left text-sm">
        <thead className="bg-zinc-50 text-zinc-500 dark:bg-zinc-900">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} className="px-4 py-2.5 align-top text-zinc-700 dark:text-zinc-300">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
      {children}
    </div>
  );
}

function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="font-medium text-zinc-900 underline decoration-zinc-300 underline-offset-4 transition-colors hover:decoration-zinc-900 dark:text-zinc-100 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
    >
      {children}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Esempi API                                                          */
/* ------------------------------------------------------------------ */

const CURL_SINGLE = `curl -X POST ${APP_URL}/api/v1/transcript \\
  -H "X-API-Key: ${KEY_PREFIX}…" \\
  -H "Content-Type: application/json" \\
  -d '{"video_url": "https://www.youtube.com/watch?v=VIDEO_ID"}'`;

const RESPONSE_SINGLE = `{
  "video_id": "VIDEO_ID",
  "title": "Come preparare un esame in 30 giorni",
  "channel": "Metodo di studio",
  "duration": 1120,
  "transcript": [
    { "text": "Oggi vediamo come organizzare il ripasso", "start": 0.4, "duration": 3.1 },
    { "text": "partendo da un calendario di trenta giorni", "start": 3.5, "duration": 2.8 }
  ],
  "text": "Oggi vediamo come organizzare il ripasso partendo da…",
  "language": "it",
  "credits_used": ${CREDIT_COSTS.transcriptionApi},
  "credits_remaining": 996
}`;

const CURL_BULK = `curl -N -X POST ${APP_URL}/api/v1/transcript/bulk \\
  -H "X-API-Key: ${KEY_PREFIX}…" \\
  -H "Content-Type: application/json" \\
  -d '{"url": "https://www.youtube.com/@nomecanale"}'`;

const SSE_BULK = `event: metadata
data: {"title":"Nome canale","source":"channel","totalVideos":12,"creditsPerVideo":${CREDIT_COSTS.transcriptionApi},"creditsRequired":${12 * CREDIT_COSTS.transcriptionApi},"skippedForCredits":0}

event: batch
data: {"batchIndex":0,"videos":[{"video_id":"…","title":"…","transcript":[…],"text":"…","language":"it","success":true}],"stats":{"processed":12,"succeeded":11,"failed":1}}

event: done
data: {"stats":{"total":12,"succeeded":11,"failed":1,"credits_used":${11 * CREDIT_COSTS.transcriptionApi},"credits_remaining":976}}`;

const MCP_CONFIG = `{
  "mcpServers": {
    "resumari": {
      "type": "http",
      "url": "${APP_URL}/api/mcp"
    }
  }
}`;

/* ------------------------------------------------------------------ */
/* Pagina                                                              */
/* ------------------------------------------------------------------ */

export default function DocsPage() {
  const paidPlans = Object.keys(PLAN_PRICES);

  return (
    <div className={`${docsMono.variable} min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100`}>
      <Navbar />

      {/* Apertura: testo a sinistra, esempio di risposta a destra */}
      <header className="mx-auto grid max-w-6xl items-center gap-12 px-6 pt-32 pb-16 md:px-8 md:pt-40 lg:grid-cols-[1fr_440px] lg:gap-16">
        <div className="max-w-[56ch]">
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Come si usa Resumari</h1>
          <p className="mt-5 text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
            Resumari legge la trascrizione di un video YouTube e ti risponde citando i momenti
            esatti in cui il video lo dice. Questa guida copre la web app, l’estensione Chrome,
            i crediti, le API e il server MCP.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href="/chat"
              className="inline-flex h-11 items-center rounded-xl bg-zinc-900 px-5 font-medium text-white transition-colors hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white dark:focus-visible:outline-zinc-100"
            >
              Apri la chat
            </Link>
            <a
              href="#api"
              className="font-medium text-zinc-600 underline decoration-zinc-300 underline-offset-4 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:decoration-zinc-700 dark:hover:text-zinc-100"
            >
              Vai alle API
            </a>
          </div>
        </div>
        <TimestampSpecimen />
      </header>

      <div className="mx-auto grid max-w-6xl gap-12 px-6 pb-24 md:px-8 lg:grid-cols-[200px_1fr] lg:gap-16">
        <aside className="hidden lg:block">
          <div className="sticky top-28">
            <DocsToc items={SECTIONS} />
          </div>
        </aside>

        <main className="min-w-0 max-w-[68ch] space-y-8">
          {/* ---------------------------------------------------------- */}
          <Section id="primi-passi" title="Primi passi">
            <List ordered>
              <li>
                Crea un account dalla pagina <A href="/login">Accedi</A>, con email e password o con
                Google. Il piano {PLAN_NAMES.free} include {credits(PLAN_LIMITS.free)} per provare.
              </li>
              <li>
                Apri la <A href="/chat">chat</A>, scegli <strong className="font-medium">Chat video YouTube</strong> e
                incolla il link di un video.
              </li>
              <li>
                Quando la trascrizione è pronta, scrivi una domanda. Per esempio “Riassumi il
                video in cinque punti” o “In che punto parla dei costi?”.
              </li>
            </List>
            <P>
              Senza account puoi provare la chat dalla demo nella <A href="/">home</A>.
            </P>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="trascrivere" title="Trascrivere un video">
            <P>
              Resumari accetta i link nei formati <C>youtube.com/watch?v=…</C>, <C>youtu.be/…</C>,{" "}
              <C>youtube.com/shorts/…</C> e <C>youtube.com/embed/…</C>. Recupera la trascrizione
              del video, con i sottotitoli dell’autore o quelli automatici di YouTube, e ne
              rileva la lingua. Ogni trascrizione costa {credits(CREDIT_COSTS.transcription)}; se il video
              non ha sottotitoli non paghi nulla.
            </P>
            <H3>Il pannello della trascrizione</H3>
            <P>
              A destra della chat trovi il player e la trascrizione. La riga in riproduzione è
              evidenziata e segue il video; cliccando una riga il video salta a quel punto. Con il
              cursore sopra la trascrizione scegli quanto sono lunghi i segmenti, da 3 a 30
              secondi: segmenti corti per trovare una frase precisa, lunghi per leggere di
              seguito.
            </P>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="domande" title="Fare domande al video">
            <P>
              Ogni messaggio costa {credits(CREDIT_COSTS.chat)}. Appena il video è caricato,
              Resumari propone alcune domande da cui partire; puoi usarle o scrivere le tue.
              Le risposte arrivano mentre vengono scritte e usano markdown: elenchi, tabelle,
              citazioni e blocchi di codice.
            </P>
            <H3>Strumenti rapidi</H3>
            <P>
              Sopra il campo di testo trovi una fila di scorciatoie: Trascrivi, Riassunto, Punti chiave,
              Capitoli, Citazioni, Spiega semplice, Quiz, Flashcard, Cose da fare, Post social e In
              inglese. Ognuna scrive per te una richiesta pronta, che puoi modificare prima di inviarla.
            </P>
            <H3>Impegno dell’AI</H3>
            <P>
              Il menu con l’indicatore accanto a “Nuova chat” sceglie quanto lavoro fa l’AI:{" "}
              <strong className="font-medium">Rapido</strong> per risposte brevi,{" "}
              <strong className="font-medium">Bilanciato</strong> per l’uso di tutti i giorni,{" "}
              <strong className="font-medium">Approfondito</strong> per analisi complete. Con più impegno
              l’AI legge più trascrizione e ragiona più a lungo, quindi risponde più lentamente; il costo
              in crediti non cambia.
            </P>
            <H3>Crediti</H3>
            <P>
              Sotto il campo di testo una barra mostra quanti crediti del mese hai usato. Diventa gialla
              oltre l’80% e rossa quando sono finiti, con il link per aggiornare il piano.
            </P>
            <H3>Timestamp verificati</H3>
            <P>
              Quando una risposta cita un passaggio, accanto compare un timestamp rosso con
              l’icona della videocamera. Cliccandolo il video riparte da lì. I modelli AI tendono a
              inventare i minuti, quindi Resumari non si fida di quelli scritti dal modello: li
              confronta con la trascrizione reale, li corregge sul secondo giusto e toglie quelli
              che non trovano riscontro. Se una risposta ha meno timestamp di quanti ne aspettavi,
              è per questo.
            </P>
            <H3>Immagini</H3>
            <P>
              Con l’icona dell’allegato puoi aggiungere un’immagine al messaggio (PNG, JPEG,
              WebP o GIF), per esempio lo screenshot di una slide del video, e chiedere cosa
              mostra.
            </P>
            <H3>Conversazioni</H3>
            <P>
              Le conversazioni restano salvate nella barra laterale della chat. Eliminare una
              conversazione cancella anche tutti i suoi messaggi e non si può annullare.
            </P>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="modello-locale" title="Modello AI sul tuo computer">
            <P>
              Invece del modello di Resumari puoi usare un modello che gira sul tuo computer, con{" "}
              <strong className="font-medium">Ollama</strong>, <strong className="font-medium">LM Studio</strong>{" "}
              o un altro server compatibile con le API di OpenAI. Le risposte del modello locale non
              consumano crediti.
            </P>
            <List ordered>
              <li>
                Avvia il server sul tuo computer permettendo le richieste da Resumari. Con Ollama:{" "}
                <C>{`OLLAMA_ORIGINS=${APP_URL} ollama serve`}</C>. Con LM Studio: avvia il server dalla
                scheda Developer e attiva “Enable CORS”.
              </li>
              <li>
                In <A href="/settings#modello-ai">Impostazioni</A>, sezione Modello AI, scegli “Modello
                locale”, l’indirizzo (Ollama: <C>http://localhost:11434/v1</C>, LM Studio:{" "}
                <C>http://localhost:1234/v1</C>) e premi “Prova connessione” per vedere i modelli
                installati.
              </li>
              <li>Scegli il modello e salva. Nella chat il menu del modello mostrerà “Locale: nome”.</li>
            </List>
            <Note>
              Resumari prepara la trascrizione e le istruzioni, poi il tuo browser le invia direttamente
              al modello sul tuo computer: la risposta non passa dai nostri server. Indirizzo, nome del
              modello ed eventuale chiave restano salvati solo nel browser.
            </Note>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="documenti" title="PDF e file di testo">
            <P>
              Dal menu <strong className="font-medium">Nuova chat</strong> scegli{" "}
              <strong className="font-medium">Chat documenti</strong>, poi carica un PDF o un file
              .txt dal pannello a destra. Resumari ne estrae il testo e lo usa come contesto per le
              risposte successive.
            </P>
            <Note>
              L’AI legge i primi {integer.format(DOCUMENT_CHAR_LIMIT)} caratteri del documento,
              circa 2.500 parole. Per un documento lungo, carica la parte che ti interessa. I PDF
              scansionati, senza testo selezionabile, non vengono letti.
            </Note>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="canali" title="Canali e playlist">
            <P>
              Nel campo del video della chat puoi passare da{" "}
              <strong className="font-medium">Singolo video</strong> a{" "}
              <strong className="font-medium">Intero canale</strong> e incollare il link di un canale
              (<C>/@nome</C>, <C>/channel/…</C> o <C>/user/…</C>). Dall’estensione Chrome, il bottone
              sull’intestazione di un canale apre la pagina <A href="/videos">Trascrizioni</A> e
              trascrive i suoi ultimi 10 video. Se il canale non si trova, la pagina te lo dice
              invece di restare vuota.
            </P>
            <P>
              Ogni video trascritto costa come una trascrizione singola. Per canali e playlist
              grandi conviene l’endpoint <a href="#api-bulk" className="font-medium underline decoration-zinc-300 underline-offset-4 dark:decoration-zinc-700">bulk delle API</a>, che
              elabora solo i video coperti dai tuoi crediti e ti dice quanti ne ha saltati.
            </P>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="libreria" title="Libreria ed esportazione">
            <P>
              La pagina <A href="/videos">Trascrizioni</A> raccoglie i video che hai trascritto,
              anche quelli arrivati dall’estensione. La <A href="/dashboard">Dashboard</A> riassume
              le trascrizioni, i documenti e le conversazioni più recenti.
            </P>
            <H3>Esportare una conversazione</H3>
            <P>
              Nella chat, il comando <strong className="font-medium">Esporta conversazione</strong> salva
              tutti i messaggi in un file. Il formato si sceglie in{" "}
              <A href="/settings">Impostazioni</A>: testo semplice (.txt), Markdown (.md) o JSON.
              Su Chrome ed Edge puoi anche indicare una cartella del computer, così i file finiscono
              lì invece che nei download.
            </P>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="estensione" title="Estensione Chrome">
            <P>L’estensione aggiunge Resumari direttamente dentro YouTube:</P>
            <List>
              <li>
                sotto ogni video, un bottone <strong className="font-medium">Trascrivi</strong> che apre il
                video nella chat di Resumari con la trascrizione già avviata;
              </li>
              <li>sulle miniature di home, ricerca e video correlati, lo stesso bottone in piccolo;</li>
              <li>
                sull’intestazione di un canale, un bottone che trascrive gli ultimi 10 video del canale.
              </li>
            </List>
            <P>
              Resumari si apre in una nuova scheda, dove resti collegato con il tuo account.
              L’estensione non invia dati per conto suo: passa a Resumari solo il link del video o
              del canale.
            </P>
            <Note>
              L’estensione non è ancora pubblicata sul Chrome Web Store. Quando sarà disponibile,
              il link per installarla comparirà in questa sezione.
            </Note>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="crediti" title="Crediti e piani">
            <P>Ogni operazione che usa l’AI o recupera una trascrizione scala dei crediti:</P>
            <Table
              head={["Operazione", "Costo"]}
              rows={[
                ["Trascrizione dalla web app o dall’estensione", credits(CREDIT_COSTS.transcription)],
                ["Messaggio in chat", credits(CREDIT_COSTS.chat)],
                ["Trascrizione via API REST o server MCP", credits(CREDIT_COSTS.transcriptionApi)],
                ["Video senza trascrizione disponibile", "Gratis"],
              ]}
            />
            <Table
              head={["Piano", "Crediti", "Mensile", "Annuale"]}
              rows={[
                [PLAN_NAMES.free, `${integer.format(PLAN_LIMITS.free)} per provare`, "Gratis", "Gratis"],
                ...paidPlans.map((key) => [
                  PLAN_NAMES[key],
                  `${integer.format(PLAN_LIMITS[key])} al mese`,
                  euro.format(PLAN_PRICES[key].monthly),
                  euro.format(PLAN_PRICES[key].annual),
                ]),
              ]}
            />
            <List>
              <li>
                A ogni rinnovo i crediti tornano al totale del piano: quelli non usati non si
                sommano al mese successivo.
              </li>
              <li>
                Se cambi piano, quello nuovo parte subito e la parte non usata del vecchio diventa
                credito per i prossimi addebiti.
              </li>
              <li>
                Con il pagamento annuale paghi l’equivalente di dieci mesi invece di dodici; i crediti si
                ricaricano comunque ogni mese.
              </li>
              <li>
                Quando i crediti finiscono, trascrizioni e chat si fermano fino al rinnovo o al
                passaggio a un piano superiore. Le conversazioni salvate restano consultabili.
              </li>
              <li>
                I pagamenti passano da Stripe: Resumari non vede né conserva i dati della carta.
              </li>
            </List>
            <P>
              Il piano si sceglie dalla sezione <A href="/#pricing">Prezzi</A>; quello attivo e i
              crediti rimasti sono visibili nella chat, sopra il menu utente.
            </P>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="api" title="API REST">
            <P>
              Le API restituiscono la trascrizione di un video, di una playlist o di un canale in
              JSON, pronta da passare a un altro programma o a un modello AI.
            </P>
            <H3>Autenticazione</H3>
            <P>
              Crea una chiave dalla pagina <A href="/api-keys">API Keys</A> e inviala nell’header{" "}
              <C>X-API-Key</C>. Le chiavi iniziano con <C>{KEY_PREFIX}</C> e vengono mostrate una
              sola volta: copiala subito in un posto sicuro. Puoi avere al massimo{" "}
              {MAX_API_KEYS_PER_USER} chiavi attive; quelle che non usi più si revocano dalla stessa
              pagina. Ogni chiave può fare {API_RATE_LIMIT_PER_MINUTE} richieste al minuto.
            </P>

            <H3>Trascrizione di un video</H3>
            <P>
              <C>POST /api/v1/transcript</C> con <C>video_url</C> oppure <C>video_id</C>. Costa{" "}
              {credits(CREDIT_COSTS.transcriptionApi)}, addebitati solo se la trascrizione esiste.
            </P>
            <CodeBlock title="Richiesta">{CURL_SINGLE}</CodeBlock>
            <CodeBlock title="Risposta">{RESPONSE_SINGLE}</CodeBlock>
            <P>
              <C>start</C> e <C>duration</C> sono in secondi, <C>duration</C> del video anche.
            </P>

            <h3 id="api-bulk" className="scroll-mt-28 pt-3 text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Playlist e canali
            </h3>
            <P>
              <C>POST /api/v1/transcript/bulk</C> con <C>url</C>: il link di un video, di una
              playlist o di un canale. La risposta è un flusso Server-Sent Events con tre eventi:{" "}
              <C>metadata</C> all’inizio, <C>batch</C> con i risultati e <C>done</C> con il
              riepilogo dei crediti. Paghi {credits(CREDIT_COSTS.transcriptionApi)} per ogni video
              riuscito; quelli senza trascrizione hanno <C>success: false</C> e non costano.
            </P>
            <CodeBlock title="Richiesta">{CURL_BULK}</CodeBlock>
            <CodeBlock title="Flusso di risposta">{SSE_BULK}</CodeBlock>
            <P>
              Se i crediti non bastano per tutti i video, vengono elaborati solo i primi che
              puoi permetterti; <C>skippedForCredits</C> in <C>metadata</C> dice quanti ne sono
              rimasti fuori.
            </P>

            <H3>Errori</H3>
            <Table
              head={["Stato", "Codice", "Cosa significa"]}
              rows={[
                ["400", <C key="c">invalid_input</C>, "Il link o l’ID del video non è valido"],
                ["401", <C key="c">missing_api_key</C>, "Manca l’header X-API-Key"],
                ["401", <C key="c">invalid_api_key</C>, "La chiave non esiste o è stata revocata"],
                ["403", <C key="c">insufficient_credits</C>, "Crediti finiti: aspetta il rinnovo o cambia piano"],
                ["404", <C key="c">no_transcript</C>, "Il video non ha una trascrizione disponibile"],
                ["404", <C key="c">no_videos</C>, "Nessun video trovato al link indicato (bulk)"],
                ["429", <C key="c">rate_limited</C>, `Più di ${API_RATE_LIMIT_PER_MINUTE} richieste in un minuto: riprova tra poco`],
              ]}
            />
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="mcp" title="Server MCP">
            <P>
              Il server MCP permette ad assistenti come Claude, ChatGPT, Codex e Cursor di
              trascrivere video YouTube da soli, durante una conversazione. L’indirizzo è:
            </P>
            <CodeBlock>{`${APP_URL}/api/mcp`}</CodeBlock>
            <P>
              Il client si collega con OAuth: la prima volta apre una pagina di Resumari nel
              browser e chiede di confermare l’accesso, senza copiare chiavi. I client che non
              supportano OAuth possono inviare una chiave API nell’header <C>X-API-Key</C>.
            </P>
            <CodeBlock title="Esempio di configurazione">{MCP_CONFIG}</CodeBlock>
            <P>Il server espone due strumenti:</P>
            <Table
              head={["Strumento", "Cosa fa"]}
              rows={[
                [<C key="t">youtube.transcribe</C>, "Avvia la trascrizione di un video (link o ID) e restituisce un job_id"],
                [<C key="t">youtube.get_transcript_job</C>, "Controlla un job: processing, failed o completed con la trascrizione in markdown"],
              ]}
            />
            <P>
              Ogni trascrizione riuscita costa {credits(CREDIT_COSTS.transcriptionApi)}, come nelle API.
              Le istruzioni passo passo per ogni client sono nella pagina{" "}
              <A href="/mcp">Server MCP</A>.
            </P>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="account" title="Account">
            <List>
              <li>
                <strong className="font-medium">Accesso</strong>: email e password oppure Google. Se dimentichi
                la password, dalla pagina di accesso ricevi un link per impostarne una nuova. Quando la password
                cambia, le chiavi API vengono revocate e i collegamenti MCP vanno rifatti.
              </li>
              <li>
                <strong className="font-medium">Impostazioni</strong>: password, lingua
                dell’interfaccia (italiano o inglese), tema chiaro o scuro e formato di esportazione.
              </li>
              <li>
                <strong className="font-medium">Collegare YouTube</strong>: in{" "}
                <A href="/settings#youtube">Impostazioni</A>, sezione YouTube, scegli l’account Google (o
                l’account brand) che gestisce il tuo canale. Resumari legge una sola volta nome, handle,
                immagine, iscritti e numero di video, poi revoca l’accesso. Da quel momento in chat puoi
                parlare del “mio canale” e l’assistente sa a quale ti riferisci. Per più canali ripeti il
                collegamento con ciascun account; ogni canale si scollega dalla stessa sezione.
              </li>
              <li>
                <strong className="font-medium">Cookie</strong>: senza consenso usiamo solo
                l’archiviazione tecnica del browser. La misurazione anonima di visite e velocità parte
                solo se scegli “Accetta” nel banner; puoi cambiare idea da “Preferenze cookie” in fondo
                alla pagina.
              </li>
              <li>
                <strong className="font-medium">Eliminare l’account</strong>: in Impostazioni, nella sezione
                in fondo. Cancella il profilo insieme a conversazioni, trascrizioni e chiavi API, e non si
                può annullare.
              </li>
            </List>
            <Note>
              Per disdire un piano a pagamento apri <A href="/settings">Impostazioni</A>, sezione
              Abbonamento: resta attivo fino alla fine del periodo pagato. Eliminare l’account
              disdice subito l’abbonamento, senza rimborso del periodo residuo.
            </Note>
          </Section>

          {/* ---------------------------------------------------------- */}
          <Section id="problemi" title="Problemi comuni">
            <H3>“Nessun sottotitolo disponibile per questo video”</H3>
            <P>
              Il video non ha né sottotitoli dell’autore né sottotitoli automatici: succede con le
              dirette in corso, i video privati, quelli appena caricati e quelli senza parlato. Non
              ti viene scalato nessun credito.
            </P>
            <H3>“Crediti esauriti”</H3>
            <P>
              Hai usato tutti i crediti del piano. Nei piani a pagamento tornano al rinnovo mensile,
              oppure subito se passi a un piano superiore dalla sezione <A href="/#pricing">Prezzi</A>.
            </P>
            <H3>Una risposta non ha timestamp</H3>
            <P>
              Resumari ha tolto i timestamp che non trovavano riscontro nella trascrizione. Chiedi
              di nuovo indicando l’argomento, per esempio “in che minuto parla del budget?”.
            </P>
            <H3>Il client MCP non si collega</H3>
            <P>
              Controlla che l’indirizzo sia esattamente <C>{`${APP_URL}/api/mcp`}</C>, poi rimuovi il
              server dal client e aggiungilo di nuovo per ripetere il login.
            </P>
            <H3>Le API rispondono 429</H3>
            <P>
              Hai superato {API_RATE_LIMIT_PER_MINUTE} richieste al minuto con la stessa chiave.
              Distribuisci le chiamate nel tempo, oppure usa l’endpoint bulk per più video in una
              sola richiesta.
            </P>
            <P>
              Per tutto il resto c’è il <A href="/support">supporto</A>. Le ultime modifiche al
              prodotto sono nel <A href="/changelog">changelog</A>.
            </P>
          </Section>
        </main>
      </div>

      <Footer />
    </div>
  );
}

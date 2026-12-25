import { CREDIT_COSTS, PLAN_LIMITS, PLAN_PRICES } from "@/lib/plans";

/** Un paragrafo, un elenco numerato o una tabella. */
export type GuideBlock = string | { steps: string[] } | { head: string[]; rows: string[][] };

export interface Guide {
  slug: string;
  /** Titolo in pagina. */
  title: string;
  seoTitle: string;
  description: string;
  /** Risposta breve in cima: è il testo che motori di ricerca e AI citano. */
  answer: string;
  sections: { title: string; blocks: GuideBlock[] }[];
  faqs: { q: string; a: string }[];
  links: { href: string; label: string }[];
  /** Data dell'ultima revisione dei contenuti, `AAAA-MM-GG`. */
  updated: string;
}

const FREE_VIDEOS = Math.floor(PLAN_LIMITS.free / (CREDIT_COSTS.transcription + CREDIT_COSTS.chat));
const euro = (n: number) => n.toLocaleString("it-IT", { style: "currency", currency: "EUR" });
const FREE_ANSWER = `Sì. La demo nella home funziona senza account. Registrandoti hai ${PLAN_LIMITS.free} crediti, cioè circa ${FREE_VIDEOS} video riassunti (un credito per la trascrizione, uno per la risposta). I piani a pagamento partono da ${euro(PLAN_PRICES.standard.monthly)} al mese.`;

export const guides: Guide[] = [
  {
    slug: "riassumere-video-youtube",
    title: "Come riassumere un video YouTube con l'AI",
    seoTitle: "Come riassumere un video YouTube con l'AI",
    description:
      "Tre modi per riassumere un video YouTube: incollare il link in Resumari, copiare la trascrizione in un chatbot o farlo a mano. Passaggi, limiti e costi.",
    answer:
      "Per riassumere un video YouTube, copia il link, incollalo in Resumari e chiedi un riassunto. Resumari legge i sottotitoli del video e risponde in italiano con i punti chiave e i minuti da cliccare. Funziona con i video che hanno i sottotitoli, anche quelli automatici.",
    sections: [
      {
        title: "Riassumere un video dal link",
        blocks: [
          { steps: [
            "Su YouTube copia l'indirizzo del video. Vanno bene anche gli Shorts e i link brevi youtu.be.",
            "Apri la chat di Resumari, oppure la demo nella home se non hai un account, e incolla il link.",
            "Quando la trascrizione è pronta scrivi cosa ti serve, per esempio «Riassumi il video in cinque punti».",
            "Clicca un orario nella risposta per riascoltare quel passaggio nel video.",
          ] },
          "Il primo riassunto è un punto di partenza. Puoi continuare con domande precise, per esempio «In che punto parla dei costi?» o «Quali esempi porta?».",
        ],
      },
      {
        title: "I tre metodi a confronto",
        blocks: [
          {
            head: ["Metodo", "Cosa fai", "Quando conviene"],
            rows: [
              ["Strumento che legge il link", "Incolli l'indirizzo e chiedi il riassunto", "Video lunghi, o quando vuoi tornare al minuto esatto"],
              ["Chatbot generico", "Copi la trascrizione da YouTube e la incolli nella chat", "Un video ogni tanto, se usi già un chatbot"],
              ["A mano", "Guardi il video e prendi appunti", "Video brevi, o contenuti da studiare a fondo"],
            ],
          },
          "Per copiare la trascrizione da YouTube, dal computer apri la descrizione del video e clicca «Mostra trascrizione». Il testo è diviso in righe brevi: lo strumento gratuito Pulizia trascrizioni toglie orari ed esitazioni.",
        ],
      },
      {
        title: "Come ottenere un riassunto utile",
        blocks: [
          "Di' all'AI a cosa ti serve. «Riassumi» produce un testo generico, mentre «Elenca le decisioni prese e chi le ha proposte» va dritto al punto.",
          "Indica la forma: un elenco, una tabella, dieci righe, un tono semplice. Per i video lunghi scegli l'impegno Approfondito, che legge una parte più ampia della trascrizione.",
          "Controlla i passaggi importanti. Un'AI può sbagliare: Resumari confronta gli orari con la trascrizione e toglie quelli che non trovano riscontro, ma il significato di una frase conviene verificarlo nel video.",
        ],
      },
    ],
    faqs: [
      { q: "Posso riassumere un video YouTube gratis?", a: FREE_ANSWER },
      { q: "Si può riassumere un video senza sottotitoli?", a: "Con Resumari no: servono i sottotitoli dell'autore o quelli automatici di YouTube. Se mancano non paghi crediti." },
      { q: "Posso avere in italiano il riassunto di un video in inglese?", a: "Sì. La lingua del video viene riconosciuta da sola e la risposta arriva in italiano, o in un'altra lingua se la chiedi." },
    ],
    links: [
      { href: "/features/video-summary", label: "Riassunto dei video YouTube" },
      { href: "/guide/trascrivere-video-youtube", label: "Trascrivere un video YouTube" },
      { href: "/tools/transcript-cleaner", label: "Pulizia trascrizioni" },
    ],
    updated: "2026-12-25",
  },
  {
    slug: "trascrivere-video-youtube",
    title: "Come trascrivere un video YouTube in testo",
    seoTitle: "Trascrivere un video YouTube in testo",
    description:
      "Come ottenere il testo di un video YouTube: dalla funzione di YouTube, da un link con Resumari o in automatico via API. Lingue, limiti e formati.",
    answer:
      "Per trascrivere un video YouTube puoi usare «Mostra trascrizione» nella descrizione del video, oppure incollare il link in Resumari, che recupera il testo con gli orari e lo tiene accanto al video. In entrambi i casi il video deve avere i sottotitoli, anche automatici.",
    sections: [
      {
        title: "Con YouTube, dal computer",
        blocks: [
          { steps: [
            "Apri il video e clicca sulla descrizione per espanderla.",
            "Clicca «Mostra trascrizione»: il testo compare accanto al video.",
            "Seleziona il testo e copialo.",
          ] },
          "È gratis e immediato. Il testo però è spezzato in righe brevi, e le trascrizioni automatiche spesso non hanno punteggiatura.",
        ],
      },
      {
        title: "Con Resumari, dal link",
        blocks: [
          { steps: [
            "Copia il link del video.",
            "Incollalo nella chat di Resumari e attendi la trascrizione.",
            "Clicca una riga per saltare a quel punto del video, o scegli quanto devono essere lunghi i segmenti, da 3 a 30 secondi.",
          ] },
          `Una trascrizione costa ${CREDIT_COSTS.transcription} credito. Se il video non ha sottotitoli non paghi nulla. Le trascrizioni restano nella tua libreria.`,
        ],
      },
      {
        title: "Molti video insieme, con le API",
        blocks: [
          `Per un canale o una playlist puoi usare l'API REST: invii l'indirizzo e ricevi una trascrizione alla volta, a ${CREDIT_COSTS.transcriptionApi} crediti per video riuscito. La documentazione riporta gli esempi pronti.`,
        ],
      },
      {
        title: "Dal testo ai sottotitoli",
        blocks: [
          "Se hai già un file di sottotitoli, il convertitore gratuito passa da SRT a VTT e viceversa, o ricava il solo testo. Il controllo sottotitoli segnala tempi sovrapposti e didascalie troppo veloci da leggere.",
        ],
      },
    ],
    faqs: [
      { q: "La trascrizione è precisa?", a: "Dipende dai sottotitoli. Quelli scritti dall'autore sono in genere corretti; quelli automatici possono sbagliare nomi propri, termini tecnici e audio disturbato." },
      { q: "Posso trascrivere uno Short?", a: "Sì, se ha i sottotitoli. Incolla il link youtube.com/shorts così com'è." },
      { q: "Posso trascrivere un file audio o un video che ho sul computer?", a: "No. Resumari lavora sui link YouTube, sui PDF con testo selezionabile e sui file TXT." },
    ],
    links: [
      { href: "/docs#api", label: "Documentazione delle API" },
      { href: "/tools/subtitle-converter", label: "Convertitore di sottotitoli" },
      { href: "/guide/riassumere-video-youtube", label: "Riassumere un video YouTube" },
    ],
    updated: "2026-12-25",
  },
  {
    slug: "riassumere-pdf",
    title: "Come riassumere un PDF con l'AI",
    seoTitle: "Come riassumere un PDF con l'AI",
    description:
      "Carica un PDF e chiedi un riassunto o una risposta precisa. Passaggi, limiti di lunghezza, cosa fare con i PDF scansionati e richieste pronte da usare.",
    answer:
      "Per riassumere un PDF con l'AI, apri una chat documenti in Resumari, carica il file (fino a 4 MB) e chiedi cosa ti serve. L'AI legge i primi 16.000 caratteri, circa 2.500 parole: se il documento è più lungo, carica solo la parte che ti interessa.",
    sections: [
      {
        title: "I passaggi",
        blocks: [
          { steps: [
            "Apri la chat e dal menu Nuova chat scegli Chat documenti.",
            "Carica un PDF o un file TXT dal pannello a destra.",
            "Scrivi la richiesta, per esempio «Riassumi in dieci righe» oppure «Quali scadenze sono indicate?».",
          ] },
        ],
      },
      {
        title: "Se il PDF è lungo",
        blocks: [
          "Dividi il documento per capitoli e carica quello che ti serve. Un riassunto per capitolo è di solito più preciso di uno solo per tutto il testo, perché nessuna parte resta fuori.",
        ],
      },
      {
        title: "Se il PDF è una scansione",
        blocks: [
          "Un PDF scansionato è un'immagine, quindi non contiene testo da leggere. Per capire se è il tuo caso, prova a selezionare una parola: se non ci riesci è una scansione. Per una singola pagina puoi allegarne l'immagine in chat e chiedere cosa mostra.",
        ],
      },
      {
        title: "Richieste che funzionano",
        blocks: [
          {
            head: ["Documento", "Richiesta"],
            rows: [
              ["Dispensa o capitolo", "Elenca i concetti principali con una definizione breve per ciascuno"],
              ["Relazione", "Riassumi risultati e conclusioni, e indica i dati citati"],
              ["Contratto", "Elenca obblighi e scadenze, senza interpretarli"],
              ["Articolo", "Qual è la tesi e con quali argomenti la sostiene?"],
            ],
          },
          "Un riassunto non sostituisce la lettura quando una frase ha conseguenze, come in un contratto: usalo per trovare i punti da leggere con attenzione.",
        ],
      },
    ],
    faqs: [
      { q: "Quanto può essere grande il PDF?", a: "Fino a 4 MB. L'AI legge i primi 16.000 caratteri del testo." },
      { q: "Posso caricare un file Word?", a: "No, solo PDF e TXT. Da Word puoi salvare il documento in PDF e caricare quello." },
      { q: "È gratis?", a: `Hai ${PLAN_LIMITS.free} crediti alla registrazione e ogni risposta ne costa ${CREDIT_COSTS.chat}. I piani a pagamento partono da ${euro(PLAN_PRICES.standard.monthly)} al mese.` },
    ],
    links: [
      { href: "/features/file-synthesis", label: "Sintesi di file e foto" },
      { href: "/guide/appunti-da-video-lezioni", label: "Appunti da una videolezione" },
      { href: "/docs#documenti", label: "Documentazione: PDF e file di testo" },
    ],
    updated: "2026-12-25",
  },
  {
    slug: "appunti-da-video-lezioni",
    title: "Come prendere appunti da una videolezione",
    seoTitle: "Appunti da una videolezione con l'AI",
    description:
      "Un metodo per studiare da una lezione su YouTube: struttura con gli orari, spiegazioni dei punti difficili, quiz e flashcard per il ripasso.",
    answer:
      "Per ricavare appunti da una videolezione su YouTube, incolla il link in Resumari e chiedi prima i capitoli con gli orari, poi i concetti di ogni capitolo, infine un quiz per verificare cosa ricordi. Gli orari ti riportano al punto della lezione da riascoltare.",
    sections: [
      {
        title: "Un metodo in quattro passaggi",
        blocks: [
          { steps: [
            "Struttura: chiedi i capitoli con titolo e orario, così vedi com'è costruita la lezione.",
            "Concetti: per ogni capitolo chiedi definizioni, passaggi ed esempi citati dal docente.",
            "Dubbi: dove non capisci usa «Spiega semplice», poi riascolta quel minuto nel video.",
            "Verifica: genera quiz o flashcard e rispondi senza guardare gli appunti.",
          ] },
          "Capitoli, Spiega semplice, Quiz e Flashcard sono già pronti nel menu Strumenti della chat: scrivono la richiesta per te e puoi modificarla prima di inviarla.",
        ],
      },
      {
        title: "Lezioni in inglese o in altre lingue",
        blocks: [
          "Puoi fare domande in italiano su una lezione in un'altra lingua. Chiedi di lasciare i termini tecnici in originale, con la traduzione tra parentesi: ti serviranno per leggere altri testi.",
        ],
      },
      {
        title: "Salvare gli appunti",
        blocks: [
          "Esporta la conversazione in Markdown per portarla in un'app di appunti, o in TXT per un documento semplice. Ogni chat resta anche nella barra laterale.",
        ],
      },
      {
        title: "Cosa non delegare",
        blocks: [
          "Leggere un riassunto dà l'impressione di aver capito. Per ricordare serve recuperare le informazioni da soli: usa l'AI per farti interrogare e controlla nel video le risposte che non ti convincono.",
        ],
      },
    ],
    faqs: [
      { q: "Funziona con lezioni di più di un'ora?", a: "Sì, ma l'AI può non leggere l'intera trascrizione. Scegli l'impegno Approfondito e chiedi un argomento alla volta." },
      { q: "Vede quello che è scritto alla lavagna?", a: "No, legge solo ciò che viene detto. Per una slide o una formula allega uno screenshot in chat." },
      { q: "Posso usarlo gratis?", a: FREE_ANSWER },
    ],
    links: [
      { href: "/features/ai-agent", label: "Fare domande a un video" },
      { href: "/guide/riassumere-pdf", label: "Riassumere un PDF" },
      { href: "/features/multilingual-analysis", label: "Video in altre lingue" },
    ],
    updated: "2026-12-25",
  },
  {
    slug: "video-youtube-chatgpt-claude",
    title: "Come far leggere un video YouTube a ChatGPT e Claude",
    seoTitle: "Far leggere video YouTube a ChatGPT e Claude",
    description:
      "Un chatbot non sempre riesce a leggere un link YouTube. Due soluzioni: incollare la trascrizione o collegare il server MCP di Resumari. Guida passo passo.",
    answer:
      "Per far leggere un video YouTube a ChatGPT o Claude serve il testo del video. Puoi copiare la trascrizione da YouTube e incollarla in chat, oppure collegare un server MCP come Resumari: da quel momento l'assistente recupera da solo la trascrizione di ogni link che gli dai.",
    sections: [
      {
        title: "Perché il link spesso non basta",
        blocks: [
          "Un indirizzo YouTube porta a un player, non a un testo. Se l'assistente non ha uno strumento per recuperare la trascrizione può dirti che non riesce ad aprire il video, oppure rispondere basandosi solo sul titolo. Se il riassunto è vago, chiedigli una citazione letterale con il minuto e verificala.",
        ],
      },
      {
        title: "Metodo 1: incollare la trascrizione",
        blocks: [
          { steps: [
            "Nella descrizione del video clicca «Mostra trascrizione» e copia il testo.",
            "Se vuoi togliere orari ed esitazioni, passalo nello strumento Pulizia trascrizioni.",
            "Incollalo in chat insieme alla tua richiesta.",
          ] },
        ],
      },
      {
        title: "Metodo 2: collegare Resumari con MCP",
        blocks: [
          "MCP (Model Context Protocol) è uno standard che permette agli assistenti AI di usare strumenti esterni. Il server di Resumari si collega ai client che accettano connettori MCP remoti.",
          { steps: [
            "Nelle impostazioni del tuo assistente cerca i connettori e aggiungine uno personalizzato.",
            "Come indirizzo del server inserisci https://resumari.vercel.app/api/mcp.",
            "Accedi con il tuo account Resumari quando il browser te lo chiede.",
            "Incolla un link YouTube in chat e chiedi di trascriverlo o riassumerlo.",
          ] },
          `Ogni trascrizione riuscita costa ${CREDIT_COSTS.transcriptionApi} crediti. La disponibilità dei connettori personalizzati dipende dal tuo piano ChatGPT o Claude.`,
        ],
      },
    ],
    faqs: [
      { q: "Funziona anche con Claude Code, Cursor e Codex?", a: "Sì, con i client che supportano server MCP remoti via HTTP. La pagina del server MCP riporta i passaggi per ciascuno." },
      { q: "Serve una chiave API?", a: "Di solito no: l'accesso avviene dal browser. Se il tuo client non lo supporta puoi creare una chiave API e inviarla nell'intestazione X-API-Key." },
      { q: "Trascrive anche i video senza sottotitoli?", a: "No, usa i sottotitoli presenti su YouTube, compresi quelli automatici." },
    ],
    links: [
      { href: "/mcp", label: "Server MCP: istruzioni per ogni client" },
      { href: "/docs#mcp", label: "Documentazione del server MCP" },
      { href: "/tools/transcript-cleaner", label: "Pulizia trascrizioni" },
    ],
    updated: "2026-12-25",
  },
];

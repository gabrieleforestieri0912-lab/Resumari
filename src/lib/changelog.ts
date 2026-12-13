/**
 * Registro delle modifiche visibili agli utenti, mostrato su /changelog.
 *
 * Ricostruito dalla cronologia git: ogni rilascio raggruppa i commit di uno o
 * più giorni consecutivi. Qui finiscono solo i cambiamenti che un utente (o
 * chi usa API e MCP) può notare: refactor, test e tooling interno restano
 * nella cronologia git.
 *
 * Per aggiungere un rilascio: inserirlo in cima all'array, con la data
 * dell'ultimo commit incluso in formato ISO (AAAA-MM-GG).
 */

export type ChangeKind = 'nuovo' | 'migliorato' | 'corretto' | 'rimosso'

export type Change = {
  kind: ChangeKind
  text: string
}

export type Release = {
  /** Data dell'ultimo commit incluso, `AAAA-MM-GG`. */
  date: string
  title: string
  changes: Change[]
}

/** Etichette e ordine con cui i tipi di modifica compaiono in pagina. */
export const CHANGE_KIND_LABELS: Record<ChangeKind, string> = {
  nuovo: 'Novità',
  migliorato: 'Miglioramenti',
  corretto: 'Correzioni',
  rimosso: 'Rimosso',
}

export const CHANGE_KIND_ORDER: ChangeKind[] = ['nuovo', 'migliorato', 'corretto', 'rimosso']

/** Rilasci dal più recente al più vecchio. */
export const RELEASES: Release[] = [
  {
    date: '2026-12-13',
    title: 'Trascrizioni più affidabili, canali YouTube e banner cookie',
    changes: [
      {
        kind: 'nuovo',
        text: 'Puoi collegare il tuo account YouTube dalle Impostazioni: in chat l’assistente sa quali sono i tuoi canali. Resumari legge solo i dati pubblici del canale e revoca subito l’accesso',
      },
      {
        kind: 'nuovo',
        text: 'Banner dei cookie: la misurazione anonima di visite e velocità parte solo se la accetti, e la scelta si cambia da “Preferenze cookie” nel footer',
      },
      {
        kind: 'nuovo',
        text: 'Nella chat: 11 strumenti rapidi sopra il campo di testo (punti chiave, capitoli, citazioni, quiz, flashcard e altri), la scelta dell’impegno dell’AI e la barra dei crediti usati nel mese',
      },
      {
        kind: 'nuovo',
        text: 'Puoi usare un modello AI sul tuo computer (Ollama, LM Studio): si configura nelle Impostazioni e le sue risposte non consumano crediti',
      },
      {
        kind: 'migliorato',
        text: 'Lo sfondo della home mostra episodi di podcast e interviste in inglese su crescita personale, disciplina e motivazione',
      },
      {
        kind: 'nuovo',
        text: 'La chat ricorda i messaggi precedenti, quindi puoi chiedere “spiegami meglio il secondo punto”',
      },
      {
        kind: 'nuovo',
        text: 'Pagine Documentazione e Changelog',
      },
      {
        kind: 'migliorato',
        text: 'Nei video lunghi l’assistente legge tutta la trascrizione, dall’inizio alla fine, invece dei soli primi minuti',
      },
      {
        kind: 'migliorato',
        text: 'La trascrizione usa la lingua originale del video invece di una traduzione',
      },
      {
        kind: 'corretto',
        text: 'I timestamp corretti non vengono più spostati o tolti, anche quando rispondi in italiano su un video in inglese',
      },
      {
        kind: 'corretto',
        text: 'In una chat con più video ogni risposta viene verificata sulla trascrizione del suo video',
      },
      {
        kind: 'corretto',
        text: 'Il login con Google tramite Supabase verifica l’account prima di aprire la sessione',
      },
      {
        kind: 'corretto',
        text: 'Strumenti gratuiti: il convertitore di sottotitoli legge i VTT di YouTube e conserva i numeri, il Transcript Cleaner non rompe più cifre, indirizzi web e paragrafi, il validatore accetta i VTT senza ore',
      },
      {
        kind: 'corretto',
        text: 'Il calcolatore guadagni stima ciò che arriva al creator (RPM) invece del CPM pagato dagli inserzionisti, che lo raddoppiava',
      },
      {
        kind: 'migliorato',
        text: 'Generatore di tag senza articoli e combinazioni inutili, show notes che conservano i timestamp, capitoli controllati anche sui 10 secondi minimi',
      },
      {
        kind: 'corretto',
        text: 'Trascrizione di un canale: il canale si trova dal suo @handle esatto, parte una sola volta, dice quali video trascrive e mostra un errore chiaro se il canale non esiste',
      },
      {
        kind: 'rimosso',
        text: 'Le trascrizioni con tempi stimati: senza tempi reali il video risulta senza trascrizione, invece di mostrare timestamp sbagliati',
      },
    ],
  },
  {
    date: '2026-10-21',
    title: 'Estensione più pulita su YouTube',
    changes: [
      {
        kind: 'corretto',
        text: "L’icona Resumari sui bottoni dell’estensione è disegnata direttamente nella pagina: YouTube non registra più un errore per ogni bottone aggiunto",
      },
    ],
  },
  {
    date: '2026-10-10',
    title: 'Risposte in streaming',
    changes: [
      {
        kind: 'migliorato',
        text: 'In chat e nella demo la risposta compare mentre viene scritta, invece di arrivare tutta alla fine',
      },
      {
        kind: 'migliorato',
        text: 'Il contesto del video resta in memoria tra una domanda e la successiva, quindi le risposte dopo la prima partono prima',
      },
      {
        kind: 'migliorato',
        text: 'Il bottone "Guarda la demo" in home ha uno stile più sobrio',
      },
    ],
  },
  {
    date: '2026-10-09',
    title: 'Timestamp verificati, API e MCP più rigorosi',
    changes: [
      {
        kind: 'corretto',
        text: 'I timestamp nelle risposte vengono riallineati alla trascrizione reale; quelli che non trovano riscontro nel video vengono tolti',
      },
      {
        kind: 'corretto',
        text: 'Il server MCP richiede sempre una chiave API o un login OAuth, e ogni trascrizione scala davvero i crediti',
      },
      {
        kind: 'nuovo',
        text: 'Login OAuth per i client MCP con PKCE S256 e metadati di discovery, così Claude, Codex e Cursor si collegano senza copiare chiavi',
      },
      {
        kind: 'nuovo',
        text: 'Massimo 3 chiavi API attive per account',
      },
      {
        kind: 'corretto',
        text: "L’endpoint bulk elabora solo i video coperti dai crediti disponibili e dichiara quanti ne ha saltati in skippedForCredits",
      },
      {
        kind: 'corretto',
        text: 'Le pagine di dettaglio delle funzionalità non mostrano più la pagina 404',
      },
      {
        kind: 'nuovo',
        text: '/api/health segnala se il database è raggiungibile e se le migration sono applicate',
      },
      {
        kind: 'migliorato',
        text: 'Nella chat i tuoi messaggi hanno lo stesso stile delle risposte, e i timestamp sono rossi con l’icona della videocamera',
      },
      {
        kind: 'migliorato',
        text: 'La home ha due pulsanti principali e le card delle funzionalità hanno ciascuna il proprio link',
      },
    ],
  },
  {
    date: '2026-10-08',
    title: 'Demo più compatta e stato dell’account in chat',
    changes: [
      {
        kind: 'nuovo',
        text: 'In chat, sopra il menu utente, vedi il piano attivo e il link agli abbonamenti',
      },
      {
        kind: 'nuovo',
        text: 'La demo in home spiega che si usa subito, senza account, e mostra un indicatore mentre la risposta viene generata',
      },
      {
        kind: 'corretto',
        text: 'Gli account Starter usano i modelli inclusi nel piano gratuito e ricevono un messaggio chiaro quando un modello è riservato ai piani a pagamento',
      },
      {
        kind: 'migliorato',
        text: 'Demo ridisegnata per gli schermi dei portatili, con meno spazio vuoto e una barra laterale più stretta',
      },
      {
        kind: 'migliorato',
        text: 'Le funzionalità in home sono disposte su card di dimensioni diverse',
      },
      {
        kind: 'corretto',
        text: 'Su mobile il menu si apre a destra come tendina',
      },
    ],
  },
  {
    date: '2026-10-07',
    title: 'Trascrizione sincronizzata con il player',
    changes: [
      {
        kind: 'migliorato',
        text: 'Le risposte AI arrivano da xKiro; la trascrizione degli audio resta su Groq Whisper',
      },
      {
        kind: 'corretto',
        text: 'Il pannello della trascrizione segue il video ed evidenzia la frase in riproduzione',
      },
      {
        kind: 'nuovo',
        text: 'Barra di avanzamento mentre una trascrizione è in corso',
      },
      {
        kind: 'nuovo',
        text: 'Le risposte supportano markdown completo: tabelle, elenchi, citazioni e codice',
      },
      {
        kind: 'nuovo',
        text: 'Pagina di errore dedicata quando un login non va a buon fine',
      },
      {
        kind: 'corretto',
        text: 'Login con Google più rapido',
      },
      {
        kind: 'corretto',
        text: 'Il downloader di thumbnail usa gli indirizzi corretti per ogni risoluzione',
      },
      {
        kind: 'migliorato',
        text: "I bottoni dell’estensione su YouTube hanno lo stesso stile dei bottoni nativi",
      },
    ],
  },
  {
    date: '2026-09-27',
    title: 'Interi canali e uso da smartphone',
    changes: [
      {
        kind: 'nuovo',
        text: "Dall’intestazione di un canale YouTube l’estensione trascrive tutti i suoi video in un colpo",
      },
      {
        kind: 'migliorato',
        text: 'Tutta la piattaforma si usa da smartphone',
      },
      {
        kind: 'migliorato',
        text: 'Limiti di frequenza e job MCP sono salvati nel database: non si perdono più tra un server e l’altro',
      },
      {
        kind: 'corretto',
        text: 'Dopo un aggiornamento dell’estensione, i bottoni su YouTube non spariscono più con l’errore "Extension context invalidated"',
      },
      {
        kind: 'rimosso',
        text: 'La pagina Contatti: per scriverci si usa la pagina Supporto',
      },
    ],
  },
  {
    date: '2026-09-24',
    title: 'Demo con timestamp titolati',
    changes: [
      {
        kind: 'migliorato',
        text: 'I timestamp della demo riportano il titolo del passaggio a cui portano',
      },
      {
        kind: 'migliorato',
        text: 'Campo di inserimento più ampio e demo utilizzabile su mobile',
      },
    ],
  },
  {
    date: '2026-09-23',
    title: 'Pagine per funzionalità e strumenti, home rinnovata',
    changes: [
      {
        kind: 'nuovo',
        text: 'Una pagina per ogni funzionalità, con descrizione, casi d’uso e domande frequenti',
      },
      {
        kind: 'nuovo',
        text: 'Ogni strumento gratuito ha la sua guida: cos’è, come si usa, chi lo usa e strumenti collegati',
      },
      {
        kind: 'nuovo',
        text: 'Il menu "Nuova chat" chiede se partire da un video YouTube o da un documento',
      },
      {
        kind: 'nuovo',
        text: 'Dashboard con statistiche sull’uso; profilo e impostazioni riuniti in un’unica pagina',
      },
      {
        kind: 'migliorato',
        text: 'Home rivista in quattro passaggi: credibilità, hero e demo, prezzi e crediti, navigazione e SEO',
      },
      {
        kind: 'migliorato',
        text: 'Gli indirizzi delle pagine sono in inglese (/login, /settings, /videos) e il dizionario inglese è completo',
      },
      {
        kind: 'corretto',
        text: 'Scegliendo un piano senza essere loggati si arriva al login senza messaggi di errore',
      },
      {
        kind: 'corretto',
        text: "L’estensione si carica in Chrome senza errori sulle icone mancanti",
      },
    ],
  },
  {
    date: '2026-09-22',
    title: 'Timestamp cliccabili e crediti applicati',
    changes: [
      {
        kind: 'corretto',
        text: 'Cliccando un timestamp il video salta al secondo giusto',
      },
      {
        kind: 'nuovo',
        text: 'Cursore per scegliere la lunghezza dei segmenti della trascrizione, da 3 a 30 secondi',
      },
      {
        kind: 'migliorato',
        text: 'I limiti di crediti dei piani vengono applicati a ogni trascrizione e messaggio',
      },
      {
        kind: 'corretto',
        text: 'Le risposte non perdono più numeri, asterischi e cancelletti',
      },
      {
        kind: 'corretto',
        text: 'Testo delle risposte più leggibile e icona di invio sempre visibile',
      },
      {
        kind: 'migliorato',
        text: 'Gli errori del provider AI vengono spiegati invece di bloccare la chat',
      },
    ],
  },
  {
    date: '2026-09-18',
    title: 'Abbonamento annuale',
    changes: [
      {
        kind: 'nuovo',
        text: 'Ogni piano a pagamento si può pagare anche una volta l’anno',
      },
      {
        kind: 'nuovo',
        text: 'Domande sulle immagini: in chat puoi allegare uno screenshot e chiedere cosa mostra',
      },
      {
        kind: 'migliorato',
        text: 'Layout rivisto per schermi piccoli e monitor ultrawide',
      },
    ],
  },
  {
    date: '2026-08-27',
    title: 'Online su Vercel',
    changes: [
      {
        kind: 'nuovo',
        text: 'Il sito misura tempi di caricamento e visite in forma anonima',
      },
      {
        kind: 'migliorato',
        text: 'Il tema chiaro è quello predefinito',
      },
    ],
  },
  {
    date: '2026-08-13',
    title: 'Crediti, piani ed estensione riscritta',
    changes: [
      {
        kind: 'nuovo',
        text: 'Sistema a crediti: ogni piano ha un pool di crediti che si ricarica a ogni rinnovo e si scala in modo atomico',
      },
      {
        kind: 'nuovo',
        text: 'Quattro piani: Starter, Standard, Pro Pack e Business',
      },
      {
        kind: 'nuovo',
        text: "Estensione Chrome riscritta, con chat AI nel pannello, una guida riproducibile e il tema Auto, Chiaro o Scuro",
      },
      {
        kind: 'nuovo',
        text: 'Tema scuro per chat, dashboard e profilo',
      },
      {
        kind: 'migliorato',
        text: "L’estensione chiede conferma prima di uscire dall’account",
      },
    ],
  },
  {
    date: '2026-07-28',
    title: 'Prima versione',
    changes: [
      {
        kind: 'nuovo',
        text: 'Trascrizione di video YouTube, riassunti e chat sul contenuto del video',
      },
      {
        kind: 'nuovo',
        text: 'Account con email e password o con Google',
      },
    ],
  },
]

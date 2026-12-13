export interface ToolExtraData {
  slug: string;
  whatIs: string;
  howTo: string[];
  keyFeatures: string[];
  whoUses: { role: string; desc: string }[];
  related: { href: string; title: string }[];
  faqs: { q: string; a: string }[];
}

export const toolsExtra: Record<string, ToolExtraData> = {
  "transcript-cleaner": {
    slug: "transcript-cleaner",
    whatIs: "Transcript Cleaner toglie timestamp, esitazioni (ehm, uh) e intercalari isolati («, cioè,»), etichette dei relatori e spazi in eccesso, senza toccare numeri, indirizzi web e paragrafi. Funziona tutto nel browser, senza invio dati.",
    howTo: ["Incolla la trascrizione con timestamp e riempitivi", "Seleziona cosa rimuovere: timestamp, riempitivi, relatori, formattazione", "Copia l'output pulito e incollalo dove vuoi"],
    keyFeatures: ["Rimozione timestamp SRT/VTT, [00:00] e a inizio riga", "Esitazioni e intercalari ITA/EN solo quando sono rumore", "Etichette relatori 'Mario:' nei dialoghi", "Spazi e punteggiatura senza rompere 3.5% o www.sito.it"],
    whoUses: [{ role: "Podcaster", desc: "prepara show notes leggibili" }, { role: "Studenti", desc: "pulisce trascrizioni lezioni" }, { role: "Editor", desc: "prepara sottotitoli finali" }],
    related: [{ href: "/tools/subtitle-converter", title: "Subtitle Converter" }, { href: "/tools/subtitle-validator", title: "Subtitle Validator" }, { href: "/tools/timestamp-generator", title: "Timestamp Generator" }],
    faqs: [
      { q: "Mantiene i paragrafi?", a: "Sì, con 'Correggi Formattazione' i doppi a capo diventano paragrafi puliti senza spazi extra." },
      { q: "Posso mantenere i timestamp?", a: "Deseleziona 'Rimuovi Timestamp' per tenerli." },
      { q: "Funziona offline?", a: "Sì, tutto lato client, nessun dato inviato." },
    ],
  },
  "thumbnail-downloader": {
    slug: "thumbnail-downloader",
    whatIs: "Scarica la thumbnail di qualsiasi video YouTube fino a Full HD 1280x720. Basta incollare URL o ID video.",
    howTo: ["Incolla URL YouTube o ID di 11 caratteri", "Clicca Cerca per generare le qualità disponibili", "Scarica o apri a dimensione intera la risoluzione desiderata"],
    keyFeatures: ["4 qualità: MQ 320px, HQ 480px, SD 640px, HD 1280px", "Riconosce tutti i formati URL YouTube (video, Shorts, live)", "Rileva quali qualità esistono davvero per quel video", "Download diretto o apertura a dimensione intera"],
    whoUses: [{ role: "Creator", desc: "recupera thumbnail per A/B test" }, { role: "Designer", desc: "moodboard e copertine" }, { role: "Social manager", desc: "post e anteprime" }],
    related: [{ href: "/tools/title-counter", title: "Title Counter" }, { href: "/tools/tag-generator", title: "Tag Generator" }, { href: "/tools/earnings-calculator", title: "Earnings Calculator" }],
    faqs: [
      { q: "Perché maxres a volte non c'è?", a: "YouTube genera maxres solo per video con upload HD recente; usiamo fallback automatico." },
      { q: "Posso scaricare Shorts?", a: "Sì, supporta youtube.com/shorts/ e youtu.be." },
      { q: "Serve login?", a: "No, nessun login richiesto." },
    ],
  },
  "subtitle-converter": {
    slug: "subtitle-converter",
    whatIs: "Converti sottotitoli tra SRT, VTT e testo semplice in un click. Ideale per passare da YouTube a Premiere, o viceversa.",
    howTo: ["Incolla sottotitoli SRT o VTT", "Scegli formato destinazione", "Copia il risultato convertito"],
    keyFeatures: ["SRT ↔ VTT ↔ TXT", "Legge i VTT di YouTube (tempi senza ore, posizioni, tag)", "Toglie le righe ripetute dei sottotitoli automatici", "Copia con un click"],
    whoUses: [{ role: "Video editor", desc: "adatta sottotitoli per piattaforme diverse" }, { role: "Traduttori", desc: "passa da TXT a SRT" }, { role: "Creator", desc: "prepara caption per social" }],
    related: [{ href: "/tools/subtitle-validator", title: "Subtitle Validator" }, { href: "/tools/transcript-cleaner", title: "Transcript Cleaner" }, { href: "/tools/timestamp-generator", title: "Timestamp Generator" }],
    faqs: [
      { q: "Perde i timestamp in TXT?", a: "Sì, TXT rimuove i timecode mantenendo solo il testo." },
      { q: "Supporta UTF-8?", a: "Sì, accenti e emoji preservati." },
      { q: "I file vengono caricati?", a: "No, la conversione avviene nel browser e il file non lascia il tuo computer." },
    ],
  },
  "tag-generator": {
    slug: "tag-generator",
    whatIs: "Genera tag YouTube ottimizzati dal titolo del video, con contatore limite 500 caratteri e suggerimenti per nicchia.",
    howTo: ["Inserisci argomento video e scegli categoria", "Clicca Genera Tag", "Rimuovi/aggiungi tag fino al limite e copia"],
    keyFeatures: ["Suggerimenti per 6 nicchie", "Contatore dei 500 caratteri come lo calcola YouTube", "Parole chiave e combinazioni, senza articoli", "Aggiunta tag personalizzati"],
    whoUses: [{ role: "YouTuber", desc: "SEO video" }, { role: "Marketer", desc: "ottimizzazione discoverability" }, { role: "Agenzie", desc: "batch di tag per clienti" }],
    related: [{ href: "/tools/title-counter", title: "Title Counter" }, { href: "/tools/thumbnail-downloader", title: "Thumbnail Downloader" }, { href: "/tools/earnings-calculator", title: "Earnings Calculator" }],
    faqs: [
      { q: "Quanti tag genera?", a: "Quanti ne stanno nei 500 caratteri di YouTube, partendo dalle parole chiave dell'argomento." },
      { q: "Supera i 500 caratteri?", a: "La barra diventa rossa; rimuovi tag per rientrare." },
      { q: "Sono in italiano?", a: "Sì, con parole chiave italiane per categoria." },
    ],
  },
  "earnings-calculator": {
    slug: "earnings-calculator",
    whatIs: "Stima quanto guadagna un creator dalla pubblicità di YouTube: dalle visualizzazioni e dal CPM della nicchia calcola l'RPM, cioè la parte che arriva davvero al creator.",
    howTo: ["Inserisci visualizzazioni e numero di video", "Scegli la nicchia o un CPM personalizzato", "Leggi la stima per video, totale e mensile"],
    keyFeatures: ["CPM medi per 8 nicchie", "RPM: quota del 55% e visualizzazioni con annunci", "Stima per video, totale e mensile", "Requisiti del Partner Program"],
    whoUses: [{ role: "Creator", desc: "forecast entrate" }, { role: "MCN", desc: "valutazione canali" }, { role: "Brand", desc: "stima costo campagne" }],
    related: [{ href: "/tools/tag-generator", title: "Tag Generator" }, { href: "/tools/title-counter", title: "Title Counter" }, { href: "/tools/thumbnail-downloader", title: "Thumbnail Downloader" }],
    faqs: [
      { q: "CPM medio in Italia?", a: "2-6€, ma varia per nicchia e stagione." },
      { q: "Include YouTube Premium?", a: "No, solo pubblicità." },
      { q: "Dati salvati?", a: "No, calcolo locale." },
    ],
  },
  "subtitle-validator": {
    slug: "subtitle-validator",
    whatIs: "Valida sottotitoli rilevando timecode sovrapposti, velocità di lettura, didascalie vuote e durata troppo breve/lunga.",
    howTo: ["Incolla SRT o VTT", "Leggi errori e avvisi, che compaiono mentre incolli", "Correggi i blocchi indicati"],
    keyFeatures: ["Rileva sovrapposizioni", "Velocità di lettura in caratteri al secondo", "Didascalie vuote, troppo brevi o troppo lunghe", "Numero del blocco per ogni problema"],
    whoUses: [{ role: "Sottotitolatori", desc: "QA prima di consegna" }, { role: "Aziende e-learning", desc: "accessibilità" }, { role: "Creator", desc: "sottotitoli perfetti" }],
    related: [{ href: "/tools/subtitle-converter", title: "Subtitle Converter" }, { href: "/tools/transcript-cleaner", title: "Transcript Cleaner" }, { href: "/tools/timestamp-generator", title: "Timestamp Generator" }],
    faqs: [
      { q: "Quanti caratteri al secondo vanno bene?", a: "Fino a 20: oltre, lo spettatore fatica a leggere prima che la didascalia sparisca." },
      { q: "Supporta VTT?", a: "Sì, anche quelli di YouTube con tempi senza ore e impostazioni di posizione." },
      { q: "Segnala errori minori?", a: "Sì, con warning giallo per durata breve." },
    ],
  },
  "timestamp-generator": {
    slug: "timestamp-generator",
    whatIs: "Genera capitoli YouTube da trascrizione o timestamp manuali, validando formato 00:00 e ordine.",
    howTo: ["Incolla trascrizione o timestamp 00:00 - Titolo", "Genera e valida ordine", "Copia capitoli pronti per descrizione YouTube"],
    keyFeatures: ["Legge i tempi a inizio riga", "Controlla ordine, 0:00 iniziale e minimo 3 capitoli", "Durata minima di 10 secondi per capitolo", "Copia con un click"],
    whoUses: [{ role: "Podcaster", desc: "capitoli episodi" }, { role: "YouTuber", desc: "descrizione con chapters" }, { role: "Formatori", desc: "indice lezioni" }],
    related: [{ href: "/tools/transcript-cleaner", title: "Transcript Cleaner" }, { href: "/tools/subtitle-converter", title: "Subtitle Converter" }, { href: "/tools/show-notes", title: "Show Notes Generator" }],
    faqs: [
      { q: "Primo capitolo deve essere 00:00?", a: "Sì, YouTube lo richiede per attivare i chapters." },
      { q: "Quanti capitoli?", a: "Minimo 3, consigliato ogni 2-3 minuti." },
      { q: "Supporta ore 01:23:45?", a: "Sì, h:mm:ss." },
    ],
  },
  "script-timer": {
    slug: "script-timer",
    whatIs: "Calcola durata video dal copione a 3 velocità (lenta/media/veloce) con conteggio parole.",
    howTo: ["Incolla il copione", "Leggi la durata a 120, 150 e 180 parole al minuto", "Taglia o aggiungi per arrivare alla durata che vuoi"],
    keyFeatures: ["3 velocità di lettura", "Conteggio parole, caratteri e righe", "Utile anche per Shorts e Reels", "Funziona nel browser"],
    whoUses: [{ role: "Sceneggiatori", desc: "timing video" }, { role: "Speaker", desc: "prepara registrazione" }, { role: "Creator", desc: "rispetta durata" }],
    related: [{ href: "/tools/title-counter", title: "Title Counter" }, { href: "/tools/show-notes", title: "Show Notes Generator" }, { href: "/tools/timestamp-generator", title: "Timestamp Generator" }],
    faqs: [
      { q: "Quante parole al minuto?", a: "Lenta 120, media 150, veloce 180." },
      { q: "Include pause?", a: "No, aggiungi 5-10% per pause naturali." },
      { q: "Per Shorts?", a: "Sotto 60s ottimale." },
    ],
  },
  "title-counter": {
    slug: "title-counter",
    whatIs: "Conta caratteri/parole di titolo e descrizione YouTube con limiti colorati e anteprima SERP.",
    howTo: ["Inserisci titolo e descrizione", "Vedi conteggio live e semaforo", "Ottimizza per SERP"],
    keyFeatures: ["Limite titolo 100, descrizione 5000", "Semaforo verde/giallo/rosso", "Anteprima SERP Google/YouTube", "Conteggio parole"],
    whoUses: [{ role: "SEO", desc: "ottimizzazione titoli" }, { role: "Creator", desc: "evita troncamenti" }, { role: "Copywriter", desc: "limiti precisi" }],
    related: [{ href: "/tools/tag-generator", title: "Tag Generator" }, { href: "/tools/thumbnail-downloader", title: "Thumbnail Downloader" }, { href: "/tools/earnings-calculator", title: "Earnings Calculator" }],
    faqs: [
      { q: "Titolo ideale lunghezza?", a: "50-60 caratteri per non troncare in SERP." },
      { q: "Descrizione troncata?", a: "Dopo 100-150 caratteri in preview, ma indicizzata tutta." },
      { q: "Conta emoji?", a: "Sì, 1 carattere cadauna." },
    ],
  },
  "show-notes": {
    slug: "show-notes",
    whatIs: "Genera show notes per podcast da trascrizione, con template Minimal, Dettagliato e SEO e capitoli.",
    howTo: ["Incolla trascrizione podcast", "Scegli template", "Copia show notes pronte"],
    keyFeatures: ["3 template", "Capitoli con i timestamp della trascrizione", "Saluti e ringraziamenti esclusi dai punti", "Parole chiave per la SEO"],
    whoUses: [{ role: "Podcaster", desc: "note puntata" }, { role: "Editor", desc: "descrizione episodio" }, { role: "Marketer", desc: "contenuti derivati" }],
    related: [{ href: "/tools/transcript-cleaner", title: "Transcript Cleaner" }, { href: "/tools/timestamp-generator", title: "Timestamp Generator" }, { href: "/tools/script-timer", title: "Script Timer" }],
    faqs: [
      { q: "Template quale scegliere?", a: "Minimal per descrizione breve, SEO per ranking." },
      { q: "Usa l'intelligenza artificiale?", a: "No: le note si costruiscono dalle frasi della trascrizione. Per un riassunto scritto dall'AI usa la chat di Resumari." },
      { q: "Lingua?", a: "Mantiene lingua originale." },
    ],
  },
};

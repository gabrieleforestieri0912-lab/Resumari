/**
 * Allineamento dei timestamp citati dall'AI alla trascrizione reale.
 *
 * Il modello riceve la trascrizione senza tempi (`s.text` concatenate) e
 * quindi ogni `[MM:SS Titolo]` che produce è inventato: cliccando si finisce
 * in un punto del video che non parla di quel contenuto.
 *
 * Qui i timestamp vengono ricalcolati dal testo della frase rispetto ai
 * segmenti reali della trascrizione. Regola: si mostra solo ciò che si può
 * verificare. Un timestamp che non trova riscontro viene rimosso, così nel
 * messaggio non c'è mai un link che porta al posto sbagliato.
 *
 * Modulo senza import server-only: usato sia dai route sia dai client.
 */

export type TimedSegment = {
  text: string;
  /** Secondi dall'inizio del video. */
  time: number;
  duration?: number;
};

/** Lettere minime perché una trascrizione contenga parlato e non solo "[Musica]". */
const MIN_SPOKEN_LETTERS = 12;
/** Limite sui segmenti accettati dal client: un video di 10 ore ne ha circa 20.000. */
const MAX_CLIENT_SEGMENTS = 30000;

/**
 * `false` se la trascrizione ha solo indicazioni come "[Musica]" o "♪". Le parole
 * ripetute contano una volta: sulla musica i sottotitoli automatici scrivono "Heat. Heat.".
 */
export function hasSpeech(segments: TimedSegment[] | null | undefined): boolean {
  const words = new Set<string>();
  let letters = 0;
  for (const s of segments || []) {
    for (const word of s.text.replace(/\[[^\]]*\]|\([^)]*\)/g, " ").toLowerCase().match(/\p{L}+/gu) || []) {
      if (words.has(word)) continue;
      words.add(word);
      letters += word.length;
      if (letters >= MIN_SPOKEN_LETTERS) return true;
    }
  }
  return false;
}

/**
 * Trascrizione che la chat ha già in memoria e rimanda con ogni domanda
 * (array, o JSON nel multipart). `null` se manca o non è valida.
 */
export function parseClientTranscript(value: unknown): TimedSegment[] | null {
  let list = value;
  if (typeof value === "string") {
    try {
      list = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(list) || list.length > MAX_CLIENT_SEGMENTS) return null;
  const segments = list
    .filter((s) => s && typeof s.text === "string" && Number.isFinite(s.time) && s.time >= 0)
    .map((s) => ({
      text: s.text as string,
      time: s.time as number,
      ...(Number.isFinite(s.duration) ? { duration: s.duration as number } : {}),
    }));
  return hasSpeech(segments) ? segments : null;
}

/** Risposta quando manca la trascrizione: senza, l'AI inventerebbe il contenuto. */
export const NO_TRANSCRIPT_MESSAGE =
  "Non ho la trascrizione di questo video, quindi non posso dirti con certezza di cosa parla. " +
  "Può non avere parlato o sottotitoli, oppure YouTube può averla negata per le troppe richieste: riprova tra qualche minuto.";

/** `M:SS` oppure `H:MM:SS` oltre un'ora. */
export function formatTimestamp(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Converte `MM:SS` / `HH:MM:SS` in secondi. Restituisce `null` se invalido. */
export function parseTimeToSeconds(value: string): number | null {
  const m = value.trim().match(/^(\d{1,3}):([0-5]?\d)(?::([0-5]?\d))?$/);
  if (!m) return null;
  if (m[3] !== undefined) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return Number(m[1]) * 60 + Number(m[2]);
}

// Parole funzionali: non portano informazione sul contenuto del segmento.
const STOPWORDS = new Set(
  (
    "a ad al allo ai all agl alla alle allo agli all agl con col coi da dal dallo dai dagl dagli dall dagl di del dello dei degli dell degl della delle dello " +
    "degli dell degl della delle in nel nello nei negli nell negl nella nelle nello in sul sullo sui sugli sull sugl sulla sulle sul sullo " +
    "tra e ed o ma che chi cui non per po piu quale quanto quanti quanta quante come dove quando perche perché cosa cosa' cosa’ " +
    "io tu lui lei noi voi loro mio mia miei mie tuo tua tuoi tue suo sua suoi sue nostro nostra nostri nostre vostro vostra " +
    "ecco già già' gia quindi allora cosi così se gli ne le ci vi si ne ho ha hai hanno aveva avevano ho fare faccio facciamo " +
    "the a an of to in on for and or but is are was were be been being it its this that these those with as at by from " +
    "you your we our they their he she his her i me my not no so if then than there here what which who whom how why when"
  ).split(/\s+/),
);

// Parole funzionali frequenti, per riconoscere la lingua di un testo.
const ITALIAN_MARKERS = new Set(
  "il lo la gli le un una di del della dei delle che non per con sono come anche questo questa nel nella alla perche quindi molto".split(" "),
);
const ENGLISH_MARKERS = new Set(
  "the and of to is that it you for are with this was have not but what they can his her from about there which would".split(" "),
);

// Spagnolo, francese e portoghese condividono "la", "un", "con" con l'italiano:
// senza questi un loro video passava per italiano e i timestamp venivano tolti.
const OTHER_MARKERS = new Set(
  "el los las que y en es por para muy est et les des dans pour vous nous os nao uma com voce".split(" "),
);
const SHARED_WITH_ITALIAN = new Set("lo la le un una del con come".split(" "));

/** `it`, `en` o `null` se il testo non è riconoscibile come uno dei due. */
export function detectLanguage(text: string): "it" | "en" | null {
  let it = 0;
  let en = 0;
  let other = 0;
  let onlyItalian = 0;
  for (const word of normalize(text).split(" ")) {
    if (ITALIAN_MARKERS.has(word)) {
      it++;
      if (!SHARED_WITH_ITALIAN.has(word)) onlyItalian++;
    }
    if (ENGLISH_MARKERS.has(word)) en++;
    if (OTHER_MARKERS.has(word)) other++;
  }
  if (it + en < 3 || other > Math.max(onlyItalian, en)) return null;
  if (it >= en * 2) return "it";
  if (en >= it * 2) return "en";
  return null;
}

/** Minuscole, senza accenti, solo lettere/cifre: "Perché" → "perche". */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Token significanti di un testo (stopword e token < 3 caratteri esclusi). */
export function tokenize(text: string): string[] {
  return normalize(text)
    .split(" ")
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
}

type Window = {
  /** Secondi di inizio della finestra. */
  start: number;
  /** Token presenti nella finestra con il loro peso. */
  counts: Map<string, number>;
};

export type TranscriptIndex = {
  segments: TimedSegment[];
  windows: Window[];
  /** idf di ogni token: i termini rari contano più di quelli comuni. */
  idf: Map<string, number>;
  /** Token indicizzati per segmento, per il raffinamento finale. */
  segmentTokens: string[][];
};

/**
 * Durata della finestra di ricerca. 45s ≈ un paragrafo di parlato: abbastanza
 * larga da non spezzare il contesto, stretta da non mescolare due argomenti.
 */
const WINDOW_SECONDS = 45;
const WINDOW_STEP_SECONDS = 15;
/**
 * Due finestre sono considerate "zone diverse" della trascrizione solo se
 * distano almeno questo valore. Le finestre da 45s si sovrappongono e lo stesso
 * argomento occupa spesso un minuto o più di parlato: senza questo margine il
 * controllo di ambiguità scambierebbe la finestra vicina per un'altra sezione.
 */
const DISTINCT_REGION_SECONDS = 120;

/** Costruisce l'indice di ricerca su una trascrizione con tempi. */
export function buildTranscriptIndex(segments: TimedSegment[]): TranscriptIndex {
  const ordered = [...(segments || [])]
    .filter((s) => s && typeof s.text === "string" && Number.isFinite(s.time))
    .sort((a, b) => a.time - b.time);

  const segmentTokens = ordered.map((s) => tokenize(s.text));
  const windows: Window[] = [];

  if (ordered.length > 0) {
    const totalTime = Math.max(
      ordered[ordered.length - 1].time + (ordered[ordered.length - 1].duration || 0),
      ordered[ordered.length - 1].time + 1,
    );
    for (let start = 0; start < Math.max(totalTime, WINDOW_SECONDS); start += WINDOW_STEP_SECONDS) {
      const end = start + WINDOW_SECONDS;
      const counts = new Map<string, number>();
      for (let i = 0; i < ordered.length; i++) {
        const t = ordered[i].time;
        if (t < start) continue;
        if (t >= end) break;
        for (const token of segmentTokens[i]) counts.set(token, (counts.get(token) || 0) + 1);
      }
      if (counts.size > 0) windows.push({ start, counts });
    }
  }

  // idf sui documenti-finestra: un termine che compare in quasi tutte le
  // finestre (es. "video", "today") non serve a distinguere nulla.
  const df = new Map<string, number>();
  for (const w of windows) {
    for (const token of w.counts.keys()) df.set(token, (df.get(token) || 0) + 1);
  }
  const total = Math.max(1, windows.length);
  const idf = new Map<string, number>();
  for (const [token, count] of df) idf.set(token, Math.log(1 + total / count));

  return { segments: ordered, windows, idf, segmentTokens };
}

function weightOf(index: TranscriptIndex, token: string): number {
  return index.idf.get(token) || 1;
}

/** Copertura ponderata di `tokens` dentro una finestra (0..1). */
function windowScore(index: TranscriptIndex, tokens: string[], counts: Map<string, number>): number {
  if (tokens.length === 0) return 0;
  let hit = 0;
  let total = 0;
  const unique = new Set(tokens);
  for (const token of unique) {
    const w = weightOf(index, token);
    total += w;
    if (counts.has(token)) hit += w;
  }
  return total > 0 ? hit / total : 0;
}

/**
 * Secondo esatto (inizio del segmento) più pertinente per un testo.
 *
 * Prima individua la finestra migliore, poi dentro la finestra scorre i
 * segmenti e sceglie quello in cui la copertura dei termini è più alta: il
 * risultato è il punto in cui l'agente inizia davvero a parlare di quel tema.
 */
export function alignToTranscript(
  index: TranscriptIndex,
  text: string,
  options: { minScore?: number; minMargin?: number } = {},
): { seconds: number; score: number } | null {
  const tokens = tokenize(text);
  if (tokens.length < 2 || index.windows.length === 0) return null;

  const minScore = options.minScore ?? 0.22;
  const minMargin = options.minMargin ?? 1.15;

  let best = { window: -1, score: 0 };
  for (let i = 0; i < index.windows.length; i++) {
    const score = windowScore(index, tokens, index.windows[i].counts);
    if (score > best.score) best = { window: i, score };
  }

  if (best.window < 0 || best.score < minScore) return null;

  // Le finestre si sovrappongono: quella successiva contiene quasi gli stessi
  // segmenti e ha di conseguenza lo stesso punteggio. Il confronto con il
  // "secondo classificato" vale solo con zone distanti della trascrizione:
  // altrimenti ogni frase it'd 45 secondi e il controllo non servirebbe a nulla.
  let second = 0;
  for (let i = 0; i < index.windows.length; i++) {
    if (i === best.window) continue;
    if (Math.abs(index.windows[i].start - index.windows[best.window].start) < DISTINCT_REGION_SECONDS) continue;
    const score = windowScore(index, tokens, index.windows[i].counts);
    if (score > second) second = score;
  }
  // Due zone del video plausibili allo stesso modo: meglio nessun timestamp
  // che uno casuale fra i due.
  if (second > 0 && best.score < second * minMargin) return null;

  const target = uniqueWeighted(index, tokens);
  const start = index.windows[best.window].start;
  const startIdx = firstSegmentIndexAtOrAfter(index, start);

  // Dentro la finestra: allineamento cumulativo, si sceglie l'inizio che
  // copre meglio i termini cercati (il resto è rumore di contesto).
  let bestSeconds = index.segments[startIdx]?.time ?? start;
  let bestCoverage = -1;
  const maxSpan = Math.min(index.segments.length, startIdx + 60);
  const seen = new Set<string>();
  for (let i = startIdx; i < maxSpan; i++) {
    for (const token of index.segmentTokens[i]) seen.add(token);
    if (i - startIdx > 3 && seen.size >= target.size) break;
    let hit = 0;
    let total = 0;
    for (const token of target.keys()) {
      const w = target.get(token)!;
      total += w;
      if (seen.has(token)) hit += w;
    }
    const coverage = total > 0 ? hit / total : 0;
    if (coverage > bestCoverage) {
      bestCoverage = coverage;
      bestSeconds = index.segments[i].time;
    }
  }

  return { seconds: Math.max(0, Math.round(bestSeconds)), score: best.score };
}

function uniqueWeighted(index: TranscriptIndex, tokens: string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const token of new Set(tokens)) out.set(token, weightOf(index, token));
  return out;
}

function firstSegmentIndexAtOrAfter(index: TranscriptIndex, seconds: number): number {
  const segments = index.segments;
  let lo = 0;
  let hi = segments.length - 1;
  let found = segments.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (segments[mid].time >= seconds) {
      found = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return found;
}

// `[MM:SS Titolo]`, `[HH:MM:SS Titolo]` o un `MM:SS` spaiato.
const BRACKET_TS = /\[(\d{1,3}:[0-5]?\d(?::[0-5]?\d)?)([^\]]*)\]/g;
const BRACKET_OR_BARE_TS = new RegExp(
  `${BRACKET_TS.source}|(?<![\\d:[])\\b(\\d{1,3}:[0-5]?\\d(?::[0-5]?\\d)?)\\b(?![\\]":])`,
  "g",
);

/** Ora del giorno ("sono le 10:00", "ore 9:30", "10:00 am"), non un punto del video. */
function isClockTime(index: TranscriptIndex | null, time: string, before: string, after: string): boolean {
  if (/(?:^|[^\p{L}])(?:ore|le|las)\s+$/iu.test(before) || /^\s?[ap]\.?m\b/i.test(after)) return true;
  // L'orario è pronunciato nel video: "alle 9:00" è una citazione.
  const spoken = new RegExp(`(?<![\\d:])${time}(?![\\d:])`);
  return index !== null && index.segments.some((s) => spoken.test(s.text));
}

/** Marker di timestamp: usati per non far trapelare i timestamp vicini nel contesto. */
const TS_MARKER_GLOBAL = /\[\d{1,3}:[0-5]?\d(?::[0-5]?\d)?[^\]]*\]/g;

/**
 * Testo da usare come query per il timestamp in `offset`.
 *
 * L'etichetta scritta dal modello ("Introduzione", "Pasta") è generica: il
 * contenuto vero è nella frase che *precede* il marker, e a volte anche in
 * quella successiva. Si prendono le ultime due frasi prima e la prima dopo,
 * fermandosi al marker successivo o a fine riga.
 */
function contextAround(text: string, offset: number, markerLength: number): string {
  // Il contesto si ferma alla riga del marker: in un elenco la voce
  // precedente parla di un altro momento del video e confonderebbe la ricerca.
  const lineStart = text.lastIndexOf("\n", offset - 1) + 1;
  const beforeRaw = text
    .slice(Math.max(lineStart, offset - 240), offset)
    .replace(TS_MARKER_GLOBAL, " ");
  const sentences = beforeRaw.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);
  const before = sentences.slice(-2).join(" ");

  const rest = text.slice(offset + markerLength, offset + markerLength + 200);
  const stop = rest.indexOf("\n");
  const after = (stop === -1 ? rest : rest.slice(0, stop)).replace(TS_MARKER_GLOBAL, " ");

  return `${before} ${after}`;
}

/** Toglie il markdown per non influenzare il confronto con la trascrizione. */
function plain(text: string): string {
  return text
    .replace(/\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/[*_`#>]/g, " ")
    .replace(/https?:\/\/\S+/g, " ");
}

/**
 * Caratteri di trascrizione inviati al modello per una domanda normale.
 * Circa 10.000 token: sta comodamente nel contesto dei modelli in uso e copre
 * per intero un video di 40 minuti.
 */
export const TRANSCRIPT_CHAR_BUDGET = 40000;

/** Budget più ampio per le domande "in che punto…?", che richiedono righe più fitte. */
export const LOCATE_TRANSCRIPT_CHAR_BUDGET = 60000;

/** Sotto questa lunghezza una riga condensata perde il senso: si allargano i blocchi. */
const MIN_CONDENSED_LINE_CHARS = 60;

export type TimedTranscript = {
  text: string;
  /** Segmenti rappresentati nel testo (tutti, anche quando è condensato). */
  segments: TimedSegment[];
  /**
   * `true` se il video era troppo lungo per il budget e ogni riga è stata
   * accorciata: il testo copre comunque l'intero video, dall'inizio alla fine.
   */
  condensed: boolean;
};

type Bucket = { start: number; text: string };

function bucketize(ordered: TimedSegment[], windowSeconds: number): Bucket[] {
  const buckets: Bucket[] = [];
  let current: TimedSegment[] = [];
  let start = ordered[0].time;
  const flush = () => {
    const text = current.map((s) => s.text.trim()).join(' ').replace(/\s+/g, ' ').trim();
    if (text) buckets.push({ start, text });
  };
  for (const segment of ordered) {
    if (current.length > 0 && segment.time - start >= windowSeconds) {
      flush();
      current = [];
    }
    if (current.length === 0) start = segment.time;
    current.push(segment);
  }
  if (current.length > 0) flush();
  return buckets;
}

/** Accorcia `text` a `max` caratteri senza spezzare l'ultima parola. */
function shorten(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, Math.max(1, max - 1));
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

/**
 * Prepara la trascrizione per il prompt, **mantenendo i tempi**.
 *
 * Ogni riga è preceduta dal suo `[MM:SS]` reale, così il modello può solo
 * citare tempi che ha visto. I segmenti sono raggruppati in blocchi da
 * `windowSeconds` per non occupare il contesto con un timestamp ogni due parole.
 *
 * Se il video supera il budget **non si taglia la fine**: prima si
 * allargano i blocchi, poi ogni riga viene accorciata in proporzione. Il
 * modello vede così l'intero video, dall'inizio alla fine, invece dei soli
 * primi minuti (prima un video di 2 ore e mezza arrivava al 13%).
 */
export function buildTimedTranscript(
  segments: TimedSegment[] | null | undefined,
  options: { windowSeconds?: number; maxChars?: number } = {},
): TimedTranscript {
  let windowSeconds = options.windowSeconds ?? 15;
  const maxChars = options.maxChars ?? TRANSCRIPT_CHAR_BUDGET;

  const ordered = [...(segments || [])]
    .filter((s) => s && typeof s.text === 'string' && s.text.trim() && Number.isFinite(s.time))
    .sort((a, b) => a.time - b.time);

  if (ordered.length === 0) return { text: '', segments: [], condensed: false };

  const render = (buckets: Bucket[], perLine?: number) =>
    buckets
      .map((b) => `[${formatTimestamp(b.start)}] ${perLine ? shorten(b.text, perLine) : b.text}`)
      .join('\n');

  let buckets = bucketize(ordered, windowSeconds);
  const full = render(buckets);
  if (full.length <= maxChars) return { text: full, segments: ordered, condensed: false };

  // Troppo lungo: si allargano i blocchi finché ogni riga può tenere abbastanza
  // testo da avere senso, poi si accorcia ogni riga alla stessa lunghezza.
  const perLineFor = (list: Bucket[]) => {
    const prefixes = list.reduce((sum, b) => sum + formatTimestamp(b.start).length + 4, 0);
    return Math.floor((maxChars - prefixes) / Math.max(1, list.length));
  };
  while (perLineFor(buckets) < MIN_CONDENSED_LINE_CHARS && windowSeconds < 600) {
    windowSeconds *= 2;
    buckets = bucketize(ordered, windowSeconds);
  }

  let text = render(buckets, Math.max(8, perLineFor(buckets)));
  // Sicurezza: con budget minuscoli si tolgono righe a intervalli regolari,
  // mantenendo sempre la prima e l'ultima.
  while (text.length > maxChars && buckets.length > 2) {
    buckets = buckets.filter((_, i) => i === 0 || i === buckets.length - 1 || i % 2 === 0);
    text = render(buckets, Math.max(8, perLineFor(buckets)));
  }

  return { text: text.slice(0, maxChars), segments: ordered, condensed: true };
}

/** Nota per il prompt quando la trascrizione è stata condensata. */
export const CONDENSED_TRANSCRIPT_NOTE =
  '\nIl video è lungo: ogni riga della trascrizione riporta solo l\u2019inizio di quanto viene detto in quell\u2019intervallo, ma le righe coprono tutto il video dall\u2019inizio alla fine. Considera l\u2019intero video, non solo la prima parte, e se un dettaglio potrebbe trovarsi nelle parti accorciate dillo.';

/**
 * Regole da aggiungere al prompt quando la trascrizione è già stata passata
 * con i tempi (`buildTimedTranscript`).
 */
export const TS_PROMPT_RULES =
  '\nI timestamp sono parte della trascrizione: ogni riga è preceduta dal suo tempo reale [MM:SS]. ' +
  'Puoi citare SOLO tempi che compaiono già in quelle righe: non inventarli, non arrotondarli, non stimarli dal punto del video.' +
  ' Se la riga non indica chiaramente quando inizia quanto stai descrivendo, scrivi il momento solo per i passaggi di cui sei sicuro.' +
  ' Meglio nessun timestamp che uno sbagliato: un link che porta nel punto sbagliato fa perdere tempo alla persona che legge.' +
  '\nIl titolo dentro le parentesi è sempre una citazione: copia da 3 a 7 parole consecutive della trascrizione, nella LINGUA ORIGINALE del video, anche se rispondi in un\u2019altra lingua (video in inglese: [1:13 we know the game and we\u2019re], non [1:13 conosciamo il gioco]). Non tradurlo e non riassumerlo: la spiegazione in italiano va fuori dalle parentesi.' +
  '\nDel video conosci SOLO titolo, canale e trascrizione: non vedi le immagini. Non descrivere inquadrature, luoghi, gesti, aspetto o toni di voce, e non aggiungere trama, date o fatti che ricordi da altre fonti, nemmeno se il video è famoso.' +
  ' Se la trascrizione è breve, la risposta dev\u2019essere breve: questa regola vale più di qualsiasi lunghezza minima o numero di timestamp richiesto.';

/**
 * Istruzioni aggiuntive quando l'utente chiede DOVE nel video si parla di
 * qualcosa ("dove dice che…?", "a che minuto…?", "in che punto…?").
 * Senza queste il modello risponde con un riassunto testuale senza alcun
 * riferimento cliccabile, e l'utente non sa dove saltare nel video.
 */
export const LOCATE_PROMPT_RULES =
  '\nL\u2019utente chiede in quale PUNTO del video si parla di qualcosa: la risposta DEVE contenere almeno un timestamp nel formato [MM:SS Titolo breve] copiato da una riga della trascrizione in cui quel contenuto viene detto davvero. ' +
  'Dopo il timestamp aggiungi una frase che riassume cosa viene detto in quel punto, citando quasi alla lettera le parole della trascrizione. ' +
  'Se nella trascrizione non trovi quel contenuto, dillo esplicitamente ("non ne parla nel video") invece di indicare un minuto a caso.';

/** Domanda che chiede di localizzare un punto del video (it/en). */
const LOCATE_RE =
  /(dove|in che punto|a che (minuto|punto|ora)|quando (parla|dice|viene|nomina)|quale momento|quale punto|a quale minut|which (part|moment|minute)|what (time|timestamp|minute)|where (does|in the video)|timestamp|capitolo|chapter)/i;

/** `true` se il messaggio chiede dove/quando nel video si parla di qualcosa. */
export function isLocateQuestion(message: string): boolean {
  return LOCATE_RE.test(message || '');
}

// L'indice costa O(segmenti × finestre): su una trascrizione lunga rifarlo a
// ogni render di ogni messaggio sarebbe inutilmente pesante. La cache è su
// WeakMap, quindi si libera da sola quando la trascrizione non serve più.
const indexCache = new WeakMap<TimedSegment[], TranscriptIndex>();

/** Indice di una trascrizione, riusato finché lo stesso array resta valido. */
export function getTranscriptIndex(segments: TimedSegment[]): TranscriptIndex {
  const cached = indexCache.get(segments);
  if (cached) return cached;
  const built = buildTranscriptIndex(segments);
  indexCache.set(segments, built);
  return built;
}

export type AlignOptions = {
  /** Soglia sotto la quale il timestamp viene rimosso. */
  minScore?: number;
};

/**
 * Copertura minima dei termini della frase nel punto indicato dal modello
 * perché quel punto venga considerato giusto (stessa scala di `windowScore`).
 */
const KEEP_MODEL_TIME_MIN_SCORE = 0.2;

/** Di quanto deve essere migliore un'altra zona del video per spostare il link lì. */
const RELOCATE_RATIO = 1.5;

/** Fine del video secondo la trascrizione, con un piccolo margine. */
function transcriptEnd(index: TranscriptIndex): number {
  const last = index.segments[index.segments.length - 1];
  return last ? last.time + (last.duration || 0) + 5 : 0;
}

/** Inizio del segmento in corso al secondo `seconds`: il click parte dall'inizio della frase. */
function snapToSegmentStart(index: TranscriptIndex, seconds: number): number {
  const segments = index.segments;
  let lo = 0;
  let hi = segments.length - 1;
  let found = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (segments[mid].time <= seconds + 0.5) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return Math.max(0, Math.floor(segments[found]?.time ?? seconds));
}

/** Parole consecutive in comune perché un'etichetta sia una citazione della trascrizione. */
const MIN_QUOTE_WORDS = 3;
/** Quota di parole che bastano per riconoscere una citazione accorciata. */
const NEAR_QUOTE_COVERAGE = 0.75;
/** Quanto può distare la citazione dal tempo scritto dal modello. */
const QUOTE_RADIUS_SECONDS = 60;

/**
 * Inizio del segmento in cui viene detta la frase citata in `label`, il più
 * vicino a `seconds`. Il modello legge blocchi da 15 secondi e scrive l'inizio
 * del blocco: qui si risale al secondo della frase, in qualunque lingua.
 */
function quotedSegmentStart(index: TranscriptIndex, label: string, seconds: number): number | null {
  const quote = normalize(label).split(" ").filter(Boolean);
  if (quote.length < MIN_QUOTE_WORDS) return null;
  const words: { word: string; time: number }[] = [];
  for (const s of index.segments) {
    if (Math.abs(s.time - seconds) > QUOTE_RADIUS_SECONDS) continue;
    for (const word of normalize(s.text).split(" ")) if (word) words.push({ word, time: s.time });
  }
  let best: number | null = null;
  for (let i = 0; i + quote.length <= words.length; i++) {
    if (!quote.every((w, k) => words[i + k].word === w)) continue;
    if (best === null || Math.abs(words[i].time - seconds) < Math.abs(best - seconds)) best = words[i].time;
  }
  if (best !== null) return Math.floor(best);

  // Citazione accorciata dal modello: quasi tutte le sue parole in due segmenti di fila.
  const target = [...new Set(tokenize(label))];
  if (target.length < MIN_QUOTE_WORDS) return null;
  let bestRank = -1;
  index.segments.forEach((s, i) => {
    if (Math.abs(s.time - seconds) > QUOTE_RADIUS_SECONDS) return;
    const own = target.filter((t) => index.segmentTokens[i].includes(t)).length;
    const pair = target.filter((t) => index.segmentTokens[i].includes(t) || index.segmentTokens[i + 1]?.includes(t)).length;
    if (own === 0 || pair / target.length < NEAR_QUOTE_COVERAGE) return;
    const rank = pair + own / (target.length + 1);
    if (rank > bestRank) {
      bestRank = rank;
      best = s.time;
    }
  });
  return best === null ? null : Math.floor(best);
}

/** Copertura dei termini di `text` nelle finestre che contengono il secondo `seconds`. */
function scoreAt(index: TranscriptIndex, text: string, seconds: number): number | null {
  const tokens = tokenize(text);
  if (tokens.length < 2) return null;
  let best = 0;
  for (const w of index.windows) {
    if (w.start > seconds) break;
    if (seconds < w.start + WINDOW_SECONDS) best = Math.max(best, windowScore(index, tokens, w.counts));
  }
  return best;
}

/**
 * Riscrive i timestamp di un messaggio AI usando la trascrizione reale.
 *
 * Il modello riceve la trascrizione con i tempi reali e deve copiarli, quindi
 * il suo minuto è il punto di partenza; qui si verifica:
 *
 * - **stessa lingua** di risposta e video: il minuto resta se la frase che lo
 *   accompagna parla di ciò che il video dice in quel punto; altrimenti si
 *   cerca il punto giusto per parole, e se non c'è il timestamp si toglie;
 * - **lingue diverse** (es. risposta in italiano su un video in inglese): le
 *   parole non sono confrontabili, quindi il minuto resta se cade dentro il
 *   video, agganciato all'inizio della frase;
 * - **senza trascrizione** tutti i timestamp vengono rimossi: è preferibile
 *   nessun link a un link bugiardo.
 */
export function alignTimestampsInMarkdown(
  markdown: string,
  segments: TimedSegment[] | null | undefined,
  options: AlignOptions = {},
): string {
  if (!markdown) return markdown;
  // Parentesi chiusa due volte dal modello: "[0:01] titolo]" → "[0:01 titolo]".
  markdown = markdown.replace(/\[(\d{1,3}:[0-5]?\d(?::[0-5]?\d)?)\][ \t]*([^[\]\n]{1,120})\]/g, "[$1 $2]");
  const hasTranscript = Array.isArray(segments) && segments.length > 0;
  const index = hasTranscript ? getTranscriptIndex(segments!) : null;

  const answerLanguage = detectLanguage(plain(markdown));
  const videoLanguage = index
    ? detectLanguage(index.segments.slice(0, 400).map((s) => s.text).join(" "))
    : null;
  // Risposta troppo breve per riconoscerne la lingua: è confrontabile se la
  // maggior parte delle sue parole compare nella trascrizione.
  const answerTokens = [...new Set(tokenize(plain(markdown)))];
  const sharedRatio =
    index && answerTokens.length > 0
      ? answerTokens.filter((t) => index.idf.has(t)).length / answerTokens.length
      : 0;
  const comparable =
    answerLanguage !== null && videoLanguage !== null
      ? answerLanguage === videoLanguage
      : sharedRatio >= 0.5;
  const end = index ? transcriptEnd(index) : 0;

  // Tempi citati, in ordine di apparizione. In una scaletta (almeno 4 tempi) un
  // tempo copiato da una riga reale e in ordine con i vicini è affidabile: nomi
  // ripetuti in tutto il video attiravano il link lontano dal punto giusto.
  const cited = [...markdown.matchAll(BRACKET_TS)].map((m) => ({
    offset: m.index,
    seconds: parseTimeToSeconds(m[1]) ?? -1,
  }));
  const inSequence = (offset: number, seconds: number) => {
    const i = cited.findIndex((c) => c.offset === offset);
    if (i < 0 || cited.length < 4 || !index!.segments.some((s) => Math.floor(s.time) === seconds)) return false;
    return (i === 0 || cited[i - 1].seconds <= seconds) && (i === cited.length - 1 || cited[i + 1].seconds >= seconds);
  };

  const replaceMarker = (marker: string, timeStr: string, label: string, offset: number) => {
    if (!index) return "";
    const cleanLabel = label.trim();
    const render = (seconds: number) => `[${formatTimestamp(seconds)}${cleanLabel ? ` ${cleanLabel}` : ""}]`;
    const modelSeconds = parseTimeToSeconds(timeStr);
    const inVideo = modelSeconds !== null && modelSeconds <= end;
    // A volte la citazione è dopo la parentesi: "[0:01] the cool thing about…".
    const following = normalize(markdown.slice(offset + marker.length, offset + marker.length + 80).split("\n")[0]);
    const quote = cleanLabel || following.split(" ").slice(0, 5).join(" ");
    const quoted = inVideo ? quotedSegmentStart(index, quote, modelSeconds!) : null;
    if (quoted !== null) return render(quoted);
    const query = plain(`${label} ${contextAround(markdown, offset, marker.length)}`);

    if (!comparable) {
      // Lingue diverse o non riconoscibili: il confronto per parole non è
      // possibile, si tiene il tempo copiato dal modello se è plausibile.
      if (inVideo) return render(snapToSegmentStart(index, modelSeconds!));
      const hit = alignToTranscript(index, query, { minScore: options.minScore });
      return hit ? render(hit.seconds) : "";
    }

    const hit = alignToTranscript(index, query, { minScore: options.minScore });
    if (inVideo) {
      const score = scoreAt(index, query, modelSeconds!);
      if (score === null) return render(snapToSegmentStart(index, modelSeconds!));
      if (score > 0 && inSequence(offset, modelSeconds!)) return render(snapToSegmentStart(index, modelSeconds!));
      // Un'altra zona del video corrisponde molto meglio: il modello ha
      // sbagliato riga, si sposta il link dove se ne parla davvero.
      const clearlyElsewhere =
        hit !== null &&
        hit.score > score * RELOCATE_RATIO &&
        Math.abs(hit.seconds - modelSeconds!) > DISTINCT_REGION_SECONDS / 2;
      if (!clearlyElsewhere && score >= KEEP_MODEL_TIME_MIN_SCORE) {
        return render(snapToSegmentStart(index, modelSeconds!));
      }
    }
    return hit ? render(hit.seconds) : "";
  };

  // Una sola passata: gli offset restano quelli di `markdown` e gli orari dentro
  // un'etichetta non vengono toccati. I tempi nudi verificati escono tra
  // parentesi: solo quelli tra parentesi diventano link.
  const out = markdown.replace(BRACKET_OR_BARE_TS, (full, timeStr, label, bareTime, offset) => {
    if (!bareTime) return replaceMarker(full, timeStr, label || "", offset);
    const before = markdown.slice(Math.max(0, offset - 12), offset);
    const after = markdown.slice(offset + full.length, offset + full.length + 6);
    return isClockTime(index, bareTime, before, after) ? full : replaceMarker(full, bareTime, "", offset);
  });

  // Spaziature residui lasciati dalla rimozione dei marker.
  return out
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .trim();
}

type MessageWithVideo = { videoId?: unknown; transcript?: unknown };

/**
 * Trascrizione con cui verificare i timestamp di ogni messaggio di una chat.
 *
 * Una chat può contenere più video: ogni risposta va verificata sulla
 * trascrizione del *suo* video (`videoId` del messaggio), non su quella del
 * primo video della conversazione. Senza `videoId` si usa l'ultima
 * trascrizione comparsa prima del messaggio.
 */
export function transcriptsForMessages(messages: MessageWithVideo[]): (TimedSegment[] | null)[] {
  const byVideo = new Map<string, TimedSegment[]>();
  let latest: TimedSegment[] | null = null;
  return messages.map((m) => {
    if (Array.isArray(m.transcript) && m.transcript.length > 0) {
      latest = m.transcript as TimedSegment[];
      if (typeof m.videoId === "string" && m.videoId) byVideo.set(m.videoId, latest);
    }
    if (typeof m.videoId === "string" && m.videoId && byVideo.has(m.videoId)) {
      return byVideo.get(m.videoId)!;
    }
    return latest;
  });
}

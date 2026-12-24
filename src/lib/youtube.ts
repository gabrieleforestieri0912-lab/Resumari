import { YoutubeTranscript } from "youtube-transcript";
import {
  extractYouTubeVideoId,
  parseISODuration,
  extractYouTubeChannelRef,
  extractYouTubePlaylistId,
} from "./youtube-ids";
import { hasSpeech } from "./timestamps";

// Re-export degli helper puri (ID/playlist/durate) così le route importano
// tutto da un solo modulo server. Gli alias legacy evitano di riscrivere i
// nomi usati nelle route esistenti.
export {
  extractYouTubeVideoId,
  parseISODuration,
  extractYouTubeChannelRef,
  extractYouTubePlaylistId,
};
export const getYouTubeVideoId = extractYouTubeVideoId;
export const parseDuration = parseISODuration;
export const getYouTubeChannelId = extractYouTubeChannelRef;
export const getYouTubePlaylistId = extractYouTubePlaylistId;

/**
 * Recupero delle trascrizioni YouTube.
 *
 * Livello 1 — API InnerTube (client ANDROID): restituisce l'elenco delle
 *   tracce di sottotitoli del video; si sceglie quella nella lingua parlata
 *   (vedi `pickCaptionTrack`) e se ne scarica l'XML con i tempi reali.
 * Livello 2 — con `SUPADATA_API_KEY`, il servizio Supadata: YouTube nega
 *   spesso i sottotitoli ai server cloud come Vercel.
 *   Senza chiave, il pacchetto `youtube-transcript` (scraping della pagina). I suoi tempi arrivano in millisecondi (formato srv3) o in
 *   secondi (formato classico): `normalizePackageSegments` li porta sempre a
 *   secondi.
 *
 * Non esistono più ripieghi senza tempi reali: una trascrizione con tempi
 * stimati produrrebbe timestamp che sembrano veri ma portano nel punto
 * sbagliato del video. Meglio dire che la trascrizione non è disponibile.
 */

export interface TranscriptSegment {
  text: string;
  /** Secondi dall'inizio del video. */
  time: number;
  /** Secondi. */
  duration: number;
}

export interface TranscriptResult {
  transcript: TranscriptSegment[];
  /** Codice lingua della traccia usata (es. `it`, `en`). */
  language: string;
}

/** Traccia di sottotitoli come la descrive il player di YouTube. */
export interface CaptionTrack {
  baseUrl: string;
  languageCode: string;
  /** `asr` per i sottotitoli generati automaticamente dal parlato. */
  kind?: string;
  vssId?: string;
}

/** Lingue preferite quando il video non dice quale lingua si parla. */
const PREFERRED_LANGUAGES = ["it", "en"];

/** `en-US` → `en`. */
function baseLanguage(code: string | undefined): string {
  return (code || "").split(/[-_]/)[0].toLowerCase();
}

function isYouTubeUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "youtube.com" || host.endsWith(".youtube.com");
  } catch {
    return false;
  }
}

/**
 * Sceglie la traccia nella lingua in cui si parla nel video.
 *
 * La traccia automatica (`kind: asr`) è generata dal parlato, quindi la sua
 * lingua è quella originale: si preferisce una traccia manuale nella stessa
 * lingua (più accurata), altrimenti la automatica. Le altre tracce manuali
 * sono spesso traduzioni: si usano solo se il video non ha una traccia
 * automatica, preferendo italiano e inglese.
 */
export function pickCaptionTrack(
  tracks: CaptionTrack[] | null | undefined,
  preferred: string[] = PREFERRED_LANGUAGES,
): CaptionTrack | null {
  const valid = (tracks || []).filter((t) => t && t.baseUrl && isYouTubeUrl(t.baseUrl));
  if (valid.length === 0) return null;

  const asr = valid.find((t) => t.kind === "asr");
  if (asr) {
    const spoken = baseLanguage(asr.languageCode);
    const manual = valid.find((t) => t.kind !== "asr" && baseLanguage(t.languageCode) === spoken);
    return manual || asr;
  }

  for (const lang of preferred) {
    const match = valid.find((t) => baseLanguage(t.languageCode) === lang);
    if (match) return match;
  }
  return valid[0];
}

function decodeEntities(text: string): string {
  const once = (t: string) =>
    t
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
      .replace(/&amp;/g, "&");
  // YouTube a volte codifica due volte (`&amp;#39;`): una seconda passata
  // sistema il caso senza toccare il testo già pulito.
  return once(once(text));
}

function cleanCaptionText(raw: string): string {
  return decodeEntities(raw.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
}

/**
 * XML dei sottotitoli → segmenti in secondi.
 *
 * - srv3: `<p t="ms" d="ms">…</p>` (tempi in millisecondi)
 * - classico: `<text start="s" dur="s">…</text>` (tempi in secondi)
 */
export function parseCaptionXml(xml: string): TranscriptSegment[] {
  const out: TranscriptSegment[] = [];

  const srv3 = /<p\s+t="(\d+)"(?:\s+d="(\d+)")?[^>]*>([\s\S]*?)<\/p>/g;
  for (const m of xml.matchAll(srv3)) {
    const text = cleanCaptionText(m[3]);
    if (text) out.push({ text, time: Number(m[1]) / 1000, duration: Number(m[2] || 0) / 1000 });
  }
  if (out.length > 0) return out;

  const classic = /<text\s+start="([\d.]+)"(?:\s+dur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/g;
  for (const m of xml.matchAll(classic)) {
    const text = cleanCaptionText(m[3]);
    if (text) out.push({ text, time: parseFloat(m[1]), duration: parseFloat(m[2] || "0") });
  }
  return out;
}

const INNERTUBE_PLAYER_URL = "https://www.youtube.com/youtubei/v1/player?prettyPrint=false";
const INNERTUBE_CLIENT_VERSION = "20.10.38";

/** Elenco delle tracce di sottotitoli di un video (InnerTube, client ANDROID). */
async function fetchCaptionTracks(videoId: string, signal: AbortSignal): Promise<CaptionTrack[] | null> {
  try {
    const res = await fetch(INNERTUBE_PLAYER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": `com.google.android.youtube/${INNERTUBE_CLIENT_VERSION} (Linux; U; Android 14)`,
      },
      body: JSON.stringify({
        context: { client: { clientName: "ANDROID", clientVersion: INNERTUBE_CLIENT_VERSION } },
        videoId,
      }),
      signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    if (Array.isArray(tracks) && tracks.length > 0) return tracks;
    console.warn(`Nessuna traccia da YouTube per ${videoId}: ${data?.playabilityStatus?.status}`);
    return null;
  } catch {
    return null;
  }
}

async function getTranscriptViaInnerTube(
  videoId: string,
  signal: AbortSignal,
): Promise<TranscriptResult | null> {
  const track = pickCaptionTrack(await fetchCaptionTracks(videoId, signal));
  if (!track) return null;
  try {
    const res = await fetch(track.baseUrl, { signal });
    if (!res.ok) {
      // I sottotitoli esistono ma YouTube li nega (429: troppe richieste).
      console.warn(`Sottotitoli negati da YouTube: HTTP ${res.status} per ${videoId}`);
      return null;
    }
    const transcript = parseCaptionXml(await res.text());
    if (transcript.length === 0) return null;
    return { transcript, language: baseLanguage(track.languageCode) || "und" };
  } catch {
    return null;
  }
}

type PackageSegment = { text?: string; offset?: number; duration?: number; lang?: string };

/**
 * Il pacchetto restituisce `offset`/`duration` in millisecondi per il formato
 * srv3 (interi) e in secondi per quello classico (decimali): senza questa
 * distinzione un video di 10 minuti finirebbe tutto nel primo secondo.
 */
export function normalizePackageSegments(list: PackageSegment[]): TranscriptSegment[] {
  const inSeconds = list.some(
    (s) => !Number.isInteger(s.offset ?? 0) || !Number.isInteger(s.duration ?? 0),
  );
  const factor = inSeconds ? 1 : 1 / 1000;
  return list
    .map((s) => ({
      text: decodeEntities(s.text || "").replace(/\s+/g, " ").trim(),
      time: (s.offset || 0) * factor,
      duration: (s.duration || 0) * factor,
    }))
    .filter((s) => s.text.length > 0);
}

async function getTranscriptViaPackage(
  videoId: string,
  signal: AbortSignal,
): Promise<TranscriptResult | null> {
  // Il pacchetto accetta un fetch personalizzato: si inoltra il segnale di
  // abort, così una richiesta bloccata non consuma tutto il tempo disponibile.
  const fetchFn: typeof globalThis.fetch = (input, init) => fetch(input, { ...init, signal });

  for (const lang of [...PREFERRED_LANGUAGES, undefined]) {
    try {
      const list = await YoutubeTranscript.fetchTranscript(videoId, {
        ...(lang ? { lang } : {}),
        fetch: fetchFn,
      });
      const transcript = normalizePackageSegments(list || []);
      if (transcript.length > 0) {
        return { transcript, language: baseLanguage(list[0]?.lang) || "und" };
      }
    } catch {
      if (signal.aborted) return null;
    }
  }
  return null;
}

const SUPADATA_CACHE_SECONDS = 30 * 24 * 60 * 60;

/**
 * Sottotitoli esistenti tramite Supadata (1 credito a video, tempi in ms).
 * `mode=native`: mai la trascrizione generata, che costa 2 crediti al minuto.
 * La cache di Next è condivisa tra le istanze: lo stesso video non si ripaga.
 */
async function getTranscriptViaSupadata(
  videoId: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<TranscriptResult | null> {
  try {
    const url = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
    const res = await fetch(`https://api.supadata.ai/v1/transcript?url=${url}&mode=native`, {
      headers: { "x-api-key": apiKey },
      signal,
      next: { revalidate: SUPADATA_CACHE_SECONDS },
    });
    // 206: video senza sottotitoli. 401/402/429: chiave o crediti da controllare.
    if (res.status !== 200) {
      console.warn(`Supadata: HTTP ${res.status} per ${videoId}`);
      return null;
    }
    const data = await res.json();
    if (!Array.isArray(data?.content)) return null;
    const transcript: TranscriptSegment[] = (data.content as PackageSegment[])
      .map((s) => ({
        text: cleanCaptionText(s.text || ""),
        time: (s.offset || 0) / 1000,
        duration: (s.duration || 0) / 1000,
      }))
      .filter((s) => s.text.length > 0);
    return transcript.length > 0 ? { transcript, language: baseLanguage(data.lang) || "und" } : null;
  } catch (error) {
    console.warn(`Supadata non raggiungibile per ${videoId}: ${(error as Error).name}`);
    return null;
  }
}

export interface VideoDetails {
  title: string;
  description: string;
  channelTitle: string;
  channelId?: string;
  thumbnail?: string | null;
  viewCount?: string;
  likeCount?: string;
  publishedAt?: string;
  durationSec?: number;
}

function getYouTubeApiKey(): string {
  return process.env.YOUTUBE_API_KEY || "";
}

/**
 * Dettagli di un video tramite YouTube Data API v3. La chiave viene letta
 * a ogni chiamata (non a import-time) così un cambio env non richiede fix.
 * Ritorna `null` se la chiave manca o il video non esiste.
 */
export async function getVideoDetails(videoId: string): Promise<VideoDetails | null> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) return null;
  try {
    const url = `https://www.googleapis.com/youtube/v3/videos?id=${videoId}&key=${apiKey}&part=snippet,contentDetails,statistics`;
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    const item = data?.items?.[0];
    if (!item) return null;
    return {
      title: item.snippet.title,
      description: item.snippet.description,
      channelTitle: item.snippet.channelTitle,
      channelId: item.snippet.channelId,
      thumbnail: item.snippet.thumbnails?.high?.url,
      viewCount: item.statistics?.viewCount || "0",
      likeCount: item.statistics?.likeCount || "0",
      publishedAt: item.snippet.publishedAt,
      durationSec: parseISODuration(item.contentDetails?.duration || "PT0S"),
    };
  } catch (error) {
    console.error("Error fetching video details:", error);
    return null;
  }
}

/**
 * Risolve un handle/canale in channelId. Accetta URL completi o handle grezzi.
 */
/** Id del canale che corrisponde esattamente al parametro (`forHandle=@nome`, `forUsername=nome`). */
async function channelIdFor(param: string, apiKey: string): Promise<string | null> {
  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=id&${param}&key=${apiKey}`);
    const data = await res.json();
    return data?.items?.[0]?.id || null;
  } catch {
    return null;
  }
}

/**
 * Id di un canale da URL o handle.
 *
 * Gli handle si cercano per corrispondenza esatta (`forHandle`, 1 unità di
 * quota). Prima si usava la ricerca testuale (`search`, 100 unità) e il primo
 * risultato: poteva non trovare il canale (`@Tiracconto-Hub`) o restituirne
 * un altro. La ricerca resta solo come ultima risorsa per gli URL `/c/nome`,
 * che l'API non sa risolvere direttamente.
 */
export async function resolveChannelId(channelUrlOrHandle: string): Promise<string | null> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey || !channelUrlOrHandle) return null;
  const ref = extractYouTubeChannelRef(channelUrlOrHandle) ?? {
    type: "handle" as const,
    value: channelUrlOrHandle.trim().replace(/^@/, ""),
  };
  if (!ref.value) return null;
  if (ref.type === "id") return ref.value;

  const handle = `forHandle=${encodeURIComponent(`@${ref.value}`)}`;
  if (ref.type === "handle") return channelIdFor(handle, apiKey);
  if (ref.type === "user") {
    return (await channelIdFor(`forUsername=${encodeURIComponent(ref.value)}`, apiKey)) || channelIdFor(handle, apiKey);
  }

  // URL personalizzato /c/nome: spesso coincide con l'handle.
  const byHandle = await channelIdFor(handle, apiKey);
  if (byHandle) return byHandle;
  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&q=${encodeURIComponent(ref.value)}&key=${apiKey}&maxResults=1`,
    );
    const data = await res.json();
    return data?.items?.[0]?.id?.channelId || null;
  } catch {
    return null;
  }
}

export interface ChannelVideosResult {
  channelId: string;
  channelTitle: string;
  channelThumbnail: string | null;
  channelDescription: string;
  uploadsPlaylistId: string;
  videos: Array<{ videoId: string; title: string; publishedAt: string }>;
}

/**
 * Canale + ultimi video (via playlist uploads). Centralizza la logica oggi
 * duplicata in `/api/channel-videos`, `/api/channel-info` e bulk transcript.
 */
export async function fetchChannelVideos(
  channelUrlOrHandle: string,
  maxVideos = 50,
): Promise<ChannelVideosResult | null> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) return null;
  const channelId = await resolveChannelId(channelUrlOrHandle);
  if (!channelId) return null;

  const channelUrl = `https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails&id=${channelId}&key=${apiKey}`;
  const channelRes = await fetch(channelUrl);
  const channelData = await channelRes.json();
  const channel = channelData?.items?.[0];
  if (!channel) return null;

  const uploadsPlaylistId = channel.contentDetails.relatedPlaylists.uploads;
  const videos: ChannelVideosResult["videos"] = [];
  let nextPageToken = "";
  do {
    const playlistUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${uploadsPlaylistId}&maxResults=50&pageToken=${nextPageToken}&key=${apiKey}`;
    const playlistRes = await fetch(playlistUrl);
    const playlistData = await playlistRes.json();
    if (!playlistData?.items) break;
    for (const item of playlistData.items) {
      const vid = item?.snippet?.resourceId?.videoId;
      if (vid) videos.push({ videoId: vid, title: item.snippet.title, publishedAt: item.snippet.publishedAt });
      if (videos.length >= maxVideos) break;
    }
    nextPageToken = playlistData.nextPageToken || "";
  } while (nextPageToken && videos.length < maxVideos);

  return {
    channelId,
    channelTitle: channel.snippet.title,
    channelThumbnail:
      channel.snippet.thumbnails?.high?.url || channel.snippet.thumbnails?.default?.url || null,
    channelDescription: channel.snippet.description || "",
    uploadsPlaylistId,
    videos: videos.slice(0, maxVideos),
  };
}

export interface PlaylistVideosResult {
  playlistId: string;
  playlistTitle: string;
  videos: Array<{ videoId: string; title: string }>;
}

/** Video di una playlist pubblica (fino a `maxVideos`, paginati a 50). */
export async function fetchPlaylistVideos(
  playlistUrlOrId: string,
  maxVideos = 50,
): Promise<PlaylistVideosResult | null> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) return null;
  const playlistId = extractYouTubePlaylistId(playlistUrlOrId) || playlistUrlOrId;
  if (!playlistId) return null;

  const videos: PlaylistVideosResult["videos"] = [];
  let playlistTitle = "";
  let nextPageToken = "";
  do {
    const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${playlistId}&maxResults=50&pageToken=${nextPageToken}&key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data?.items) break;
    playlistTitle = playlistTitle || data.items[0]?.snippet?.title || "";
    for (const item of data.items) {
      const vid = item?.snippet?.resourceId?.videoId;
      if (vid) videos.push({ videoId: vid, title: item.snippet.title });
      if (videos.length >= maxVideos) break;
    }
    nextPageToken = data.nextPageToken || "";
  } while (nextPageToken && videos.length < maxVideos);

  if (videos.length === 0) return null;
  return { playlistId, playlistTitle, videos: videos.slice(0, maxVideos) };
}

/**
 * Trascrizione di un video: InnerTube, poi Supadata (o il pacchetto) come ripiego.
 * Tutta la catena condivide un timeout, così una richiesta a YouTube bloccata
 * non supera il tempo massimo della funzione serverless (25s di default).
 */
export async function fetchTranscriptForVideo(
  videoId: string,
  timeoutMs = 25_000,
): Promise<TranscriptResult | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const supadataKey = process.env.SUPADATA_API_KEY?.trim();
    // Con Supadata, YouTube ha solo un terzo del tempo: se si blocca resta il servizio.
    const youtubeSignal = supadataKey
      ? AbortSignal.any([controller.signal, AbortSignal.timeout(Math.round(timeoutMs / 3))])
      : controller.signal;
    const result =
      (await getTranscriptViaInnerTube(videoId, youtubeSignal)) ||
      (supadataKey
        ? await getTranscriptViaSupadata(videoId, supadataKey, controller.signal)
        : await getTranscriptViaPackage(videoId, controller.signal));
    // Solo "[Musica]": per l'AI equivale a non avere la trascrizione.
    return hasSpeech(result?.transcript) ? result : null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Cache in memoria di trascrizione + dettagli per video, con TTL.
 *
 * Senza, ogni messaggio di una chat riscattrica da YouTube la trascrizione
 * del video attivo: su un video da 40 minuti sono secondi di attesa *prima*
 * ancora di iniziare a generare la risposta. Il contenuto di un video non
 * cambia, quindi pochi minuti di cache tolgono quel costo da ogni turno.
 */
const VIDEO_CONTEXT_TTL_MS = 10 * 60 * 1000;
const VIDEO_CONTEXT_MAX = 20;
const videoContextCache = new Map<string, { expires: number; value: VideoContext }>();

export type VideoContext = {
  transcript: TranscriptResult | null;
  details: VideoDetails | null;
};

/** Svuota la cache (test e cambi di contenuto forzati). */
export function clearVideoContextCache(): void {
  videoContextCache.clear();
}

/** Trascrizione + dettagli di un video, con cache breve per non rifarli a ogni turno. */
export async function getVideoContext(videoId: string): Promise<VideoContext> {
  const cached = videoContextCache.get(videoId);
  if (cached && cached.expires > Date.now()) {
    // Riordina: il più usato di recente resta in fondo alla mappa.
    videoContextCache.delete(videoId);
    videoContextCache.set(videoId, cached);
    return cached.value;
  }

  const [transcript, details] = await Promise.all([
    fetchTranscriptForVideo(videoId),
    getVideoDetails(videoId),
  ]);
  const value: VideoContext = { transcript, details };

  // Si memorizza solo un risultato con trascrizione: un fallimento può essere
  // momentaneo (YouTube lento, limite di richieste) e non deve bloccare il
  // video per tutta la durata della cache.
  if (!transcript) return value;

  videoContextCache.set(videoId, { expires: Date.now() + VIDEO_CONTEXT_TTL_MS, value });
  while (videoContextCache.size > VIDEO_CONTEXT_MAX) {
    const oldest = videoContextCache.keys().next().value;
    if (oldest === undefined) break;
    videoContextCache.delete(oldest);
  }
  return value;
}

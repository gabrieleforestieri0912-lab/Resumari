import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import { getServiceClient, TABLES } from '@/lib/supabase'

/**
 * Collegamento dell'account YouTube (Impostazioni → YouTube).
 *
 * Flusso OAuth di Google separato dal login, con il solo permesso di lettura
 * `youtube.readonly`:
 *
 * 1. `POST /api/youtube/connect` (utente autenticato) crea uno `state` firmato
 *    con l'id utente e un nonce; il nonce va anche in un cookie httpOnly.
 * 2. Google rimanda a `GET /api/youtube/callback`: state e cookie devono
 *    coincidere, così il ritorno da Google è legato a chi ha avviato il
 *    collegamento (nessuno può far collegare i propri canali a un altro).
 * 3. Si leggono i canali dell'account (`channels?mine=true`), si salvano i
 *    loro dati pubblici e il token viene **revocato subito**: Resumari non
 *    conserva alcun accesso all'account Google.
 */

export const YOUTUBE_READONLY_SCOPE = 'https://www.googleapis.com/auth/youtube.readonly'

/** Cookie con il nonce del collegamento in corso. */
export const CONNECT_NONCE_COOKIE = 'yt_connect_nonce'
/** Validità di uno state di collegamento. */
export const CONNECT_STATE_TTL_SECONDS = 10 * 60

const STATE_TYPE = 'yt_connect'

export type YouTubeChannel = {
  channelId: string
  title: string
  customUrl: string | null
  thumbnailUrl: string | null
  subscriberCount: number | null
  videoCount: number | null
}

/** Percorso di ritorno da Google, da registrare nella Google Cloud Console. */
export function youtubeCallbackUrl(origin: string): string {
  return `${origin.replace(/\/$/, '')}/api/youtube/callback`
}

export function isYouTubeConnectConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.JWT_SECRET)
}

/** State firmato + nonce da mettere nel cookie. */
export function createConnectState(userId: string): { state: string; nonce: string } {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('JWT_SECRET non configurata')
  const nonce = crypto.randomBytes(16).toString('hex')
  const state = jwt.sign({ typ: STATE_TYPE, sub: userId, nonce }, secret, {
    expiresIn: CONNECT_STATE_TTL_SECONDS,
  })
  return { state, nonce }
}

/**
 * Id dell'utente che ha avviato il collegamento, oppure `null` se lo state è
 * scaduto, falsificato, di un altro tipo o non corrisponde al cookie.
 */
export function verifyConnectState(state: string | null, cookieNonce: string | null): string | null {
  const secret = process.env.JWT_SECRET
  if (!secret || !state || !cookieNonce) return null
  try {
    const payload = jwt.verify(state, secret) as { typ?: string; sub?: string; nonce?: string }
    if (payload.typ !== STATE_TYPE || !payload.sub || !payload.nonce) return null
    const a = Buffer.from(payload.nonce)
    const b = Buffer.from(cookieNonce)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
    return payload.sub
  } catch {
    return null
  }
}

/** URL della schermata di consenso Google. */
export function buildGoogleAuthUrl(state: string, redirectUri: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID || '',
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: YOUTUBE_READONLY_SCOPE,
    // Il token serve una volta sola: niente refresh token.
    access_type: 'online',
    // Permette di scegliere l'account o l'account del brand che gestisce il canale.
    prompt: 'select_account',
    include_granted_scopes: 'false',
    state,
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`
}

export async function exchangeCodeForToken(code: string, redirectUri: string): Promise<string | null> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })
  if (!res.ok) return null
  const data = await res.json().catch(() => null)
  return typeof data?.access_token === 'string' ? data.access_token : null
}

type ApiChannel = {
  id?: string
  snippet?: { title?: string; customUrl?: string; thumbnails?: Record<string, { url?: string }> }
  statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean; videoCount?: string }
}

function toNumber(value: string | undefined): number | null {
  const n = Number(value)
  return value !== undefined && Number.isFinite(n) ? n : null
}

/** Risposta di `channels.list` → canali nel formato di Resumari. */
export function mapChannels(items: ApiChannel[] | undefined): YouTubeChannel[] {
  return (items || [])
    .filter((c) => c.id && c.snippet?.title)
    .map((c) => ({
      channelId: c.id!,
      title: c.snippet!.title!,
      customUrl: c.snippet?.customUrl || null,
      thumbnailUrl:
        c.snippet?.thumbnails?.medium?.url || c.snippet?.thumbnails?.default?.url || null,
      subscriberCount: c.statistics?.hiddenSubscriberCount ? null : toNumber(c.statistics?.subscriberCount),
      videoCount: toNumber(c.statistics?.videoCount),
    }))
}

export async function fetchMyChannels(accessToken: string): Promise<YouTubeChannel[] | null> {
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true&maxResults=50',
    { headers: { Authorization: `Bearer ${accessToken}` } },
  )
  if (!res.ok) return null
  const data = await res.json().catch(() => null)
  return mapChannels(data?.items)
}

/** Revoca il token: dopo la lettura dei canali Resumari non ne ha più bisogno. */
export async function revokeGoogleToken(token: string): Promise<void> {
  try {
    await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }),
    })
  } catch {
    // Il token scade comunque entro un'ora.
  }
}

type ChannelRow = {
  channel_id: string
  title: string
  custom_url: string | null
  thumbnail_url: string | null
  subscriber_count: number | null
  video_count: number | null
  connected_at?: string
}

function fromRow(row: ChannelRow): YouTubeChannel & { connectedAt?: string } {
  return {
    channelId: row.channel_id,
    title: row.title,
    customUrl: row.custom_url,
    thumbnailUrl: row.thumbnail_url,
    subscriberCount: row.subscriber_count,
    videoCount: row.video_count,
    connectedAt: row.connected_at,
  }
}

/** Salva (o aggiorna) i canali collegati: un account brand alla volta si aggiunge agli altri. */
export async function saveUserChannels(userId: string, channels: YouTubeChannel[]): Promise<boolean> {
  if (channels.length === 0) return true
  const now = new Date().toISOString()
  const { error } = await getServiceClient()
    .from(TABLES.YOUTUBE_CHANNELS)
    .upsert(
      channels.map((c) => ({
        user_id: userId,
        channel_id: c.channelId,
        title: c.title,
        custom_url: c.customUrl,
        thumbnail_url: c.thumbnailUrl,
        subscriber_count: c.subscriberCount,
        video_count: c.videoCount,
        connected_at: now,
      })),
      { onConflict: 'user_id,channel_id' },
    )
  if (error) console.error('Salvataggio canali YouTube fallito:', error)
  return !error
}

export async function getUserChannels(userId: string): Promise<(YouTubeChannel & { connectedAt?: string })[]> {
  const { data, error } = await getServiceClient()
    .from(TABLES.YOUTUBE_CHANNELS)
    .select('channel_id, title, custom_url, thumbnail_url, subscriber_count, video_count, connected_at')
    .eq('user_id', userId)
    .order('connected_at', { ascending: true })
  if (error || !Array.isArray(data)) return []
  return (data as ChannelRow[]).map(fromRow)
}

/** Scollega un canale, o tutti se `channelId` manca. */
export async function deleteUserChannels(userId: string, channelId?: string | null): Promise<boolean> {
  let query = getServiceClient().from(TABLES.YOUTUBE_CHANNELS).delete().eq('user_id', userId)
  if (channelId) query = query.eq('channel_id', channelId)
  const { error } = await query
  return !error
}

/**
 * Riga per il prompt della chat: chi scrive "il mio canale" si riferisce a
 * questi canali. Vuota se l'utente non ne ha collegati.
 */
export function channelsPromptLine(channels: YouTubeChannel[]): string {
  if (channels.length === 0) return ''
  const list = channels
    .slice(0, 10)
    .map((c) => {
      const handle = c.customUrl ? ` (${c.customUrl}, https://www.youtube.com/channel/${c.channelId})` : ` (https://www.youtube.com/channel/${c.channelId})`
      return `${c.title.replace(/[\r\n]+/g, ' ').slice(0, 100)}${handle}`
    })
    .join('; ')
  return `\nL'utente ha collegato il proprio account YouTube e gestisce questi canali: ${list}. Quando parla del "mio canale" o dei "miei video" si riferisce a questi.`
}

import { NextResponse } from 'next/server'
import { issuerFromRequest } from '@/lib/mcp-oauth'
import {
  exchangeCodeForToken,
  fetchMyChannels,
  revokeGoogleToken,
  saveUserChannels,
  verifyConnectState,
  youtubeCallbackUrl,
  CONNECT_NONCE_COOKIE,
} from '@/lib/youtube-account'

function cookieValue(request: Request, name: string): string | null {
  const header = request.headers.get('cookie') || ''
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return null
}

/**
 * Ritorno da Google dopo il consenso: legge i canali, li salva e revoca il
 * token. Rimanda sempre alle Impostazioni con l'esito in `?youtube=`.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const origin = issuerFromRequest(request)

  const finish = (result: string) => {
    const response = NextResponse.redirect(`${origin}/settings?youtube=${result}#youtube`)
    response.cookies.set(CONNECT_NONCE_COOKIE, '', { path: '/api/youtube', maxAge: 0 })
    return response
  }

  if (url.searchParams.get('error')) return finish('denied')

  const userId = verifyConnectState(url.searchParams.get('state'), cookieValue(request, CONNECT_NONCE_COOKIE))
  if (!userId) return finish('expired')

  const code = url.searchParams.get('code')
  if (!code) return finish('error')

  const token = await exchangeCodeForToken(code, youtubeCallbackUrl(origin))
  if (!token) return finish('error')

  try {
    const channels = await fetchMyChannels(token)
    if (channels === null) return finish('error')
    if (channels.length === 0) return finish('no_channel')
    const saved = await saveUserChannels(userId, channels)
    return finish(saved ? 'connected' : 'error')
  } finally {
    // Resumari non conserva alcun accesso all'account Google.
    await revokeGoogleToken(token)
  }
}

import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth'
import { issuerFromRequest } from '@/lib/mcp-oauth'
import {
  buildGoogleAuthUrl,
  createConnectState,
  isYouTubeConnectConfigured,
  youtubeCallbackUrl,
  CONNECT_NONCE_COOKIE,
  CONNECT_STATE_TTL_SECONDS,
} from '@/lib/youtube-account'

/**
 * Avvia il collegamento dell'account YouTube.
 *
 * È una POST con l'header Authorization (la sessione web vive nel
 * localStorage, non in un cookie): restituisce l'URL di Google a cui il
 * client deve navigare e imposta il cookie con il nonce dello state.
 */
export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request)
  if (!user) return NextResponse.json({ message: 'Non autorizzato' }, { status: 401 })

  if (!isYouTubeConnectConfigured()) {
    return NextResponse.json(
      { message: 'Il collegamento con YouTube non è ancora attivo.' },
      { status: 503 },
    )
  }

  const { state, nonce } = createConnectState(user.id)
  const redirectUri = youtubeCallbackUrl(issuerFromRequest(request))
  const response = NextResponse.json({ url: buildGoogleAuthUrl(state, redirectUri) })
  response.cookies.set(CONNECT_NONCE_COOKIE, nonce, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    // `lax`: il cookie viaggia nel ritorno da Google, che è una navigazione GET.
    sameSite: 'lax',
    path: '/api/youtube',
    maxAge: CONNECT_STATE_TTL_SECONDS,
  })
  return response
}

import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth'
import { escapeHtml } from '@/lib/demo-html'
import { isAllowedRedirectUri, issuerFromRequest, signAuthCode } from '@/lib/mcp-oauth'
import { passwordFingerprint } from '@/lib/session-token'

/**
 * Endpoint di autorizzazione OAuth (authorization code + PKCE).
 *
 * - Gli utenti non autenticati vengono mandati a `/login` conservando
 *   `callbackUrl`, così il flusso riprende da dove si era interrotto.
 * - Il `redirect_uri` viene validato: solo loopback, origin dell'app o host
 *   elencati in `MCP_OAUTH_REDIRECT_URIS`.
 * - GET mostra la pagina di consenso; il codice viene emesso solo con il POST
 *   del pulsante "Consenti".
 * - Il codice emesso è un JWT firmato (stateless), non una Map in-memory.
 */
async function authorize(request: Request, approved: boolean) {
  const { searchParams } = new URL(request.url)
  const issuer = issuerFromRequest(request)
  const redirectUri = searchParams.get('redirect_uri') || ''
  const state = searchParams.get('state') || ''
  const clientId = searchParams.get('client_id') || undefined
  const codeChallenge = searchParams.get('code_challenge') || ''
  const codeChallengeMethod = searchParams.get('code_challenge_method') || ''

  // Un redirect_uri non autorizzato non viene mai usato per l'errore: si
  // risponde con un errore JSON sulla risorsa corrente.
  if (!isAllowedRedirectUri(redirectUri, issuer)) {
    return NextResponse.json({ error: 'invalid_request', error_description: 'redirect_uri non autorizzato' }, { status: 400 })
  }

  // PKCE S256 è obbligatorio: i client MCP sono pubblici, senza client_secret
  // il codice deve essere legato a chi l'ha richiesto.
  if (!codeChallenge || codeChallengeMethod !== 'S256') {
    return NextResponse.json(
      { error: 'invalid_request', error_description: 'code_challenge S256 obbligatorio' },
      { status: 400 },
    )
  }

  const fail = (error: string, description: string) => {
    const url = new URL(redirectUri, issuer)
    url.searchParams.set('error', error)
    url.searchParams.set('error_description', description)
    if (state) url.searchParams.set('state', state)
    return NextResponse.redirect(url.toString(), 303)
  }

  const user = await getAuthenticatedUser(request)
  if (!user) {
    const loginUrl = new URL('/login', issuer)
    loginUrl.searchParams.set('mode', 'login')
    loginUrl.searchParams.set(
      'callbackUrl',
      `/api/mcp/oauth/authorize?${new URLSearchParams({
        redirect_uri: redirectUri,
        ...(state ? { state } : {}),
        ...(clientId ? { client_id: clientId } : {}),
        code_challenge: codeChallenge,
        code_challenge_method: codeChallengeMethod,
      }).toString()}`,
    )
    return NextResponse.redirect(loginUrl.toString(), 303)
  }

  if (user.credits <= 0) {
    return fail('access_denied', 'Crediti esauriti: ricarica il piano per usare il server MCP.')
  }

  if (!approved) return consentPage(user.email, new URL(redirectUri))

  const code = signAuthCode({
    userId: user.id,
    email: user.email,
    clientId,
    redirectUri,
    codeChallenge,
    pv: passwordFingerprint(user.password),
  })

  const callbackUrl = new URL(redirectUri, issuer)
  callbackUrl.searchParams.set('code', code)
  if (state) callbackUrl.searchParams.set('state', state)

  // 303: dopo il POST del consenso il client deve ricevere una GET.
  return NextResponse.redirect(callbackUrl.toString(), 303)
}

/** Il form invia alla stessa URL, quindi conserva i parametri della richiesta. */
function consentPage(email: string, redirect: URL) {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(redirect.hostname)
  const destination = local ? "un'app su questo computer" : redirect.host || redirect.protocol
  const html = `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Autorizza l'accesso - Resumari</title>
<style>body{font-family:system-ui,sans-serif;background:#fafafa;color:#18181b;margin:0;padding:48px 16px;line-height:1.5}
main{max-width:420px;margin:auto;background:#fff;border:1px solid #e4e4e7;border-radius:16px;padding:32px}
h1{font-size:20px;margin:0 0 12px}button{width:100%;padding:12px;border:0;border-radius:12px;background:#7c3aed;color:#fff;font:inherit;font-weight:700;cursor:pointer}</style></head>
<body><main><h1>Collegare Resumari a ${escapeHtml(destination)}?</h1>
<p>Potrà trascrivere video usando i crediti dell'account <strong>${escapeHtml(email)}</strong> per 7 giorni.</p>
<p>Se non hai avviato tu il collegamento, chiudi questa pagina.</p>
<form method="post"><button type="submit">Consenti</button></form></main></body></html>`
  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      // Niente iframe: il pulsante non deve poter essere cliccato con l'inganno.
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    },
  })
}

export async function GET(request: Request) {
  return authorize(request, false)
}

export async function POST(request: Request) {
  // Il consenso deve partire dalla nostra pagina, non da un altro sito.
  if (request.headers.get('origin') !== issuerFromRequest(request)) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 403 })
  }
  return authorize(request, true)
}

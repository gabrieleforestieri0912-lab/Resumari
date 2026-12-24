import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { isAllowedRedirectUri, issuerFromRequest } from '@/lib/mcp-oauth'

/**
 * Registrazione automatica dei client MCP (RFC 7591).
 *
 * Non salva nulla: i client sono pubblici, quindi il `client_id` non è un
 * segreto e la sicurezza sta nel controllo di `redirect_uri` e nel PKCE.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const issuer = issuerFromRequest(request)
  const requested: unknown[] = Array.isArray(body?.redirect_uris) ? body.redirect_uris : []
  // Alcuni client dichiarano più callback: si registrano solo quelli ammessi.
  const redirectUris = requested.filter(
    (uri): uri is string => typeof uri === 'string' && isAllowedRedirectUri(uri, issuer),
  )

  if (redirectUris.length === 0) {
    return NextResponse.json(
      { error: 'invalid_redirect_uri', error_description: 'Nessun redirect_uri autorizzato' },
      { status: 400 },
    )
  }

  return NextResponse.json(
    {
      client_id: crypto.randomUUID(),
      client_id_issued_at: Math.floor(Date.now() / 1000),
      ...(typeof body.client_name === 'string' ? { client_name: body.client_name.slice(0, 100) } : {}),
      redirect_uris: redirectUris,
      grant_types: ['authorization_code'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: 'mcp:read',
    },
    { status: 201, headers: { 'Cache-Control': 'no-store' } },
  )
}

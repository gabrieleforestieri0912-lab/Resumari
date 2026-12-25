import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactCompiler: true,
  // pdfjs carica worker e canvas a runtime: impacchettato non li trova.
  serverExternalPackages: ['pdf-parse', 'pdfjs-dist'],
  allowedDevOrigins: ['127.0.0.1'],
  // Pin the Turbopack workspace root explicitly.
  // This project lives inside a folder with many sibling projects
  // (C:\Users\Utente\Documents\Progetti\Web), and Turbopack's automatic
  // workspace-root detection can pick the wrong directory if a stray lockfile
  // ever appears in an ancestor folder. That misdetection causes runaway
  // module resolution (100% CPU / RAM exhaustion / frozen computer).
  // Setting turbopack.root makes the root deterministic and disables the
  // "inferred your workspace root" warning path entirely.
  turbopack: {
    root: import.meta.dirname,
  },
  // Pagine personali o di accesso: raggiungibili, ma fuori dai motori di ricerca.
  // L'intestazione funziona solo se robots.txt non le blocca.
  async headers() {
    return [
      {
        source: '/:page(chat|dashboard|videos|settings|profile|api-keys|login|signup|auth|resetpassword|welcome)/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
    ]
  },
  async rewrites() {
    return [
      {
        source: '/.well-known/oauth-authorization-server',
        destination: '/api/mcp/oauth/config',
      },
      {
        // Richiesto dalla specifica MCP: senza questo documento i client non
        // trovano l'authorization server e la connessione resta non autenticata.
        source: '/.well-known/oauth-protected-resource',
        destination: '/api/mcp/oauth/protected-resource',
      },
      {
        source: '/.well-known/oauth-protected-resource/api/mcp',
        destination: '/api/mcp/oauth/protected-resource',
      },
    ]
  },
  // Routes solo in inglese: redirect alias italiani -> inglesi
  async redirects() {
    return [
      { source: '/impostazioni', destination: '/settings', permanent: true },
      { source: '/impostazioni/:path*', destination: '/settings/:path*', permanent: true },
      { source: '/profilo', destination: '/settings', permanent: true },
      { source: '/profilo/:path*', destination: '/settings/:path*', permanent: true },
      { source: '/trascrizioni', destination: '/videos', permanent: true },
      { source: '/trascrizioni/:path*', destination: '/videos/:path*', permanent: true },
      { source: '/cruscotto', destination: '/dashboard', permanent: true },
      { source: '/bacheca', destination: '/dashboard', permanent: true },
      { source: '/contatti', destination: '/support', permanent: true },
      { source: '/contatto', destination: '/support', permanent: true },
      // La pagina /contact è stata rimossa: la pagina di feedback /support
      // è l'unico canale di contatto (redirect per i link già indicizzati).
      { source: '/contact', destination: '/support', permanent: true },
      { source: '/accedi', destination: '/login', permanent: true },
      { source: '/registrati', destination: '/signup', permanent: true },
      { source: '/registrazione', destination: '/signup', permanent: true },
      { source: '/prezzi', destination: '/#pricing', permanent: true },
      { source: '/prezzo', destination: '/#pricing', permanent: true },
      { source: '/strumenti', destination: '/tools', permanent: true },
      { source: '/strumenti/:path*', destination: '/tools/:path*', permanent: true },
      { source: '/supporto', destination: '/support', permanent: true },
      { source: '/termini', destination: '/terms', permanent: true },
      { source: '/privacy-policy', destination: '/privacy', permanent: true },
      { source: '/chiavi-api', destination: '/api-keys', permanent: true },
    ]
  },
}

export default nextConfig

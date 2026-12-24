/**
 * Destinazione dopo il login, solo se interna al sito. Si confronta l'origin
 * risolto e non il testo: `//sito` e `/\\sito` per il browser sono esterni.
 */
export function safeCallbackUrl(raw: string | null | undefined): string | undefined {
  if (!raw?.startsWith('/')) return undefined;
  try {
    const base = 'http://interno.invalid';
    const url = new URL(raw, base);
    return url.origin === base ? url.pathname + url.search + url.hash : undefined;
  } catch {
    return undefined;
  }
}

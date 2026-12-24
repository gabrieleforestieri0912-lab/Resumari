import { defaultUrlTransform } from 'react-markdown';

/**
 * ReactMarkdown svuota gli href con schemi sconosciuti: `timestamp:` è il
 * nostro e diventa un bottone. Per tutto il resto vale il filtro standard.
 */
export function chatUrlTransform(url: string): string {
  return /^timestamp:\d+$/.test(url) ? url : defaultUrlTransform(url);
}

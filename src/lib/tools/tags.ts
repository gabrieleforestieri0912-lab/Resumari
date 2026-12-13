import { meaningfulWords } from './text'

/**
 * Tag YouTube (strumento gratuito Tag Generator).
 *
 * I tag utili descrivono l'argomento: la frase intera, le parole chiave e le
 * loro combinazioni vicine, più alcuni termini della nicchia. Non articoli o
 * preposizioni da soli ("il", "come") e non combinazioni senza senso
 * ("il stile di vita"), che prima occupavano tutto il limite.
 */

/** Limite di YouTube: 500 caratteri, virgole comprese. */
export const TAG_CHAR_LIMIT = 500

export const NICHE_TAGS: Record<string, string[]> = {
  tech: ['tecnologia', 'recensione', 'unboxing', 'smartphone', 'laptop', 'gadget', 'intelligenza artificiale', 'software'],
  gaming: ['gaming', 'gameplay', 'gameplay italiano', 'walkthrough', 'videogiochi', 'multiplayer', 'esports'],
  music: ['musica', 'canzone', 'video musicale', 'cover', 'live', 'album', 'remix'],
  education: ['tutorial', 'come fare', 'spiegazione', 'lezione', 'guida', 'imparare', 'studio'],
  lifestyle: ['stile di vita', 'vlog', 'consigli', 'routine', 'fai da te', 'ricetta', 'casa'],
  entertainment: ['intrattenimento', 'divertente', 'reazione', 'sfida', 'commedia', 'compilation'],
}

/**
 * Lunghezza dei tag come la conta YouTube: virgole di separazione comprese, e
 * i tag con uno spazio valgono 2 caratteri in più (YouTube li racchiude tra
 * virgolette).
 */
export function tagsLength(tags: string[]): number {
  return tags.reduce((sum, t, i) => sum + t.length + (t.includes(' ') ? 2 : 0) + (i > 0 ? 1 : 0), 0)
}

export function generateTags(topic: string, niche: string): string[] {
  const phrase = topic.toLowerCase().replace(/\s+/g, ' ').trim()
  if (!phrase) return []
  const words = [...new Set(meaningfulWords(phrase))]

  const candidates: string[] = [phrase]
  if (words.length > 1) candidates.push(words.join(' '))
  // Coppie di parole chiave vicine: "pane casa", "recensione iphone".
  for (let i = 0; i < words.length - 1; i++) candidates.push(`${words[i]} ${words[i + 1]}`)
  candidates.push(...words)
  // La parola chiave principale con i termini della nicchia: "pane ricetta".
  const niches = NICHE_TAGS[niche] || NICHE_TAGS.entertainment
  if (words[0]) for (const n of niches.slice(0, 3)) candidates.push(`${words[0]} ${n}`)
  candidates.push(...niches)

  const picked: string[] = []
  for (const tag of candidates) {
    const t = tag.trim()
    if (!t || picked.includes(t)) continue
    if (tagsLength([...picked, t]) > TAG_CHAR_LIMIT) continue
    picked.push(t)
  }
  return picked
}

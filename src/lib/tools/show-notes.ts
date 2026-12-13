import { STOPWORDS, meaningfulWords } from './text'

/**
 * Note per podcast e video (strumento gratuito Show Notes Generator).
 *
 * Non c'è AI: le note si costruiscono dalla trascrizione. Le regole che
 * contano sono non perdere i timestamp, non trattare saluti e
 * ringraziamenti come contenuti e non ripetere la stessa riga in ogni
 * sezione.
 */

export type ShowNotesTemplate = 'minimal' | 'detailed' | 'seo'

type Line = { ts: string | null; text: string }

const TIMESTAMP = /^\s*[[(]?(\d{1,2}:\d{2}(?::\d{2})?)[\])]?\s*(?:[-–—:|]\s*)?(.*)$/
/** Aperture e chiusure: non sono contenuti dell'episodio. */
const SMALL_TALK = /^(ciao|salve|benvenut|bentornat|buongiorno|buonasera|grazie|alla prossima|ci vediamo|iscriviti|lascia un|hello|hi |welcome|thanks|thank you|see you|subscribe)/i

function parseLines(transcript: string): Line[] {
  return transcript
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((raw) => {
      const m = raw.match(TIMESTAMP)
      const ts = m ? m[1] : null
      const text = (m ? m[2] : raw).replace(/\s+/g, ' ').trim()
      return { ts, text }
    })
    .filter((l) => l.text.length > 2)
}

/** Righe con contenuto: niente saluti né ringraziamenti. */
function contentLines(lines: Line[]): Line[] {
  const content = lines.filter((l) => !SMALL_TALK.test(l.text))
  return content.length > 0 ? content : lines
}

/** Prima frase di una riga che si apre con un saluto: "Benvenuti a X, oggi parliamo di Y" → "Y". */
function episodeTopic(lines: Line[]): string {
  const first = lines[0]?.text || ''
  const m = first.match(/(?:oggi|in questo (?:video|episodio)|today)\s+(?:parliamo|vediamo|scopriamo|we(?:'re| are)? (?:talking|going to talk))\s+(?:di|about)?\s*(.+)/i)
  const topic = (m ? m[1] : first).replace(/[.!?…]+$/, '')
  return topic.charAt(0).toUpperCase() + topic.slice(1)
}

export function topKeywords(transcript: string, limit: number): string[] {
  const freq = new Map<string, number>()
  for (const word of meaningfulWords(transcript)) {
    if (STOPWORDS.has(word)) continue
    freq.set(word, (freq.get(word) || 0) + 1)
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, limit)
    .map(([w]) => w)
}

/** La frase più significativa: la più lunga tra quelle con contenuto, entro una lunghezza leggibile. */
function highlightQuote(lines: Line[]): string | null {
  const candidates = contentLines(lines)
    .map((l) => l.text)
    .filter((t) => t.length >= 30 && t.length <= 200)
  if (candidates.length === 0) return null
  return candidates.reduce((best, t) => (meaningfulWords(t).length > meaningfulWords(best).length ? t : best))
}

function timestampsSection(lines: Line[]): string | null {
  const timed = lines.filter((l) => l.ts)
  if (timed.length === 0) return null
  return timed.map((l) => `- ${l.ts} ${l.text.length > 90 ? `${l.text.slice(0, 87).trimEnd()}…` : l.text}`).join('\n')
}

export function generateShowNotes(transcript: string, template: ShowNotesTemplate): string {
  const lines = parseLines(transcript)
  if (lines.length === 0) return ''
  const topic = episodeTopic(lines)
  // La prima riga diventa l'argomento: non si ripete tra i punti.
  const content = lines.length > 1 ? contentLines(lines.slice(1)) : lines
  const bullets = (n: number) => content.slice(0, n).map((l) => `- ${l.text}`).join('\n')
  const timestamps = timestampsSection(lines)
  const quote = highlightQuote(lines)

  if (template === 'minimal') {
    return [
      `## Di cosa parliamo\n\n${topic}`,
      `## Argomenti principali\n\n${bullets(5)}`,
      quote ? `## Citazione\n\n> "${quote}"` : '',
    ]
      .filter(Boolean)
      .join('\n\n') + '\n'
  }

  if (template === 'detailed') {
    return [
      `## Panoramica\n\n${topic}`,
      timestamps ? `## Capitoli\n\n${timestamps}` : '',
      `## Punti chiave\n\n${content.slice(0, 8).map((l, i) => `${i + 1}. ${l.text}`).join('\n')}`,
      quote ? `## Citazione\n\n> "${quote}"` : '',
    ]
      .filter(Boolean)
      .join('\n\n') + '\n'
  }

  const keywords = topKeywords(lines.map((l) => l.text).join(' '), 8)
  return [
    `# ${topic.slice(0, 90)}`,
    `## Cosa imparerai\n\n${bullets(6)}`,
    timestamps ? `## Timestamp\n\n${timestamps}` : '',
    keywords.length ? `## Parole chiave\n\n${keywords.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n') + '\n'
}

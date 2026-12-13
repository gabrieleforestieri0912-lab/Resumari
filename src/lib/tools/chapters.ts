/**
 * Capitoli YouTube (strumento gratuito Timestamp & Chapter Generator).
 *
 * YouTube mostra i capitoli solo se: il primo parte da 0:00, ce ne sono
 * almeno 3, sono in ordine crescente e ognuno dura almeno 10 secondi.
 */

export type Chapter = { timestamp: string; title: string }

/** Durata minima di un capitolo richiesta da YouTube. */
export const MIN_CHAPTER_SECONDS = 10
export const MIN_CHAPTERS = 3

/** `1:23` o `1:02:03` → secondi; `null` se non è un tempo valido. */
export function chapterSeconds(timestamp: string): number | null {
  const m = timestamp.trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/)
  if (!m) return null
  if (Number(m[3]) > 59 || (m[1] !== undefined && Number(m[2]) > 59)) return null
  return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3])
}

export function formatChapterTime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Capitoli da un testo: solo righe che **iniziano** con un tempo, così un
 * orario dentro una frase ("alle 10:30") non diventa un capitolo.
 */
export function parseChapters(text: string): Chapter[] {
  const chapters: Chapter[] = []
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const m = line.match(/^\s*[[(]?(\d{1,2}:\d{2}(?::\d{2})?)[\])]?\s*(?:[-–—:|]\s*)?(.+)$/)
    if (m && chapterSeconds(m[1]) !== null) chapters.push({ timestamp: m[1], title: m[2].trim() })
  }
  return chapters
}

/** Problemi che impediscono a YouTube di mostrare i capitoli. */
export function validateChapters(chapters: Chapter[]): string[] {
  const errors: string[] = []
  if (chapters.length < MIN_CHAPTERS) {
    errors.push(`YouTube richiede almeno ${MIN_CHAPTERS} capitoli per mostrarli`)
  }
  const timed = chapters.map((c, i) => ({ ...c, seconds: chapterSeconds(c.timestamp), index: i }))

  for (const c of timed) {
    if (c.seconds === null) errors.push(`"${c.timestamp}" non è un tempo valido (usa 1:23 o 1:02:03)`)
    if (!c.title.trim()) errors.push(`Il capitolo a ${c.timestamp} non ha un titolo`)
  }

  const valid = timed.filter((c) => c.seconds !== null) as (Chapter & { seconds: number; index: number })[]
  if (valid.length > 0 && valid[0].seconds !== 0) {
    errors.push('Il primo capitolo deve partire da 0:00')
  }
  for (let i = 1; i < valid.length; i++) {
    const prev = valid[i - 1]
    const cur = valid[i]
    if (cur.seconds === prev.seconds) {
      errors.push(`"${cur.title || cur.timestamp}" ha lo stesso tempo del capitolo precedente`)
    } else if (cur.seconds < prev.seconds) {
      errors.push(`"${cur.title || cur.timestamp}" viene prima del capitolo precedente: ordinali per tempo`)
    } else if (cur.seconds - prev.seconds < MIN_CHAPTER_SECONDS) {
      errors.push(
        `"${prev.title || prev.timestamp}" dura ${cur.seconds - prev.seconds} secondi: ogni capitolo deve durare almeno ${MIN_CHAPTER_SECONDS} secondi`,
      )
    }
  }
  return errors
}

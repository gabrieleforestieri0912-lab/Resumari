/**
 * Pulizia di una trascrizione (strumento gratuito Transcript Cleaner).
 *
 * Regola: togliere solo ciò che è sicuramente rumore. Una pulizia che cambia
 * il significato ("I like this plan" → "I this plan") o rompe numeri e
 * indirizzi ("3.5%" → "3. 5%") è peggio di nessuna pulizia.
 */

export type CleanOptions = {
  removeTimestamps: boolean
  removeFillers: boolean
  removeSpeakers: boolean
  fixFormatting: boolean
}

export const DEFAULT_CLEAN_OPTIONS: CleanOptions = {
  removeTimestamps: true,
  removeFillers: true,
  removeSpeakers: false,
  fixFormatting: true,
}

const TIME = String.raw`\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?`

/** Riga dei tempi di un SRT/VTT: `00:00:01,000 --> 00:00:04,000 align:start`. */
const TIMING_LINE = new RegExp(String.raw`^\s*${TIME}\s*-->\s*${TIME}.*$`)
/** Timestamp tra parentesi ovunque nella riga: `[00:01]`, `(1:02:03)`. */
const BRACKETED_TIME = new RegExp(String.raw`[\[(]\s*${TIME}\s*[\])]\s*`, 'g')
/** Timestamp a inizio riga, con eventuale separatore: `0:45 - `, `12:30 `. */
const LEADING_TIME = new RegExp(String.raw`^(\s*)${TIME}\s*(?:[-–—:|]\s*)?`)

/** Suoni di esitazione: non hanno mai significato, si tolgono ovunque. */
const HESITATIONS = ['um', 'umm', 'uh', 'uhm', 'erm', 'er', 'ehm', 'eh', 'mmh', 'mh', 'hmm', 'mm', 'ah']

/**
 * Intercalari tolti solo quando sono isolati tra virgole o aprono la frase
 * seguiti da una virgola ("Allora, oggi…", "…molto, cioè, è…"). Dentro una
 * frase sono parole normali ("la scelta giusta", "I like this").
 */
const DISCOURSE_MARKERS = [
  'allora', 'cioè', 'tipo', 'praticamente', 'fondamentalmente', 'diciamo', 'insomma', 'beh', 'dunque', 'ecco',
  'you know', 'i mean', 'like', 'basically', 'actually', 'literally', 'well', 'so', 'anyway', 'right',
]

const LETTER = String.raw`\p{L}`

function escapeRe(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function removeTimestamps(text: string): string {
  const lines = text.split('\n')
  const out: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (TIMING_LINE.test(line)) continue
    // Numero di didascalia SRT subito prima della riga dei tempi.
    if (/^\s*\d+\s*$/.test(line) && TIMING_LINE.test(lines[i + 1] || '')) continue
    out.push(line.replace(BRACKETED_TIME, '').replace(LEADING_TIME, '$1'))
  }
  return out.join('\n')
}

/** Etichetta di chi parla: 1-3 parole con iniziale maiuscola (anche accentate) o "Speaker 2". */
const SPEAKER_LABEL = /^\s*(?:\[[^\]\n]{1,40}\]\s*:?\s+|\p{Lu}[\p{L}'.-]*(?:\s(?:\p{Lu}[\p{L}'.-]*|\d{1,2})){0,2}\s*:\s+)/u

function removeSpeakers(text: string): string {
  const lines = text.split('\n')
  const labelled = lines.filter((l) => SPEAKER_LABEL.test(l)).length
  // Una sola riga "Nota: …" non è un dialogo: si tocca solo con almeno due
  // battute etichettate.
  if (labelled < 2) return text
  return lines.map((l) => l.replace(SPEAKER_LABEL, '')).join('\n')
}

function capitalizeFirst(text: string): string {
  return text.replace(/^(\s*["'«(]?)(\p{Ll})/u, (_, lead: string, ch: string) => lead + ch.toUpperCase())
}

function removeFillers(text: string): string {
  let result = text

  const hesitation = new RegExp(
    `(?<!${LETTER})(?:${HESITATIONS.join('|')})(?!${LETTER})[,.…]*\\s*`,
    'giu',
  )
  result = result.replace(hesitation, '')

  const markers = DISCOURSE_MARKERS.map(escapeRe).join('|')
  // ", cioè," dentro la frase → ","
  result = result.replace(new RegExp(`,\\s*(?:${markers})\\s*,`, 'giu'), ',')
  // "Allora, oggi…" a inizio riga o di frase → "Oggi…"
  result = result
    .split('\n')
    .map((line) =>
      line.replace(
        // Inizio riga, inizio frase o subito dopo il nome di chi parla ("Marco: ").
        new RegExp(`(^|[.!?]\\s+|^[^\\n:]{1,40}:\\s+)(?:${markers})\\s*,\\s*(\\p{L})`, 'giu'),
        (_, before: string, next: string) => before + next.toUpperCase(),
      ),
    )
    .join('\n')

  return result
    .split('\n')
    .map((l) => capitalizeFirst(l))
    .join('\n')
}

function fixFormatting(text: string): string {
  return text
    .split('\n')
    .map((l) =>
      l
        .replace(/[ \t]+/g, ' ')
        // Spazio prima della punteggiatura: "parola ," → "parola,"
        .replace(/ +([,;:!?.…])/g, '$1')
        // Virgole doppie lasciate dalla rimozione degli intercalari.
        .replace(/,(\s*,)+/g, ',')
        .replace(/^[\s,;]+/, '')
        .trim(),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function cleanTranscript(text: string, options: CleanOptions = DEFAULT_CLEAN_OPTIONS): string {
  let result = (text || '').replace(/\r\n?/g, '\n')
  if (options.removeTimestamps) result = removeTimestamps(result)
  if (options.removeSpeakers) result = removeSpeakers(result)
  if (options.removeFillers) result = removeFillers(result)
  if (options.fixFormatting) result = fixFormatting(result)
  return result
}

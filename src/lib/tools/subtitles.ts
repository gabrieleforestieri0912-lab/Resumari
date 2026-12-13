/**
 * Sottotitoli SRT e WebVTT: lettura, conversione e validazione.
 *
 * Un solo parser per il convertitore e il validatore (strumenti gratuiti), così
 * i due non possono dare risposte diverse sullo stesso file. Gestisce i casi
 * reali dei file scaricati da YouTube e dagli editor:
 *
 * - fine riga Windows (`\r\n`) e BOM iniziale;
 * - tempi con o senza ore (`01:02.000` è valido in WebVTT);
 * - intestazioni VTT (`Kind:`, `Language:`), blocchi NOTE/STYLE/REGION;
 * - impostazioni di posizione dopo il tempo (`align:start position:0%`);
 * - tag inline di YouTube (`<c>`, `<00:00:05.000>`, `<v Nome>`).
 */

export type SubtitleFormat = 'srt' | 'vtt' | 'txt'

export type Cue = {
  /** Posizione del blocco nel file (1, 2, 3…). */
  index: number
  /** Secondi. */
  start: number
  /** Secondi. */
  end: number
  /** Testo con i soli tag di stile comuni (`<i>`, `<b>`, `<u>`). */
  text: string
}

export type SubtitleIssue = {
  type: 'error' | 'warning'
  /** Blocco a cui si riferisce (1, 2, 3…), 0 per problemi dell'intero file. */
  block: number
  message: string
}

export type ParsedSubtitles = {
  format: 'srt' | 'vtt'
  cues: Cue[]
  /** Blocchi che non è stato possibile leggere. */
  invalid: { block: number; reason: string }[]
}

/** Durata minima consigliata per una didascalia, in secondi. */
export const MIN_CUE_SECONDS = 1
/** Durata oltre la quale conviene dividere la didascalia, in secondi. */
export const MAX_CUE_SECONDS = 7
/** Caratteri al secondo oltre i quali la lettura diventa faticosa. */
export const MAX_CHARS_PER_SECOND = 20

const TIME_RE = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/

/** `00:01:02,500`, `01:02.500` o `1:02:03` → secondi; `null` se non è un tempo valido. */
export function parseTimecode(value: string): number | null {
  const m = value.trim().match(TIME_RE)
  if (!m) return null
  const [, h, min, s, ms] = m
  if (Number(min) > 59 || Number(s) > 59) return null
  const millis = ms ? Number(ms.padEnd(3, '0')) : 0
  return Number(h || 0) * 3600 + Number(min) * 60 + Number(s) + millis / 1000
}

function pad(n: number, size = 2): string {
  return String(n).padStart(size, '0')
}

function splitTime(seconds: number) {
  const totalMs = Math.max(0, Math.round(seconds * 1000))
  return {
    h: Math.floor(totalMs / 3_600_000),
    m: Math.floor((totalMs % 3_600_000) / 60_000),
    s: Math.floor((totalMs % 60_000) / 1000),
    ms: totalMs % 1000,
  }
}

export function formatSrtTime(seconds: number): string {
  const { h, m, s, ms } = splitTime(seconds)
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`
}

export function formatVttTime(seconds: number): string {
  const { h, m, s, ms } = splitTime(seconds)
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms, 3)}`
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

/** Tiene solo i tag di stile comuni a SRT e VTT; toglie quelli specifici di YouTube/VTT. */
function cleanCueText(raw: string): string {
  return decodeEntities(
    raw
      .replace(/<\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3}>/g, '')
      .replace(/<(?!\/?(?:i|b|u)>)[^>]*>/gi, ''),
  )
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

function stripAllTags(text: string): string {
  return text.replace(/<[^>]*>/g, '')
}

function normalize(input: string): string {
  return input
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .trim()
}

/** Legge un file SRT o WebVTT. Il formato si riconosce dall'intestazione `WEBVTT`. */
export function parseSubtitles(input: string): ParsedSubtitles {
  const text = normalize(input)
  const format: 'srt' | 'vtt' = /^WEBVTT\b/.test(text) ? 'vtt' : 'srt'
  let blocks = text ? text.split(/\n{2,}/) : []

  if (format === 'vtt') {
    // Il primo blocco è l'intestazione (WEBVTT, Kind:, Language:…).
    blocks = blocks.slice(1).filter((b) => !/^(NOTE|STYLE|REGION)\b/.test(b))
  }

  const cues: Cue[] = []
  const invalid: ParsedSubtitles['invalid'] = []

  blocks.forEach((block, i) => {
    const number = i + 1
    const lines = block.split('\n')
    const timingAt = lines.findIndex((l) => l.includes('-->'))
    if (timingAt === -1) {
      invalid.push({ block: number, reason: 'manca la riga dei tempi (inizio --> fine)' })
      return
    }
    const [left, right = ''] = lines[timingAt].split('-->')
    // Dopo il tempo di fine possono esserci impostazioni di posizione VTT.
    const start = parseTimecode(left)
    const end = parseTimecode(right.trim().split(/\s+/)[0] || '')
    if (start === null || end === null) {
      invalid.push({ block: number, reason: 'tempi non validi' })
      return
    }
    cues.push({
      index: number,
      start,
      end,
      text: cleanCueText(lines.slice(timingAt + 1).join('\n')),
    })
  })

  return { format, cues, invalid }
}

export function toSrt(cues: Cue[]): string {
  return cues
    .map((c, i) => `${i + 1}\n${formatSrtTime(c.start)} --> ${formatSrtTime(c.end)}\n${c.text}`)
    .join('\n\n')
}

export function toVtt(cues: Cue[]): string {
  const body = cues
    // In WebVTT la & va scritta come entità.
    .map((c) => `${formatVttTime(c.start)} --> ${formatVttTime(c.end)}\n${c.text.replace(/&/g, '&amp;')}`)
    .join('\n\n')
  return `WEBVTT\n\n${body}`
}

/**
 * Solo il testo, una frase per riga. I sottotitoli automatici di YouTube
 * ripetono la riga precedente a ogni didascalia ("roll-up"): le ripetizioni
 * consecutive vengono tolte.
 */
export function toPlainText(cues: Cue[]): string {
  const lines: string[] = []
  for (const cue of cues) {
    for (const line of stripAllTags(cue.text).split('\n')) {
      const trimmed = line.trim()
      if (trimmed && trimmed !== lines[lines.length - 1]) lines.push(trimmed)
    }
  }
  return lines.join('\n')
}

export type ConversionResult = { output: string; cues: number; skipped: number }

/** Converte tra SRT, VTT e testo. Il testo normale non ha tempi: non si converte in SRT/VTT. */
export function convertSubtitles(input: string, to: SubtitleFormat): ConversionResult {
  const parsed = parseSubtitles(input)
  const output = to === 'srt' ? toSrt(parsed.cues) : to === 'vtt' ? toVtt(parsed.cues) : toPlainText(parsed.cues)
  return { output, cues: parsed.cues.length, skipped: parsed.invalid.length }
}

/** Controlli di qualità: tempi, sovrapposizioni, didascalie vuote, durata e velocità di lettura. */
export function validateSubtitles(input: string): { blocks: number; issues: SubtitleIssue[] } {
  const parsed = parseSubtitles(input)
  const issues: SubtitleIssue[] = []
  const blocks = parsed.cues.length + parsed.invalid.length

  if (blocks === 0) {
    return { blocks, issues: [{ type: 'error', block: 0, message: 'Nessun blocco di sottotitoli trovato' }] }
  }

  for (const bad of parsed.invalid) {
    issues.push({ type: 'error', block: bad.block, message: `Blocco ${bad.block}: ${bad.reason}` })
  }

  parsed.cues.forEach((cue, i) => {
    const duration = cue.end - cue.start
    if (duration <= 0) {
      issues.push({ type: 'error', block: cue.index, message: `Blocco ${cue.index}: la fine non viene dopo l’inizio` })
    }
    const prev = parsed.cues[i - 1]
    if (prev && cue.start < prev.end) {
      issues.push({
        type: 'error',
        block: cue.index,
        message: `Blocco ${cue.index}: si sovrappone al blocco ${prev.index} (inizia ${formatSrtTime(cue.start)}, l’altro finisce ${formatSrtTime(prev.end)})`,
      })
    }
    const plain = stripAllTags(cue.text).replace(/\n/g, ' ').trim()
    if (!plain) {
      issues.push({ type: 'warning', block: cue.index, message: `Blocco ${cue.index}: didascalia vuota` })
      return
    }
    if (duration > 0 && duration < MIN_CUE_SECONDS) {
      issues.push({ type: 'warning', block: cue.index, message: `Blocco ${cue.index}: dura solo ${duration.toFixed(1)} s` })
    }
    if (duration > MAX_CUE_SECONDS) {
      issues.push({ type: 'warning', block: cue.index, message: `Blocco ${cue.index}: dura ${duration.toFixed(1)} s, conviene dividerlo` })
    }
    const cps = duration > 0 ? plain.length / duration : 0
    if (cps > MAX_CHARS_PER_SECOND) {
      issues.push({
        type: 'warning',
        block: cue.index,
        message: `Blocco ${cue.index}: ${cps.toFixed(0)} caratteri al secondo, troppo veloce da leggere (massimo consigliato ${MAX_CHARS_PER_SECOND})`,
      })
    }
  })

  return { blocks, issues }
}

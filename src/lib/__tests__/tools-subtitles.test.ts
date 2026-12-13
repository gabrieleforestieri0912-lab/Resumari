import { describe, it, expect } from 'vitest'
import {
  convertSubtitles,
  formatSrtTime,
  parseSubtitles,
  parseTimecode,
  validateSubtitles,
} from '../tools/subtitles'

// SRT salvato su Windows: righe \r\n, numeri a fine riga.
const SRT = '1\r\n00:00:01,000 --> 00:00:04,000\r\nIl budget del 2024\r\n\r\n2\r\n00:00:04,500 --> 00:00:08,000\r\ncresce del 12\r\nrispetto al 2023\r\n'

// VTT come lo esporta YouTube: intestazioni, tempi senza ore, posizione e tag.
const VTT_YOUTUBE = [
  'WEBVTT',
  'Kind: captions',
  'Language: it',
  '',
  '00:01.000 --> 00:04.000 align:start position:0%',
  'ciao a tutti',
  '',
  '00:04.500 --> 00:08.000 align:start position:0%',
  'ciao a tutti',
  '<c>benvenuti</c> nel <00:00:05.000><c>canale</c>',
  '',
  'NOTE questa nota non è una didascalia',
  '',
].join('\n')

describe('parseTimecode', () => {
  it('accetta SRT, VTT e tempi senza ore', () => {
    expect(parseTimecode('00:01:02,500')).toBe(62.5)
    expect(parseTimecode('01:02.500')).toBe(62.5)
    expect(parseTimecode('1:02:03')).toBe(3723)
    expect(parseTimecode('00:00:01.5')).toBe(1.5)
  })

  it('rifiuta valori non validi', () => {
    expect(parseTimecode('00:61:00,000')).toBeNull()
    expect(parseTimecode('abc')).toBeNull()
  })

  it('formatta senza errori di arrotondamento', () => {
    expect(formatSrtTime(62.5)).toBe('00:01:02,500')
    expect(formatSrtTime(3723.999)).toBe('01:02:03,999')
  })
})

describe('convertSubtitles', () => {
  it('SRT → testo: conserva i numeri e una riga per frase', () => {
    // Prima: "00:00:01,000 --> 00:00:04,Il budget del …" con i numeri cancellati.
    expect(convertSubtitles(SRT, 'txt').output).toBe('Il budget del 2024\ncresce del 12\nrispetto al 2023')
  })

  it('SRT → VTT', () => {
    expect(convertSubtitles(SRT, 'vtt').output).toBe(
      'WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nIl budget del 2024\n\n00:00:04.500 --> 00:00:08.000\ncresce del 12\nrispetto al 2023',
    )
  })

  it('VTT di YouTube → SRT valido: niente intestazioni, posizioni o tag', () => {
    const { output, cues } = convertSubtitles(VTT_YOUTUBE, 'srt')
    expect(cues).toBe(2)
    expect(output).toBe(
      '1\n00:00:01,000 --> 00:00:04,000\nciao a tutti\n\n2\n00:00:04,500 --> 00:00:08,000\nciao a tutti\nbenvenuti nel canale',
    )
  })

  it('VTT di YouTube → testo: toglie le righe ripetute dei sottotitoli automatici', () => {
    expect(convertSubtitles(VTT_YOUTUBE, 'txt').output).toBe('ciao a tutti\nbenvenuti nel canale')
  })

  it('mantiene i tag di stile comuni nelle conversioni con i tempi', () => {
    const srt = '1\n00:00:01,000 --> 00:00:02,000\n<i>corsivo</i> &amp; <font color="red">rosso</font>'
    expect(convertSubtitles(srt, 'vtt').output).toContain('<i>corsivo</i> &amp; rosso')
    expect(convertSubtitles(srt, 'srt').output).toContain('<i>corsivo</i> & rosso')
    expect(convertSubtitles(srt, 'txt').output).toBe('corsivo & rosso')
  })
})

describe('validateSubtitles', () => {
  it('SRT corretto: nessun problema', () => {
    expect(validateSubtitles(SRT)).toEqual({ blocks: 2, issues: [] })
  })

  it('VTT valido con tempi senza ore: nessun errore (prima: "timecode non validi")', () => {
    const { issues } = validateSubtitles(VTT_YOUTUBE)
    expect(issues.filter((i) => i.type === 'error')).toEqual([])
  })

  it('segnala sovrapposizioni, fine prima dell’inizio e tempi illeggibili', () => {
    const srt = [
      '1\n00:00:01,000 --> 00:00:05,000\nprima',
      '2\n00:00:04,000 --> 00:00:06,000\nseconda',
      '3\n00:00:09,000 --> 00:00:08,000\nterza',
      '4\n00:00:xx --> 00:00:12,000\nquarta',
    ].join('\n\n')
    const messages = validateSubtitles(srt).issues.filter((i) => i.type === 'error').map((i) => i.message)
    expect(messages.some((m) => m.includes('Blocco 2') && m.includes('sovrappone'))).toBe(true)
    expect(messages.some((m) => m.includes('Blocco 3') && m.includes('fine'))).toBe(true)
    expect(messages.some((m) => m.includes('Blocco 4') && m.includes('tempi non validi'))).toBe(true)
  })

  it('avvisa per lettura troppo veloce (caratteri al secondo), durata breve o lunga, didascalie vuote', () => {
    const srt = [
      '1\n00:00:00,000 --> 00:00:01,000\nUna frase davvero troppo lunga per un secondo solo',
      '2\n00:00:02,000 --> 00:00:02,500\nok',
      '3\n00:00:03,000 --> 00:00:12,000\nlunga',
      '4\n00:00:13,000 --> 00:00:14,000\n',
    ].join('\n\n')
    const warnings = validateSubtitles(srt).issues.filter((i) => i.type === 'warning').map((i) => i.message)
    expect(warnings.some((m) => m.includes('Blocco 1') && m.includes('caratteri al secondo'))).toBe(true)
    expect(warnings.some((m) => m.includes('Blocco 2') && m.includes('0.5 s'))).toBe(true)
    expect(warnings.some((m) => m.includes('Blocco 3') && m.includes('dividerlo'))).toBe(true)
    expect(warnings.some((m) => m.includes('Blocco 4') && m.includes('vuota'))).toBe(true)
  })

  it('testo senza sottotitoli → errore chiaro', () => {
    expect(validateSubtitles('solo testo').issues[0].message).toContain('manca la riga dei tempi')
    expect(validateSubtitles('').issues[0].message).toBe('Nessun blocco di sottotitoli trovato')
  })

  it('parseSubtitles riconosce il formato', () => {
    expect(parseSubtitles(SRT).format).toBe('srt')
    expect(parseSubtitles(VTT_YOUTUBE).format).toBe('vtt')
  })
})

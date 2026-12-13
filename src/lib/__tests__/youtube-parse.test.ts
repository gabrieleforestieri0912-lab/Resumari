import { describe, it, expect } from 'vitest'
import {
  parseCaptionXml,
  pickCaptionTrack,
  normalizePackageSegments,
  getYouTubeVideoId,
  type CaptionTrack,
} from '@/lib/youtube'

const track = (languageCode: string, kind?: string): CaptionTrack => ({
  baseUrl: `https://www.youtube.com/api/timedtext?v=x&lang=${languageCode}${kind ? '&kind=asr' : ''}`,
  languageCode,
  ...(kind ? { kind } : {}),
})

describe('parseCaptionXml', () => {
  it('formato srv3: tempi in millisecondi convertiti in secondi', () => {
    const xml = '<timedtext><body><p t="1200" d="3000"><s>Ciao</s><s> mondo</s></p><p t="5000" d="1500">seconda riga</p></body></timedtext>'
    expect(parseCaptionXml(xml)).toEqual([
      { text: 'Ciao mondo', time: 1.2, duration: 3 },
      { text: 'seconda riga', time: 5, duration: 1.5 },
    ])
  })

  it('formato classico: tempi già in secondi', () => {
    const xml = '<transcript><text start="612.48" dur="3.2">dieci minuti dopo</text></transcript>'
    expect(parseCaptionXml(xml)).toEqual([{ text: 'dieci minuti dopo', time: 612.48, duration: 3.2 }])
  })

  it('decodifica le entità, anche doppie, e scarta righe vuote', () => {
    const xml = '<transcript><text start="1" dur="1">l&amp;#39;alba &amp;amp; il &quot;volgare&quot;</text><text start="2" dur="1">   </text></transcript>'
    expect(parseCaptionXml(xml)).toEqual([{ text: 'l\'alba & il "volgare"', time: 1, duration: 1 }])
  })

  it('XML senza sottotitoli → nessun segmento', () => {
    expect(parseCaptionXml('')).toEqual([])
    expect(parseCaptionXml('<html>captcha</html>')).toEqual([])
  })
})

describe('pickCaptionTrack', () => {
  it('video in inglese con traduzione italiana: sceglie l’originale, non la traduzione', () => {
    const picked = pickCaptionTrack([track('ar'), track('it'), track('en'), track('en', 'asr')])
    expect(picked?.languageCode).toBe('en')
    expect(picked?.kind).toBeUndefined()
  })

  it('senza traccia manuale nella lingua parlata usa la automatica', () => {
    const picked = pickCaptionTrack([track('sq'), track('de'), track('it', 'asr')])
    expect(picked?.languageCode).toBe('it')
    expect(picked?.kind).toBe('asr')
  })

  it('riconosce le varianti regionali (en-US ↔ en)', () => {
    expect(pickCaptionTrack([track('en-US'), track('en', 'asr')])?.languageCode).toBe('en-US')
  })

  it('senza traccia automatica preferisce italiano, poi inglese, poi la prima', () => {
    expect(pickCaptionTrack([track('fr'), track('en'), track('it')])?.languageCode).toBe('it')
    expect(pickCaptionTrack([track('fr'), track('en')])?.languageCode).toBe('en')
    expect(pickCaptionTrack([track('fr'), track('de')])?.languageCode).toBe('fr')
  })

  it('ignora tracce con URL fuori da youtube.com', () => {
    const evil = { baseUrl: 'https://evil.example/x', languageCode: 'it' }
    expect(pickCaptionTrack([evil])).toBeNull()
    expect(pickCaptionTrack([])).toBeNull()
    expect(pickCaptionTrack(null)).toBeNull()
  })
})

describe('normalizePackageSegments', () => {
  it('srv3 (interi, millisecondi) → secondi', () => {
    expect(normalizePackageSegments([{ text: 'a', offset: 612480, duration: 3200 }])).toEqual([
      { text: 'a', time: 612.48, duration: 3.2 },
    ])
  })

  it('classico (decimali, secondi) → lasciati in secondi', () => {
    // Prima venivano divisi per 1000: 612s diventavano 0,6s.
    expect(normalizePackageSegments([
      { text: 'a', offset: 1.36, duration: 1.68 },
      { text: 'b', offset: 612.48, duration: 3.2 },
    ])).toEqual([
      { text: 'a', time: 1.36, duration: 1.68 },
      { text: 'b', time: 612.48, duration: 3.2 },
    ])
  })

  it('decodifica le entità e scarta i testi vuoti', () => {
    expect(normalizePackageSegments([{ text: 'l&#39;alba', offset: 0, duration: 1000 }, { text: ' ', offset: 1000, duration: 1000 }])).toEqual([
      { text: "l'alba", time: 0, duration: 1 },
    ])
  })
})

describe('getYouTubeVideoId (alias server)', () => {
  it('è lo stesso estrattore condiviso', () => {
    expect(getYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(getYouTubeVideoId('nonsense')).toBe(null)
  })
})

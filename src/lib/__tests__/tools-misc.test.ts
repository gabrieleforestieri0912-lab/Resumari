import { describe, it, expect } from 'vitest'
import { parseChapters, validateChapters, chapterSeconds } from '../tools/chapters'
import { generateTags, tagsLength, TAG_CHAR_LIMIT } from '../tools/tags'
import { generateShowNotes, topKeywords } from '../tools/show-notes'
import { estimateEarnings, formatUsd, CREATOR_SHARE } from '../tools/earnings'

describe('capitoli', () => {
  it('legge solo i tempi a inizio riga', () => {
    expect(parseChapters('0:00 Introduzione\n0:45 - Il budget\n[1:05:20] Domande\nCi vediamo alle 10:30 stasera')).toEqual([
      { timestamp: '0:00', title: 'Introduzione' },
      { timestamp: '0:45', title: 'Il budget' },
      { timestamp: '1:05:20', title: 'Domande' },
    ])
  })

  it('capitoli validi: nessun errore', () => {
    expect(validateChapters(parseChapters('0:00 Intro\n0:45 Budget\n3:12 Soluzioni'))).toEqual([])
  })

  it('segnala le regole di YouTube, compresi i 10 secondi minimi', () => {
    const errors = validateChapters([
      { timestamp: '0:05', title: 'Intro' },
      { timestamp: '0:10', title: 'Troppo vicino' },
      { timestamp: '0:08', title: 'Fuori ordine' },
      { timestamp: '9:99', title: '' },
    ])
    expect(errors.some((e) => e.includes('0:00'))).toBe(true)
    expect(errors.some((e) => e.includes('dura 5 secondi'))).toBe(true)
    expect(errors.some((e) => e.includes('Fuori ordine') && e.includes('prima'))).toBe(true)
    expect(errors.some((e) => e.includes('non è un tempo valido'))).toBe(true)
    expect(errors.some((e) => e.includes('senza') || e.includes('non ha un titolo'))).toBe(true)
  })

  it('chapterSeconds', () => {
    expect(chapterSeconds('1:02:03')).toBe(3723)
    expect(chapterSeconds('12:30')).toBe(750)
    expect(chapterSeconds('1:60')).toBeNull()
  })
})

describe('tag', () => {
  it('niente articoli o combinazioni senza senso', () => {
    const tags = generateTags('Come fare il pane in casa', 'lifestyle')
    expect(tags[0]).toBe('come fare il pane in casa')
    for (const bad of ['come', 'il', 'in', 'fare', 'il stile di vita', 'come vlog']) expect(tags).not.toContain(bad)
    expect(tags).toEqual(expect.arrayContaining(['pane casa', 'pane', 'casa', 'pane stile di vita']))
  })

  it('rispetta il limite di 500 caratteri di YouTube', () => {
    const tags = generateTags(Array.from({ length: 80 }, (_, i) => `argomento${i}`).join(' '), 'tech')
    expect(tagsLength(tags)).toBeLessThanOrEqual(TAG_CHAR_LIMIT)
  })

  it('argomento vuoto → nessun tag', () => {
    expect(generateTags('   ', 'tech')).toEqual([])
  })
})

describe('show notes', () => {
  const transcript = [
    '0:00 Benvenuti a Studio Facile, oggi parliamo di come preparare un esame in 30 giorni.',
    '1:20 Il primo errore è rileggere gli appunti invece di farsi domande.',
    '4:10 Il metodo della ripetizione distanziata aiuta a ricordare molto più a lungo.',
    '9:45 Nell’ultima settimana conviene simulare l’esame con domande vere.',
    '14:30 Grazie per l’ascolto, alla prossima puntata.',
  ].join('\n')

  it('conserva i timestamp (prima: "nessun timestamp rilevato")', () => {
    const seo = generateShowNotes(transcript, 'seo')
    expect(seo).toContain('## Timestamp')
    expect(seo).toContain('- 1:20 Il primo errore')
    expect(seo).not.toContain('nessun timestamp')
  })

  it('argomento dalla frase di apertura, saluti e ringraziamenti esclusi dai punti', () => {
    const notes = generateShowNotes(transcript, 'detailed')
    expect(notes).toContain('## Panoramica\n\nCome preparare un esame in 30 giorni')
    expect(notes).not.toMatch(/\d\. Grazie per l’ascolto/)
    expect(notes).toContain('1. Il primo errore')
  })

  it('la citazione non è la prima riga', () => {
    const notes = generateShowNotes(transcript, 'minimal')
    expect(notes).toContain('## Citazione')
    expect(notes).not.toContain('> "Benvenuti')
    expect(notes).not.toContain('> "Grazie')
  })

  it('parole chiave senza formule di apertura', () => {
    const keywords = topKeywords('Benvenuti, oggi parliamo di esame. Esame e ripetizione, ripetizione e domande.', 5)
    expect(keywords.slice(0, 2)).toEqual(['ripetizione', 'esame'])
    for (const bad of ['benvenuti', 'oggi', 'parliamo']) expect(keywords).not.toContain(bad)
  })

  it('trascrizione vuota → niente note', () => {
    expect(generateShowNotes('  ', 'seo')).toBe('')
  })
})

describe('guadagni', () => {
  it('usa l’RPM del creator, non il CPM degli inserzionisti', () => {
    const e = estimateEarnings({ views: 10_000, videos: 1, cpm: 5.5 })
    // Prima: 10.000 visualizzazioni × CPM 5,5 = 55 $. Al creator ne arriva il 55% del 60%.
    expect(e.rpm).toBeCloseTo(5.5 * CREATOR_SHARE * 0.6, 5)
    expect(e.perVideo).toBeCloseTo(18.15, 2)
    expect(e.monthly).toBeCloseTo(18.15 * 4, 2)
  })

  it('valori non validi non producono numeri negativi', () => {
    const e = estimateEarnings({ views: -5, videos: 0, cpm: -1 })
    expect(e.total).toBe(0)
  })

  it('formatUsd: centesimi per le cifre piccole', () => {
    expect(formatUsd(0.36)).toBe('$0.36')
    expect(formatUsd(1234.5)).toBe('$1,235')
  })
})

import { describe, it, expect } from 'vitest'
import {
  alignTimestampsInMarkdown,
  alignToTranscript,
  buildTimedTranscript,
  buildTranscriptIndex,
  detectLanguage,
  formatTimestamp,
  getTranscriptIndex,
  hasSpeech,
  isLocateQuestion,
  parseClientTranscript,
  parseTimeToSeconds,
  tokenize,
  transcriptsForMessages,
  type TimedSegment,
} from '@/lib/timestamps'

/**
 * Trascrizione di prova: 4 blocchi tematici da 60 secondi, parole chiave
 * diverse in ognuno (è quello che rende distinguibili le finestre).
 */
function makeTranscript(): TimedSegment[] {
  const blocks = [
    { at: 0, text: 'Benvenuti in questo video sulla gestione del tempo e sulla produttività personale di ogni giorno.' },
    { at: 60, text: 'Ora parliamo del machine learning: le reti neurali imparano dai dati e generalizzano.' },
    { at: 120, text: 'Passiamo alla cucina: come cuocere la pasta perfetta con il metodo del sale nell acqua.' },
    { at: 180, text: 'Ultimo argomento, il giardinaggio in balcone: terriccio, luce e annaffiature delle piante.' },
  ]
  const segments: TimedSegment[] = []
  for (const b of blocks) {
    for (let i = 0; i < 6; i++) {
      segments.push({ text: `${b.text} (parte ${i + 1})`, time: b.at + i * 10, duration: 10 })
    }
  }
  return segments
}

const transcript = makeTranscript()
const index = buildTranscriptIndex(transcript)

describe('formattazione timestamp', () => {
  it('formatta M:SS e H:MM:SS', () => {
    expect(formatTimestamp(0)).toBe('0:00')
    expect(formatTimestamp(65)).toBe('1:05')
    expect(formatTimestamp(605)).toBe('10:05')
    expect(formatTimestamp(3725)).toBe('1:02:05')
  })

  it('parsa MM:SS e HH:MM:SS', () => {
    expect(parseTimeToSeconds('1:05')).toBe(65)
    expect(parseTimeToSeconds('01:05')).toBe(65)
    expect(parseTimeToSeconds('1:02:05')).toBe(3725)
    expect(parseTimeToSeconds('pippo')).toBeNull()
    expect(parseTimeToSeconds('1:99')).toBeNull()
  })
})

describe('tokenize', () => {
  it('scarta accenti, punteggiatura e parole funzionali', () => {
    expect(tokenize('Perché il Perché? La produzione, quindi...')).toEqual(['produzione'])
    expect(tokenize('the and of neural networks')).toEqual(['neural', 'networks'])
  })
})

describe('alignToTranscript', () => {
  it('trova il blocco giusto e restituisce un secondo plausibile', () => {
    const hit = alignToTranscript(index, 'Le reti neurali imparano dai dati e generalizzano')
    expect(hit).not.toBeNull()
    expect(hit!.seconds).toBeGreaterThanOrEqual(60)
    expect(hit!.seconds).toBeLessThan(120)
    expect(hit!.score).toBeGreaterThan(0.22)
  })

  it('distingue temi diversi', () => {
    const pasta = alignToTranscript(index, 'come cuocere la pasta con il sale nell acqua')
    const giardino = alignToTranscript(index, 'giardinaggio in balcone con terriccio e annaffiature')
    expect(pasta!.seconds).toBeGreaterThanOrEqual(120)
    expect(pasta!.seconds).toBeLessThan(180)
    expect(giardino!.seconds).toBeGreaterThanOrEqual(180)
  })

  it('non allinea testo senza alcun rapporto con la trascrizione', () => {
    expect(alignToTranscript(index, 'bitcoin quantistico fotografia a colori')).toBeNull()
  })

  it('non allinea frasi troppo corte (pochi token)', () => {
    expect(alignToTranscript(index, 'si')).toBeNull()
  })

  it('senza finestre non produce nulla', () => {
    expect(alignToTranscript(buildTranscriptIndex([]), 'machine learning')).toBeNull()
  })
})

describe('alignTimestampsInMarkdown', () => {
  it('sostituisce un timestamp inventato con quello reale', () => {
    const text = 'Il tema centrale è il machine learning. [00:05 Reti neurali] Le reti neurali imparano dai dati.'
    const out = alignTimestampsInMarkdown(text, transcript)
    const m = out.match(/\[(\d+:\d{2})/);
    expect(m).not.toBeNull()
    const seconds = parseTimeToSeconds(m![1])!
    expect(seconds).toBeGreaterThanOrEqual(60)
    expect(seconds).toBeLessThan(120)
    expect(out).toContain('Reti neurali')
  })

  it('rimuove il timestamp quando il contenuto non esiste nella trascrizione', () => {
    const text = 'Argomento assurdo qui. [00:30 Mercato azionario] Il topic non compare mai nella trascrizione del video in questione.'
    const out = alignTimestampsInMarkdown(text, transcript)
    expect(out).not.toContain('00:30')
    expect(out).not.toContain('Mercato azionario')
    expect(out).toContain('Argomento assurdo qui')
  })

  it('senza trascrizione rimuove ogni timestamp invece di lasciare link bugiardi', () => {
    const text = 'Titolo: cucina [00:10 Pasta] e poi [01:20 Machine learning]'
    const out = alignTimestampsInMarkdown(text, null)
    expect(out).not.toContain('[00:10')
    expect(out).not.toContain('[01:20')
    expect(out).toContain('Titolo: cucina')
  })

  it('gestisce timestamp nudi senza etichetta', () => {
    const text = 'Le reti neurali imparano dai dati. 00:07'
    const out = alignTimestampsInMarkdown(text, transcript)
    const m = out.match(/(\d+:\d{2})/)
    expect(m).not.toBeNull()
    const seconds = parseTimeToSeconds(m![1])!
    expect(seconds).toBeGreaterThanOrEqual(60)
    expect(seconds).toBeLessThan(120)
  })

  it('gli orari del giorno restano come scritti e non diventano timestamp', () => {
    // Caso reale: "Non sono ancora le 10:00" veniva mostrato come "le 57:00".
    const spoken = [...transcript, { text: 'ha cambiato la gomma e alle 9:00 è uscito', time: 200, duration: 5 }]
    const text = '[01:00 Reti neurali] Le reti neurali imparano dai dati. Non sono ancora le 10:00, e alle 9:00 è uscito di casa.'
    const out = alignTimestampsInMarkdown(text, spoken)
    expect(out).toContain('Non sono ancora le 10:00, e alle 9:00 è uscito')
    expect(out).not.toMatch(/\[(10|9):00/)
    expect(alignTimestampsInMarkdown('Sono le 10:00 del mattino.', null)).toBe('Sono le 10:00 del mattino.')
  })

  it('un tempo nudo verificato esce tra parentesi, così solo lui diventa link', () => {
    const out = alignTimestampsInMarkdown('Le reti neurali imparano dai dati. 01:00', transcript)
    expect(out).toMatch(/\[1:\d{2}\]/)
  })

  it('non tocca gli URL con query string', () => {
    const text = 'Guarda https://www.youtube.com/watch?v=DHjqpvDnNGE?t=90 per il dettaglio'
    const out = alignTimestampsInMarkdown(text, transcript)
    expect(out).toContain('youtube.com/watch?v=DHjqpvDnNGE?t=90')
  })

  it('allinea più timestamp nella stessa risposta', () => {
    const text = [
      'Il video parte dalla produttività personale. [00:00 Produttività]',
      'Poi arriva il machine learning. [00:00 Machine learning]',
      'Chiude con la cucina e la pasta. [00:00 Cucina]',
    ].join('\n')
    const out = alignTimestampsInMarkdown(text, transcript)
    const times = [...out.matchAll(/\[(\d+:\d{2})/g)].map((m) => parseTimeToSeconds(m[1])!)
    expect(times).toHaveLength(3)
    expect(times[0]).toBeLessThan(60)
    expect(times[1]).toBeGreaterThanOrEqual(60)
    expect(times[1]).toBeLessThan(120)
    expect(times[2]).toBeGreaterThanOrEqual(120)
    expect(times[2]).toBeLessThan(180)
  })

  it('tempo giusto copiato dal modello: resta, anche se la voce precedente parla di altro', () => {
    // Caso reale: "diglossia" a 14:32 veniva spostato sul Concilio di Tours
    // citato nella voce precedente dell'elenco.
    const text = [
      '- Le reti neurali e il machine learning [01:10 Machine learning]',
      '- La cucina e la pasta perfetta con il sale [02:00 Cucina]',
    ].join('\n')
    const out = alignTimestampsInMarkdown(text, transcript)
    const times = [...out.matchAll(/\[(\d+:\d{2})/g)].map((m) => parseTimeToSeconds(m[1])!)
    expect(times).toEqual([70, 120])
  })

  it('scaletta in ordine: nomi ripetuti altrove non spostano un tempo copiato da una riga reale', () => {
    const segments = [
      { text: 'il fioraio ambulante vendeva i suoi fiori', time: 10, duration: 8 },
      { text: 'Valerio Morucci entra nelle brigate dopo gli altri militanti della prima ora', time: 590, duration: 8 },
      { text: 'poi arriva la discussione sulle colonne industriali del nord', time: 700, duration: 8 },
      { text: 'Morucci e Adriana Faranda, ingresso in chiesa, compagni, nuovi arrivati, organizzazione', time: 1207, duration: 8 },
    ]
    const text = [
      'Questo è il racconto della conferenza.',
      '- [0:10 Il fioraio]: il fioraio ambulante vendeva i fiori',
      '- [9:50 Ingresso di Morucci e Faranda]: nuovi arrivati nella organizzazione delle brigate',
      '- [11:40 Le colonne]: la discussione sulle colonne industriali del nord',
      '- [20:07 La chiesa]: Morucci e Faranda in chiesa con i compagni',
    ].join('\n')
    const times = [...alignTimestampsInMarkdown(text, segments).matchAll(/\[(\d+:\d\d)/g)].map((m) => m[1])
    expect(times).toEqual(['0:10', '9:50', '11:40', '20:07'])
  })

  it('un tempo a metà frase viene agganciato all’inizio del segmento', () => {
    const out = alignTimestampsInMarkdown('Le reti neurali imparano dai dati [01:14 Reti neurali]', transcript)
    expect(out).toContain('[1:10 Reti neurali]')
  })

  describe('risposta in italiano su un video in inglese', () => {
    const english: TimedSegment[] = [
      { text: 'Today I want to tell you three stories from my life, that is it, no big deal.', time: 0, duration: 10 },
      { text: 'The first story is about connecting the dots, and what you can learn from it.', time: 30, duration: 10 },
      { text: 'My second story is about love and loss, and how I got fired from the company.', time: 360, duration: 10 },
      { text: 'My third story is about death and what it can teach you about your life.', time: 540, duration: 10 },
    ]

    it('i tempi copiati dal modello restano (prima venivano tutti rimossi)', () => {
      const text = [
        '- La seconda storia parla del licenziamento dalla sua azienda [6:00 Licenziato]',
        '- La terza storia riguarda la morte e il senso della vita [9:00 La morte]',
      ].join('\n')
      const out = alignTimestampsInMarkdown(text, english)
      expect(out).toContain('[6:00 Licenziato]')
      expect(out).toContain('[9:00 La morte]')
    })

    it('un tempo oltre la fine del video viene rimosso', () => {
      const out = alignTimestampsInMarkdown('Nel finale ringrazia il pubblico per la sua attenzione [45:00 Saluti finali].', english)
      expect(out).not.toContain('45:00')
      expect(out).not.toContain('Saluti finali')
    })
  })

  it('testo senza timestamp resta invariato', () => {
    const text = '## Titolo\n\nUn paragrafo normale senza tempi.'
    expect(alignTimestampsInMarkdown(text, transcript)).toBe(text)
  })

  it('cache l indice per lo stesso array di segmenti', () => {
    expect(getTranscriptIndex(transcript)).toBe(getTranscriptIndex(transcript))
    expect(getTranscriptIndex([...transcript])).not.toBe(getTranscriptIndex(transcript))
  })
})

describe('isLocateQuestion', () => {
  it('riconosce le domande sul punto del video', () => {
    expect(isLocateQuestion('In che punto parla della pasta?')).toBe(true)
    expect(isLocateQuestion('Dove dice che le reti neurali generalizzano?')).toBe(true)
    expect(isLocateQuestion('A che minuto nomina il giardinaggio?')).toBe(true)
    expect(isLocateQuestion('Quando parla di produttività?')).toBe(true)
    expect(isLocateQuestion('Where does he talk about gardening?')).toBe(true)
  })

  it('ignora le domande generiche', () => {
    expect(isLocateQuestion('Riassumi questo video')).toBe(false)
    expect(isLocateQuestion('Di cosa parla il video?')).toBe(false)
    expect(isLocateQuestion('')).toBe(false)
  })
})

describe('buildTimedTranscript', () => {
  it('prepende il tempo reale a ogni riga', () => {
    const { text, segments } = buildTimedTranscript(transcript, { windowSeconds: 30 })
    expect(text).toContain('[0:00]')
    expect(text).toContain('[1:00]')
    expect(segments.length).toBe(transcript.length)
    // Nessun tempo può essere inventato dal prompt: sono tutti presenti.
    for (const line of text.split('\n')) expect(line).toMatch(/^\[\d+:\d{2}] /)
  })

  it('rispetta il limite di caratteri', () => {
    const { text } = buildTimedTranscript(transcript, { maxChars: 200 })
    expect(text.length).toBeLessThanOrEqual(200)
  })

  it('video lungo: non taglia la fine, condensa ogni riga e copre tutto il video', () => {
    // 2 ore di parlato, una frase ogni 5 secondi (~150.000 caratteri).
    const long = Array.from({ length: 1440 }, (_, i) => ({
      text: `frase numero ${i} con abbastanza parole per occupare spazio nella trascrizione del video`,
      time: i * 5,
      duration: 5,
    }))
    const { text, segments, condensed } = buildTimedTranscript(long, { maxChars: 40000 })
    expect(condensed).toBe(true)
    expect(text.length).toBeLessThanOrEqual(40000)
    expect(segments).toHaveLength(long.length)
    const lines = text.split('\n')
    expect(lines[0]).toMatch(/^\[0:00] frase numero 0/)
    // L'ultima riga parte nell'ultima finestra del video, non dopo 20 minuti.
    const last = lines.at(-1)!.match(/^\[(\d+):(\d{2}):(\d{2})]/)!
    const lastSeconds = Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3])
    expect(lastSeconds).toBeGreaterThan(long.at(-1)!.time - 120)
    for (const line of lines) expect(line).toMatch(/^\[\d+:\d{2}(?::\d{2})?] \S/)
  })

  it('video che sta nel budget: testo completo, non condensato', () => {
    const { condensed, text } = buildTimedTranscript(transcript)
    expect(condensed).toBe(false)
    expect(text).not.toContain('…')
  })

  it('trascrizione vuota o nulla', () => {
    expect(buildTimedTranscript(null)).toEqual({ text: '', segments: [], condensed: false })
    expect(buildTimedTranscript([])).toEqual({ text: '', segments: [], condensed: false })
  })

  it('ordina i segmenti per tempo', () => {
    const shuffled = [...transcript].reverse()
    const { segments } = buildTimedTranscript(shuffled, { windowSeconds: 30 })
    expect(segments.map((s) => s.time)).toEqual([...segments.map((s) => s.time)].sort((a, b) => a - b))
  })

  it('i timestamp generati dal prompt sono poi allineabili', () => {
    const { text, segments } = buildTimedTranscript(transcript, { windowSeconds: 30 })
    const [, secondLine] = text.split('\n')
    const markerTime = secondLine.match(/^\[(\d+:\d{2})]/)![1]
    // Il modello cita il primo tempo che vede, ma parla della pasta: deve
    // vincere il testo, non il tempo.
    const answer = `Il video parla di cucina. [${markerTime} La pasta] La pasta si cuoce con il sale.`
    const out = alignTimestampsInMarkdown(answer, segments)
    const seconds = parseTimeToSeconds(out.match(/\[(\d+:\d{2})/)![1])!
    expect(seconds).toBeGreaterThanOrEqual(120)
    expect(seconds).toBeLessThan(180)
  })
})

describe('transcriptsForMessages', () => {
  const a: TimedSegment[] = [{ text: 'video A', time: 0 }]
  const b: TimedSegment[] = [{ text: 'video B', time: 0 }]

  it('ogni risposta usa la trascrizione del proprio video, non quella del primo', () => {
    const result = transcriptsForMessages([
      { videoId: 'AAAAAAAAAAA', transcript: a },
      { videoId: 'AAAAAAAAAAA' },
      { videoId: 'BBBBBBBBBBB', transcript: b },
      { videoId: 'BBBBBBBBBBB' },
      // Si torna a parlare del primo video nella stessa chat.
      { videoId: 'AAAAAAAAAAA' },
    ])
    expect(result).toEqual([a, a, b, b, a])
  })

  it('senza videoId usa l’ultima trascrizione vista; prima di ogni video nessuna', () => {
    expect(transcriptsForMessages([{}, { transcript: a }, {}])).toEqual([null, a, a])
  })
})

describe('trascrizioni utilizzabili', () => {
  it('solo musica non è parlato', () => {
    expect(hasSpeech([{ text: '[Music]', time: 0 }, { text: '♪ (applausi)', time: 5 }])).toBe(false)
    expect(hasSpeech([{ text: '[Musica] ciao a tutti, benvenuti', time: 0 }])).toBe(true)
    expect(hasSpeech([{ text: '富士山は日本で一番高い山です。とても美しい', time: 0 }])).toBe(true)
    expect(hasSpeech(null)).toBe(false)
  })

  it('parole ripetute sulla musica non sono parlato', () => {
    const heat = Array.from({ length: 20 }, (_, i) => ({ text: 'Heat. Heat. [music]', time: i * 20 }))
    expect(hasSpeech([...heat, { text: 'up here. [music]', time: 500 }])).toBe(false)
  })

  it('accetta dal client solo segmenti validi, anche come JSON', () => {
    const good = { text: 'benvenuti in questo video', time: 3, duration: 2 }
    expect(parseClientTranscript([good, { text: 1, time: 0 }, { text: 'senza tempo' }, null])).toEqual([good])
    expect(parseClientTranscript(JSON.stringify([good]))).toEqual([good])
    expect(parseClientTranscript('[object Object]')).toBeNull()
    expect(parseClientTranscript(undefined)).toBeNull()
  })

  it('un video spagnolo o francese non passa per italiano', () => {
    expect(detectLanguage('la estrella es una región del espacio con una gravedad que no deja escapar la luz y los planetas')).toBeNull()
    expect(detectLanguage('la lumière est une forme de énergie et les étoiles sont dans le ciel pour nous')).toBeNull()
    expect(detectLanguage('la luce non riesce a uscire perché la gravità del buco nero è molto forte')).toBe('it')
  })
})

describe('frase citata dentro un blocco da 15 secondi', () => {
  const zoo: TimedSegment[] = [
    { time: 1.2, text: 'All right, so here we are, in front of the elephants' },
    { time: 5.3, text: 'the cool thing about these guys is that they have really...' },
    { time: 7.9, text: 'really really long trunks' },
    { time: 12.6, text: "and that's cool" },
  ]

  it('il link va al secondo della frase, non all’inizio del blocco', () => {
    const out = alignTimestampsInMarkdown(
      'Il video parla di elefanti e della loro proboscide, che per il narratore è molto lunga.\n' +
        '- [0:01 All right, so here we are]: apertura.\n' +
        '- [0:01 about these guys is that they have really]: osservazione.\n' +
        '- [0:01 really really long trunks and that\'s cool]: conclusione.',
      zoo,
    )
    expect(out).toContain('[0:01 All right')
    expect(out).toContain('[0:05 about these guys')
    expect(out).toContain('[0:07 really really long')
  })

  it('vale anche se la citazione è dopo la parentesi', () => {
    expect(alignTimestampsInMarkdown('- [0:01] the cool thing about these guys: osservazione.', zoo))
      .toBe('- [0:05] the cool thing about these guys: osservazione.')
  })

  it('ricompone una parentesi chiusa due volte', () => {
    expect(alignTimestampsInMarkdown('[0:01] the cool thing about these guys] La **proboscide**.', zoo))
      .toBe('[0:05 the cool thing about these guys] La **proboscide**.')
  })

  it('riconosce anche una citazione accorciata, in un’altra lingua', () => {
    const es: TimedSegment[] = [
      { time: 99, text: 'el corazón de los agujeros negros.' },
      { time: 104, text: 'Durante décadas nadie supo responder.' },
      { time: 111, text: 'Recién en 1965 el físico Roger Penrose logró demostrar matemáticamente que' },
      { time: 116, text: 'las singularidades no solo son posibles' },
    ]
    expect(alignTimestampsInMarkdown('[1:39 Penrose logró demostrar matemáticamente las singularidades]', es))
      .toBe('[1:51 Penrose logró demostrar matemáticamente las singularidades]')
  })

  it('se la frase si ripete vince quella più vicina al tempo citato', () => {
    const chorus = [10, 50, 90].map((time) => ({ time, text: 'never gonna give you up' }))
    expect(alignTimestampsInMarkdown('[0:48 Never gonna give you up]', chorus)).toBe('[0:50 Never gonna give you up]')
  })
})

import { describe, it, expect } from 'vitest'
import { cleanTranscript, DEFAULT_CLEAN_OPTIONS } from '../tools/transcript-cleaner'

const only = (key: keyof typeof DEFAULT_CLEAN_OPTIONS) => ({
  removeTimestamps: false,
  removeFillers: false,
  removeSpeakers: false,
  fixFormatting: false,
  [key]: true,
})

describe('cleanTranscript — caso reale con le opzioni predefinite', () => {
  it('pulisce senza rompere numeri, indirizzi, paragrafi e significato', () => {
    const input = [
      '[00:01] Marco: Allora, oggi parliamo del budget 2024.',
      '[00:15] Marco: Il tasso è passato dal 3.5% al 4.2%, vedi www.istat.it per i dettagli.',
      '',
      '[00:42] Giulia: Mi piace molto, cioè, è la scelta giusta... ma aspettiamo.',
      '[01:05] Giulia: Ehm, I like this plan, so we are right on track.',
    ].join('\n')

    expect(cleanTranscript(input)).toBe([
      'Marco: Oggi parliamo del budget 2024.',
      'Marco: Il tasso è passato dal 3.5% al 4.2%, vedi www.istat.it per i dettagli.',
      '',
      'Giulia: Mi piace molto, è la scelta giusta... ma aspettiamo.',
      'Giulia: I like this plan, so we are right on track.',
    ].join('\n'))
  })
})

describe('timestamp', () => {
  it('toglie righe dei tempi SRT, numeri di didascalia e tempi a inizio riga o tra parentesi', () => {
    const srt = '1\n00:00:01,000 --> 00:00:04,000\nPrima frase\n\n2\n00:00:04,500 --> 00:00:08,000 align:start\nSeconda frase (1:02:03)'
    expect(cleanTranscript(srt, only('removeTimestamps'))).toBe('Prima frase\n\nSeconda frase ')
    expect(cleanTranscript('0:45 - Il problema\n12:30 Conclusioni', only('removeTimestamps'))).toBe('Il problema\nConclusioni')
  })

  it('non tocca le ore dentro le frasi', () => {
    expect(cleanTranscript('Ci vediamo alle 10:30 di sera.', only('removeTimestamps'))).toBe('Ci vediamo alle 10:30 di sera.')
  })
})

describe('etichette dei relatori', () => {
  it('toglie i nomi delle battute, anche accentati o tra parentesi', () => {
    const text = 'Marco: Benvenuti.\nNicolò: Grazie a voi.\n[Giulia Rossi] Partiamo.\nSpeaker 2: Bene.'
    expect(cleanTranscript(text, only('removeSpeakers'))).toBe('Benvenuti.\nGrazie a voi.\nPartiamo.\nBene.')
  })

  it('non tocca frasi normali con i due punti', () => {
    const text = 'Marco: Benvenuti.\nGiulia: Grazie.\nNota bene: i dati sono provvisori.\nPrimo punto: il budget.'
    expect(cleanTranscript(text, only('removeSpeakers'))).toBe('Benvenuti.\nGrazie.\nNota bene: i dati sono provvisori.\nPrimo punto: il budget.')
  })

  it('una sola riga etichettata non è un dialogo e resta com’è', () => {
    expect(cleanTranscript('Attenzione: leggere prima.', only('removeSpeakers'))).toBe('Attenzione: leggere prima.')
  })
})

describe('riempitivi', () => {
  it('toglie esitazioni e intercalari isolati, rimettendo la maiuscola', () => {
    expect(cleanTranscript('Ehm, allora, cioè, il punto è questo.', { ...only('removeFillers'), fixFormatting: true })).toBe('Il punto è questo.')
    expect(cleanTranscript('Uh, so, the point is this, you know, simple.', { ...only('removeFillers'), fixFormatting: true })).toBe('The point is this, simple.')
  })

  it('non toglie parole con significato', () => {
    const text = 'I like this plan, so we are right on track. Ecco perché funziona. Tipo di dato: numero.'
    expect(cleanTranscript(text, { ...only('removeFillers'), fixFormatting: true })).toBe(text)
  })
})

describe('formattazione', () => {
  it('spazi e punteggiatura senza unire i paragrafi', () => {
    expect(cleanTranscript('Prima   riga ,  con spazi .\n\n\n\nSeconda riga', only('fixFormatting'))).toBe('Prima riga, con spazi.\n\nSeconda riga')
  })

  it('testo vuoto', () => {
    expect(cleanTranscript('')).toBe('')
  })
})

/**
 * Stima dei guadagni pubblicitari YouTube (strumento gratuito Earnings Calculator).
 *
 * Il CPM è quanto pagano gli inserzionisti ogni 1.000 impressioni. Al creator
 * arriva molto meno: YouTube trattiene il 45% e non tutte le visualizzazioni
 * mostrano pubblicità. Il numero che conta per il creator è l'RPM (entrate
 * per 1.000 visualizzazioni). Prima lo strumento usava il CPM come guadagno e
 * sopravvalutava le entrate di circa il doppio.
 */

/** Quota delle entrate pubblicitarie che YouTube riconosce al creator sui video lunghi. */
export const CREATOR_SHARE = 0.55

/** Visualizzazioni con almeno un annuncio: varia molto per paese e pubblico, questo è un valore medio. */
export const DEFAULT_MONETIZED_RATE = 0.6

export const NICHE_CPM: Record<string, { min: number; max: number; label: string }> = {
  entertainment: { min: 0.5, max: 2, label: 'Intrattenimento' },
  education: { min: 2, max: 6, label: 'Educazione' },
  tech: { min: 3, max: 8, label: 'Tecnologia' },
  music: { min: 0.3, max: 1, label: 'Musica' },
  gaming: { min: 0.5, max: 2, label: 'Gaming' },
  news: { min: 1, max: 4, label: 'Notizie e politica' },
  lifestyle: { min: 1, max: 5, label: 'Stile di vita' },
  finance: { min: 5, max: 15, label: 'Finanza e business' },
}

export type EarningsEstimate = {
  cpm: number
  /** Entrate del creator ogni 1.000 visualizzazioni. */
  rpm: number
  perVideo: number
  total: number
  /** Ipotesi: `videos` pubblicati ogni settimana, 4 settimane. */
  monthly: number
}

export function estimateEarnings(input: {
  views: number
  videos: number
  cpm: number
  monetizedRate?: number
}): EarningsEstimate {
  const views = Math.max(0, input.views || 0)
  const videos = Math.max(1, Math.floor(input.videos || 1))
  const cpm = Math.max(0, input.cpm || 0)
  const rate = Math.min(1, Math.max(0, input.monetizedRate ?? DEFAULT_MONETIZED_RATE))
  const rpm = cpm * CREATOR_SHARE * rate
  const perVideo = (views / 1000) * rpm
  return { cpm, rpm, perVideo, total: perVideo * videos, monthly: perVideo * videos * 4 }
}

/** Dollari: centesimi sotto i 100 $, interi sopra. */
export function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: value < 100 ? 2 : 0,
    maximumFractionDigits: value < 100 ? 2 : 0,
  }).format(value)
}

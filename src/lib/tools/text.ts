/**
 * Utilità di testo condivise dagli strumenti gratuiti (tag, show notes).
 */

/**
 * Parole che non descrivono un contenuto: articoli, preposizioni, pronomi,
 * verbi ausiliari e le formule tipiche di apertura e chiusura di un video
 * ("oggi parliamo", "benvenuti", "grazie").
 */
export const STOPWORDS = new Set(
  (
    // italiano
    'a ad al allo ai agli all alla alle anche ancora avere aveva avevano c che chi ci cioè come con contro così cosa cui ' +
    'da dal dallo dai dagli dall dalla dalle dei degli del dell della delle dello di dove dunque e ed ecco essere fa fare ' +
    'faccio fatto gli già ha hai hanno ho i il in invece io l la le lei li lo loro lui ma me mi mia mie miei mio molto ne nei ' +
    'negli nel nell nella nelle nello noi non nostra nostro o oggi ogni ora per perché però più po poi proprio qual quale ' +
    'quando quanto quella quelle quelli quello questa queste questi questo qui se sei si sia siamo siete solo sono sta stai ' +
    'stato stata stesso su sua sue sui sul sull sulla sulle suo suoi tra tu tua tuo tutti tutto un una uno vi voi vostro ' +
    'parliamo parlare vediamo vedere video puntata episodio canale benvenuti benvenuto ciao salve grazie prossima ' +
    // inglese
    'about after all also an and any are as at be been but by can did do does for from get got had has have he her here ' +
    'him his how i if in into is it its just let like me more my no not now of on or our out so some that the their them ' +
    'then there these they this to today up us was we were what when where which who why will with you your welcome thanks episode'
  ).split(/\s+/),
)

/** Parole significative di un testo, in minuscolo e in ordine di apparizione. */
export function meaningfulWords(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\d]+(?:['’][\p{L}]+)?/gu) || [])
    .map((w) => w.replace(/^[a-z]+['’]/, ''))
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w) && !/^\d+$/.test(w))
}

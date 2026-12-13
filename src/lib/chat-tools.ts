/**
 * Scorciatoie della barra della chat: ogni pulsante inserisce una richiesta
 * pronta nel campo di testo, che l'utente può modificare prima di inviare.
 *
 * Per aggiungere uno strumento basta una voce qui: l'icona è il nome di
 * un'icona di lucide-react mappata in `ChatInputControls`.
 */

export type ChatTool = {
  id: string
  label: string
  icon:
    | 'transcript'
    | 'summary'
    | 'keypoints'
    | 'chapters'
    | 'quotes'
    | 'simple'
    | 'quiz'
    | 'flashcards'
    | 'actions'
    | 'social'
    | 'translate'
  /** Testo inserito nel campo della chat. */
  prompt: string
  /** Spiegazione mostrata al passaggio del mouse. */
  hint: string
}

export const CHAT_TOOLS: ChatTool[] = [
  { id: 'transcript', label: 'Trascrivi', icon: 'transcript', prompt: 'Trascrivi questo video', hint: 'Trascrizione completa del video' },
  { id: 'summary', label: 'Riassunto', icon: 'summary', prompt: 'Crea un riassunto del video', hint: 'Riassunto strutturato' },
  {
    id: 'keypoints',
    label: 'Punti chiave',
    icon: 'keypoints',
    prompt: 'Elenca i punti chiave del video, ognuno con il momento in cui viene detto',
    hint: 'Le idee principali con i timestamp',
  },
  {
    id: 'chapters',
    label: 'Capitoli',
    icon: 'chapters',
    prompt: 'Dividi il video in capitoli con il timestamp di inizio e un titolo breve per ciascuno, pronti per la descrizione di YouTube',
    hint: 'Capitoli pronti per YouTube',
  },
  {
    id: 'quotes',
    label: 'Citazioni',
    icon: 'quotes',
    prompt: 'Riporta le 5 frasi più importanti dette nel video, parola per parola, con il timestamp',
    hint: 'Le frasi più significative, testuali',
  },
  {
    id: 'simple',
    label: 'Spiega semplice',
    icon: 'simple',
    prompt: 'Spiegami il contenuto del video in modo semplice, come a chi non conosce l’argomento',
    hint: 'Spiegazione per principianti',
  },
  {
    id: 'quiz',
    label: 'Quiz',
    icon: 'quiz',
    prompt: 'Crea un quiz di 5 domande a risposta multipla sul contenuto del video, con le soluzioni alla fine',
    hint: 'Verifica cosa hai capito',
  },
  {
    id: 'flashcards',
    label: 'Flashcard',
    icon: 'flashcards',
    prompt: 'Crea 10 flashcard domanda e risposta per ripassare i concetti del video',
    hint: 'Schede per il ripasso',
  },
  {
    id: 'actions',
    label: 'Cose da fare',
    icon: 'actions',
    prompt: 'Trasforma i consigli del video in una lista di azioni concrete da mettere in pratica',
    hint: 'Consigli trasformati in azioni',
  },
  {
    id: 'social',
    label: 'Post social',
    icon: 'social',
    prompt: 'Scrivi un post per LinkedIn che racconta le idee principali del video, con un titolo che invogli a leggere',
    hint: 'Un post pronto da pubblicare',
  },
  {
    id: 'translate',
    label: 'In inglese',
    icon: 'translate',
    prompt: 'Riassumi il video in inglese',
    hint: 'Riassunto in inglese',
  },
]

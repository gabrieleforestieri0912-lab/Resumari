/** FAQ della home: usate dalla sezione visibile e dai dati strutturati per i motori di ricerca. */
import { CREDIT_COSTS, PLAN_LIMITS, PLAN_PRICES } from "@/lib/plans";

const standard = PLAN_PRICES.standard.monthly.toLocaleString("it-IT", { style: "currency", currency: "EUR" });

export const faqData: { question: string; answer: string }[] = [
  {
    question: "Come funziona il riassunto video?",
    answer:
      "Incolla nella chat il link di un video YouTube. Resumari recupera la trascrizione dai sottotitoli e l'AI ne ricava un riassunto con i punti chiave e i timestamp da cliccare.",
  },
  {
    question: "Resumari è gratis?",
    answer:
      `Puoi provare la demo in questa pagina senza registrarti. Con un account gratuito hai ${PLAN_LIMITS.free} crediti: una trascrizione ne costa ${CREDIT_COSTS.transcription}, una risposta in chat ${CREDIT_COSTS.chat}. I piani a pagamento partono da ${standard} al mese.`,
  },
  {
    question: "Funziona con i video in inglese?",
    answer:
      "Sì. Resumari riconosce la lingua del video e ti risponde in italiano, o in un'altra lingua se la chiedi. Il video deve avere i sottotitoli, anche quelli automatici.",
  },
  {
    question: "I timestamp sono affidabili?",
    answer:
      "Ogni orario viene confrontato con la trascrizione reale del video: se è sbagliato viene corretto, se non trova riscontro viene tolto.",
  },
  {
    question: "Quali tipi di file posso riassumere?",
    answer:
      "Oltre ai video YouTube puoi caricare PDF con testo selezionabile e file TXT, fino a 4 MB. In chat puoi anche allegare un'immagine e chiedere cosa mostra.",
  },
  {
    question: "C'è un limite di lunghezza?",
    answer:
      "Dei documenti l'AI legge i primi 16.000 caratteri, circa 2.500 parole. Per i video lunghi scegli l'impegno Approfondito, che legge una parte più ampia della trascrizione.",
  },
  {
    question: "Posso personalizzare il tono del riassunto?",
    answer:
      "Sì. Scrivi in chat come lo vuoi, per esempio più formale o più semplice, oppure chiedi solo i dati tecnici o una lista di cose da fare.",
  },
];

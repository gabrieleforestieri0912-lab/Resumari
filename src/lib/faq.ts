/** FAQ della home: usate dalla sezione visibile e dai dati strutturati per i motori di ricerca. */
export const faqData: { question: string; answer: string }[] = [
  {
    question: "Come funziona il riassunto video?",
    answer:
      "Incolla nella chat il link di un video YouTube. Resumari recupera la trascrizione dai sottotitoli e l'AI ne ricava un riassunto con i punti chiave e i timestamp da cliccare.",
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

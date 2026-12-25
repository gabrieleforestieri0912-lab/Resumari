import HomePage from "../components/HomePage";
import JsonLd from "@/components/JsonLd";
import { faqData } from "@/lib/faq";
import { faqJsonLd, pageMetadata } from "@/lib/seo";

const home = pageMetadata({
  title: "Riassumi e trascrivi video YouTube con l'AI | Resumari",
  description:
    "Incolla il link di un video YouTube e ottieni trascrizione, riassunto in italiano e risposte con il minuto esatto. Provalo gratis, senza registrazione.",
  path: "/",
});

export const metadata = { ...home, title: { absolute: home.title as string } };

export default function Home() {
  return (
    <>
      <JsonLd data={faqJsonLd(faqData.map((f) => ({ q: f.question, a: f.answer })))} />
      <HomePage />
    </>
  );
}

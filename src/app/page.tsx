import HomePage from "../components/HomePage";
import { faqData } from "@/lib/faq";

// FAQPage structured data mirrors the visible FAQ on the landing page, so
// answer engines (Google AI Overviews, ChatGPT, Perplexity) can cite it.
const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqData.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <HomePage />
    </>
  );
}

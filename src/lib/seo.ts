import type { Metadata } from "next";
import { toolsExtra } from "@/lib/tools-extra";

export const SITE_URL = "https://resumari.vercel.app";

/**
 * Metadati di una pagina pubblica. L'indirizzo canonico sta qui e non nel layout
 * principale: da lì lo ereditano tutte le pagine, che così dichiarano a Google di
 * essere copie della home e non vengono indicizzate.
 */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  const images = [{ url: "/og-image.png", width: 1200, height: 630, alt: "Resumari: riassumi e trascrivi video YouTube con l'AI" }];
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "it_IT", siteName: "Resumari", title, description, url: path, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export function toolMetadata(slug: string): Metadata {
  const { seoTitle, seoDescription } = toolsExtra[slug];
  return pageMetadata({ title: seoTitle, description: seoDescription, path: `/tools/${slug}` });
}

export function faqJsonLd(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

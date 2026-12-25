import { Inter } from "next/font/google";
import JsonLd from "@/components/JsonLd";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";
import { Providers } from "@/components/Providers";
import PageTransition from "@/components/PageTransition";
import PendingTranscriptHandler from "@/components/PendingTranscriptHandler";
import ConsentedAnalytics from "@/components/ConsentedAnalytics";
import CookieBanner from "@/components/CookieBanner";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

// Global structured data (JSON-LD) so search engines and AI crawlers can
// understand what Resumari is, who publishes it and what it offers.
const structuredData = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Resumari",
    url: SITE_URL,
    logo: `${SITE_URL}/resumari.png`,
    description:
      "Piattaforma AI che riassume video YouTube, PDF e documenti con trascrizioni automatiche, riassunti intelligenti e chat interattiva.",
    knowsAbout: [
      "intelligenza artificiale",
      "riassunti video",
      "trascrizione automatica",
      "YouTube summarizer",
      "analisi documenti",
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: "Resumari",
    description:
      "Riassumi video YouTube, PDF e documenti con l'intelligenza artificiale.",
    inLanguage: "it-IT",
    publisher: { "@id": `${SITE_URL}/#organization` },
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${SITE_URL}/#app`,
    name: "Resumari",
    url: SITE_URL,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    description:
      "Riassume e trascrive video YouTube e PDF con l'AI, in italiano, con timestamp verificati. Include API REST e server MCP.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "EUR",
      description: "Piano gratuito con 10 crediti omaggio",
    },
    publisher: { "@id": `${SITE_URL}/#organization` },
  },
];

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Riassumi e trascrivi video YouTube con l'AI | Resumari",
    template: "%s | Resumari",
  },
  description: "Incolla il link di un video YouTube e ottieni trascrizione, riassunto in italiano e risposte con il minuto esatto. Provalo gratis, senza registrazione.",
  authors: [{ name: "Resumari" }],
  creator: "Resumari",
  publisher: "Resumari",
  applicationName: "Resumari",
  category: "productivity",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  // Indirizzo canonico e anteprime social sono di ogni pagina: vedi `pageMetadata`.
  verification: {
    google: "tf4uX6htas5DRNZmJlvoVl2LfQJODZTvRXawiq7BRS0",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="it" suppressHydrationWarning data-scroll-behavior="smooth" className="">
      <head>
        <JsonLd data={structuredData} />
        {/* Il preload del logo è gestito da next/image (prop priority): un preload manuale
            punterebbe al PNG originale, scaricandolo inutilmente accanto alla versione ottimizzata. */}
      </head>
      <body className="min-h-screen flex flex-col font-sans">
        <Providers>
          <PendingTranscriptHandler />
          <PageTransition>{children}</PageTransition>
          {/* Misurazione solo con consenso: vedi CookieBanner e @/lib/consent. */}
          <ConsentedAnalytics />
          <CookieBanner />
        </Providers>
      </body>
    </html>
  );
}

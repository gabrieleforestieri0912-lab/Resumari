import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Breadcrumb from "@/components/Breadcrumb";
import { pageMetadata } from "@/lib/seo";
import { toolsExtra } from "@/lib/tools-extra";
import {
  Image,
  FileText,
  Clock,
  Eraser,
  Hash,
  CheckSquare,
  List,
  DollarSign,
  Tag,
  Mic,
} from "lucide-react";

export const metadata = pageMetadata({
  title: "Strumenti gratuiti per YouTube in italiano",
  description:
    "Dieci strumenti gratuiti per chi pubblica su YouTube: scarica copertine, converti sottotitoli, crea capitoli e tag, calcola i guadagni. Senza registrazione.",
  path: "/tools",
});

const tools = [
  {
    href: "/tools/thumbnail-downloader",
    icon: Image,
    description:
      "Scarica thumbnail YouTube in tutte le risoluzioni disponibili fino a 1280x720.",
  },
  {
    href: "/tools/subtitle-converter",
    icon: FileText,
    description:
      "Converti tra formati SRT, VTT e testo semplice all'istante. Incolla, converti, copia.",
  },
  {
    href: "/tools/script-timer",
    icon: Clock,
    description:
      "Incolla il tuo copione e ottieni la durata stimata del video a velocità di lettura lenta, media e veloce.",
  },
  {
    href: "/tools/transcript-cleaner",
    icon: Eraser,
    description:
      "Rimuovi timestamp, parole di riempimento, etichette relatori e correggi la formattazione in qualsiasi trascrizione.",
  },
  {
    href: "/tools/title-counter",
    icon: Hash,
    description:
      "Conteggio caratteri e parole in tempo reale con limiti colorati e anteprima SERP live.",
  },
  {
    href: "/tools/subtitle-validator",
    icon: CheckSquare,
    description:
      "Controlla i sottotitoli per timecode sovrapposti, problemi di velocità di lettura, didascalie vuote e altro.",
  },
  {
    href: "/tools/timestamp-generator",
    icon: List,
    description:
      "Crea capitoli compatibili YouTube dalla trascrizione o da timestamp manuali. Convalida il formato automaticamente.",
  },
  {
    href: "/tools/earnings-calculator",
    icon: DollarSign,
    description:
      "Stima i guadagni pubblicitari YouTube da visualizzazioni e CPM. Include preset per nicchia e traguardi YPP.",
  },
  {
    href: "/tools/tag-generator",
    icon: Tag,
    description:
      "Genera tag YouTube ottimizzati dal tuo argomento video. Mostra il contatore del limite di 500 caratteri.",
  },
  {
    href: "/tools/show-notes",
    icon: Mic,
    description:
      "Crea note show professionali per podcast dalla tua trascrizione. Scegli tra template Minimal, Dettagliato o SEO.",
  },
];

export default function ToolsPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 bg-[radial-gradient(#e5e7eb_0.5px,transparent_0.5px)] dark:bg-[radial-gradient(#27272a_0.5px,transparent_0.5px)] bg-[length:24px_24px]">
      <Navbar />
      <main className="pt-32 pb-24 px-6">
        <div className="max-w-6xl mx-auto">
          <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Strumenti" }]} className="mb-6" />
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-50 dark:bg-purple-950/40 border border-purple-200 text-purple-700 dark:text-purple-300 text-xs font-bold uppercase tracking-wider mb-6">
              Strumenti Gratuiti
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-black text-gray-900 dark:text-zinc-100 mb-4 tracking-tight">
              Strumenti gratuiti per YouTube
            </h1>
            <p className="text-xl text-gray-500 dark:text-zinc-400 font-semibold mb-3">
              Sottotitoli, capitoli, tag e copertine: senza registrazione.
            </p>
            <p className="text-gray-400 dark:text-zinc-500 max-w-xl mx-auto">
              Tutto funziona nel tuo browser — i tuoi dati non lasciano mai il
              tuo dispositivo.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {tools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group relative bg-white dark:bg-zinc-900 rounded-2xl border border-gray-200 dark:border-zinc-800 p-6 transition-all duration-300 hover:shadow-xl hover:shadow-gray-200/50 dark:hover:shadow-zinc-900/40 hover:-translate-y-1 hover:border-gray-300 dark:hover:border-zinc-600"
              >
                {/* Badge with the brand gradient + white icon, coherent across
                    every card (same identity as the landing/extension). */}
                <div className="w-12 h-12 rounded-2xl bg-linear-to-r from-purple-600 to-red-600 flex items-center justify-center mb-4 shadow-lg shadow-purple-500/25">
                  <tool.icon className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-lg font-bold text-gray-900 dark:text-zinc-100 mb-2 group-hover:text-purple-600 transition-colors">
                  {toolsExtra[tool.href.replace("/tools/", "")].name}
                </h2>
                <p className="text-sm text-gray-500 dark:text-zinc-400 leading-relaxed">
                  {tool.description}
                </p>
                <div className="mt-4 flex items-center gap-1 text-sm font-semibold text-purple-600 opacity-0 group-hover:opacity-100 transition-all translate-y-1 group-hover:translate-y-0">
                  <span>Prova ora</span>
                  <span className="text-lg leading-none">→</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

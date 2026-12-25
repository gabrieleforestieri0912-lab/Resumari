import Link from "next/link";
import Breadcrumb from "@/components/Breadcrumb";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { guides } from "@/lib/guides";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Guide: video YouTube, PDF e appunti con l'AI",
  description:
    "Guide pratiche in italiano per riassumere e trascrivere video YouTube, leggere PDF, studiare dalle videolezioni e collegare i video a ChatGPT e Claude.",
  path: "/guide",
});

export default function GuideIndex() {
  return (
    <div className="min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Navbar />
      <main className="mx-auto max-w-3xl px-6 pt-32 pb-24">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Guide" }]} className="mb-8" />
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Guide</h1>
        <p className="mt-5 text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
          Come ottenere testo, riassunti e appunti da video YouTube e documenti.
        </p>
        <ul className="mt-12 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {guides.map((g) => (
            <li key={g.slug}>
              <Link href={`/guide/${g.slug}`} className="group block py-7">
                <h2 className="text-xl font-semibold tracking-tight group-hover:underline underline-offset-4">{g.title}</h2>
                <p className="mt-2 leading-relaxed text-zinc-600 dark:text-zinc-400">{g.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import Breadcrumb from "@/components/Breadcrumb";
import Footer from "@/components/Footer";
import JsonLd from "@/components/JsonLd";
import Navbar from "@/components/Navbar";
import { guides, type GuideBlock } from "@/lib/guides";
import { faqJsonLd, pageMetadata, SITE_URL } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  if (!g) return {};
  return pageMetadata({ title: g.seoTitle, description: g.description, path: `/guide/${slug}` });
}

function Block({ block }: { block: GuideBlock }) {
  if (typeof block === "string") return <p className="leading-relaxed text-zinc-700 dark:text-zinc-300">{block}</p>;
  if ("steps" in block) {
    return (
      <ol className="list-decimal space-y-2 pl-5 leading-relaxed text-zinc-700 marker:text-zinc-400 dark:text-zinc-300">
        {block.steps.map((s) => <li key={s} className="pl-1.5 [overflow-wrap:anywhere]">{s}</li>)}
      </ol>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-300 dark:border-zinc-700">
            {block.head.map((h) => <th key={h} scope="col" className="py-2.5 pr-5 font-semibold">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 text-zinc-700 dark:divide-zinc-800 dark:text-zinc-300">
          {block.rows.map((row) => (
            <tr key={row[0]}>{row.map((cell) => <td key={cell} className="py-2.5 pr-5 align-top">{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function GuidePage({ params }: Props) {
  const { slug } = await params;
  const g = guides.find((x) => x.slug === slug);
  if (!g) notFound();

  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.title,
    description: g.description,
    inLanguage: "it-IT",
    image: `${SITE_URL}/og-image.png`,
    dateModified: g.updated,
    mainEntityOfPage: `${SITE_URL}/guide/${g.slug}`,
    author: { "@id": `${SITE_URL}/#organization` },
    publisher: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <JsonLd data={article} />
      <JsonLd data={faqJsonLd(g.faqs)} />
      <Navbar />
      <main className="mx-auto max-w-[68ch] px-6 pt-32 pb-24">
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Guide", href: "/guide" }, { label: g.title }]} className="mb-8" />
        <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">{g.title}</h1>
        <p className="mt-6 text-lg leading-relaxed text-zinc-700 dark:text-zinc-300">{g.answer}</p>
        <Link
          href="/chat"
          className="mt-8 inline-flex h-11 items-center rounded-xl bg-zinc-900 px-5 font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          Apri la chat
        </Link>

        {g.sections.map((s) => (
          <section key={s.title} className="mt-12">
            <h2 className="text-2xl font-semibold tracking-tight">{s.title}</h2>
            <div className="mt-5 space-y-5">{s.blocks.map((b, i) => <Block key={i} block={b} />)}</div>
          </section>
        ))}

        <section className="mt-12">
          <h2 className="text-2xl font-semibold tracking-tight">Domande frequenti</h2>
          <dl className="mt-5 space-y-6">
            {g.faqs.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold">{f.q}</dt>
                <dd className="mt-1.5 leading-relaxed text-zinc-700 dark:text-zinc-300">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-12 border-t border-zinc-200 pt-8 dark:border-zinc-800">
          <h2 className="text-lg font-semibold">Continua da qui</h2>
          <ul className="mt-4 space-y-2.5">
            {g.links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="font-medium underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900 dark:decoration-zinc-700 dark:hover:decoration-zinc-100">{l.label}</Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}

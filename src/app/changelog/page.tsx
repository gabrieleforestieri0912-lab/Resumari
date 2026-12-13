import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { docsMono, MONO } from "@/components/docs/mono";
import {
  RELEASES,
  CHANGE_KIND_LABELS,
  CHANGE_KIND_ORDER,
  type Release,
} from "@/lib/changelog";

export const metadata: Metadata = {
  title: "Changelog",
  description:
    "Tutte le modifiche a Resumari, dal più recente: nuove funzioni, miglioramenti e correzioni della web app, dell'estensione Chrome, delle API e del server MCP.",
  alternates: { canonical: "https://resumari.vercel.app/changelog" },
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** `2026-10-21` → Date a mezzogiorno UTC, così il fuso orario non sposta il giorno. */
function parseDay(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

const shortDate = new Intl.DateTimeFormat("it-IT", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const longDate = new Intl.DateTimeFormat("it-IT", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const monthName = new Intl.DateTimeFormat("it-IT", { month: "short", timeZone: "UTC" });

type Chapter = { key: string; label: string; days: number };

/**
 * Divide l'intervallo tra il primo e l'ultimo rilascio in capitoli mensili,
 * come la barra dei capitoli di un video YouTube: la larghezza di ogni
 * capitolo è proporzionale ai giorni di quel mese che cadono nell'intervallo.
 */
function monthChapters(start: Date, end: Date): Chapter[] {
  const chapters: Chapter[] = [];
  let cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1, 12));
  while (cursor <= end) {
    const next = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1, 12));
    const from = Math.max(cursor.getTime(), start.getTime());
    const to = Math.min(next.getTime(), end.getTime() + DAY_MS);
    chapters.push({
      key: cursor.toISOString().slice(0, 7),
      label: monthName.format(cursor),
      days: Math.max(1, Math.round((to - from) / DAY_MS)),
    });
    cursor = next;
  }
  return chapters;
}

function ReleaseScrubber({ releases }: { releases: Release[] }) {
  const latest = parseDay(releases[0].date);
  const first = parseDay(releases[releases.length - 1].date);
  const span = Math.max(DAY_MS, latest.getTime() - first.getTime());
  const chapters = monthChapters(first, latest);
  const totalDays = chapters.reduce((sum, c) => sum + c.days, 0);

  return (
    <nav aria-label="Rilasci sulla linea del tempo" className="mt-12">
      <div className="relative h-6">
        {/* Capitoli: un segmento per mese, separati come i capitoli di YouTube */}
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex gap-0.5" aria-hidden="true">
          {chapters.map((c) => (
            <div
              key={c.key}
              className="h-1 rounded-full bg-zinc-200 dark:bg-zinc-800"
              style={{ width: `${(c.days / totalDays) * 100}%` }}
            />
          ))}
        </div>

        {/* Un segno per rilascio, posizionato per data */}
        <ol className="absolute inset-0">
          {releases.map((r, i) => {
            const left = ((parseDay(r.date).getTime() - first.getTime()) / span) * 100;
            const isLatest = i === 0;
            return (
              <li
                key={r.date}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${left}%` }}
              >
                <a
                  href={`#${r.date}`}
                  title={`${shortDate.format(parseDay(r.date))}: ${r.title}`}
                  className="group flex h-6 w-4 items-center justify-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-zinc-100"
                >
                  <span className="sr-only">
                    {shortDate.format(parseDay(r.date))}: {r.title}
                  </span>
                  {isLatest ? (
                    <span className="block h-3 w-3 rounded-full bg-[#d92d20] ring-4 ring-white dark:bg-[#f97066] dark:ring-zinc-950" />
                  ) : (
                    <span className="block h-2.5 w-0.5 rounded-full bg-zinc-400 transition-colors group-hover:bg-zinc-900 dark:bg-zinc-600 dark:group-hover:bg-zinc-100" />
                  )}
                </a>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="mt-2 flex gap-0.5 text-xs text-zinc-500" aria-hidden="true">
        {chapters.map((c) => (
          <div
            key={c.key}
            className="truncate"
            style={{ width: `${(c.days / totalDays) * 100}%` }}
          >
            {c.days / totalDays > 0.08 ? c.label : ""}
          </div>
        ))}
      </div>
    </nav>
  );
}

function ReleaseEntry({ release, isLatest }: { release: Release; isLatest: boolean }) {
  const day = parseDay(release.date);
  const kinds = CHANGE_KIND_ORDER.filter((k) => release.changes.some((c) => c.kind === k));

  return (
    <li
      id={release.date}
      className="scroll-mt-28 grid gap-3 border-t border-zinc-200 py-10 md:grid-cols-[176px_1fr] md:gap-8 dark:border-zinc-800"
    >
      <div className="md:sticky md:top-28 md:self-start">
        <time
          dateTime={release.date}
          className={`${MONO} text-sm text-zinc-500 dark:text-zinc-400`}
        >
          {shortDate.format(day)}
        </time>
        {isLatest && (
          <p className="mt-1 text-sm text-[#b42318] dark:text-[#f97066]">Ultimo rilascio</p>
        )}
      </div>

      <div className="max-w-[68ch]">
        <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          <a href={`#${release.date}`} className="hover:underline underline-offset-4 decoration-zinc-300 dark:decoration-zinc-700">
            {release.title}
          </a>
        </h2>

        <div className="mt-6 space-y-6">
          {kinds.map((kind) => (
            <section key={kind}>
              <h3 className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                {CHANGE_KIND_LABELS[kind]}
              </h3>
              <ul className="mt-2 space-y-2">
                {release.changes
                  .filter((c) => c.kind === kind)
                  .map((c) => (
                    <li
                      key={c.text}
                      className="relative pl-5 leading-relaxed text-zinc-700 dark:text-zinc-300 before:absolute before:left-0 before:top-[0.7em] before:h-px before:w-2.5 before:bg-zinc-400 dark:before:bg-zinc-600"
                    >
                      {c.text}
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </li>
  );
}

export default function ChangelogPage() {
  const latest = parseDay(RELEASES[0].date);
  const first = parseDay(RELEASES[RELEASES.length - 1].date);

  return (
    <div className={`${docsMono.variable} min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100`}>
      <Navbar />
      <main className="mx-auto max-w-5xl px-6 pt-32 pb-24 md:px-8 md:pt-40">
        <header className="max-w-[60ch]">
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Changelog</h1>
          <p className="mt-4 text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
            Cosa è cambiato in Resumari: web app, estensione Chrome, API e server MCP.{" "}
            {RELEASES.length} rilasci dal {longDate.format(first)} al {longDate.format(latest)},
            il più recente in alto.
          </p>
          <p className="mt-4 text-zinc-600 dark:text-zinc-400">
            Per imparare a usare le funzioni descritte qui c’è la{" "}
            <Link
              href="/docs"
              className="font-medium text-zinc-900 underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900 dark:text-zinc-100 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
            >
              documentazione
            </Link>
          </p>
        </header>

        <ReleaseScrubber releases={RELEASES} />

        <ol className="mt-12">
          {RELEASES.map((r, i) => (
            <ReleaseEntry key={r.date} release={r} isLatest={i === 0} />
          ))}
        </ol>
      </main>
      <Footer />
    </div>
  );
}

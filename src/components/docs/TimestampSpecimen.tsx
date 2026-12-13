import { Video } from "lucide-react";
import { MONO } from "./mono";

/**
 * Esempio statico di risposta con timestamp, in apertura di /docs.
 * Mostra la cosa che distingue Resumari: ogni timestamp della risposta
 * corrisponde a un punto preciso della barra del video.
 */

const DURATION = 18 * 60 + 40; // 18:40

const MARKS = [
  { time: 3 * 60 + 12, label: "03:12" },
  { time: 7 * 60 + 45, label: "07:45" },
  { time: 14 * 60 + 20, label: "14:20" },
];

/** Il punto in cui si trova il player nell'esempio: il secondo timestamp. */
const PLAYING = MARKS[1];

function pct(seconds: number) {
  return `${(seconds / DURATION) * 100}%`;
}

function Timecode({ label, active = false }: { label: string; active?: boolean }) {
  return (
    <span
      className={`${MONO} inline-flex items-center gap-1 rounded-md px-1.5 py-px align-baseline text-[0.85em] text-[#b42318] dark:text-[#f97066] ${
        active ? "bg-red-50 ring-1 ring-red-200 dark:bg-red-500/10 dark:ring-red-500/30" : "bg-zinc-100 dark:bg-zinc-800"
      }`}
    >
      <Video size={13} strokeWidth={1.75} aria-hidden="true" />
      {label}
    </span>
  );
}

export default function TimestampSpecimen() {
  return (
    <figure className="w-full">
      <div className="rounded-2xl border border-zinc-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-12px_rgba(0,0,0,0.12)] dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-none">
        {/* Video */}
        <div className="flex items-center gap-3 border-b border-zinc-200 p-4 dark:border-zinc-800">
          <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-zinc-800">
            <div className="absolute inset-0 bg-[linear-gradient(135deg,#3f3f46,#18181b)]" />
            <span
              className={`${MONO} absolute right-1 bottom-1 rounded bg-black/80 px-1 text-[11px] leading-4 text-white`}
            >
              18:40
            </span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Come preparare un esame in 30 giorni
            </p>
            <p className="mt-0.5 text-sm text-zinc-500">Metodo di studio</p>
          </div>
        </div>

        {/* Conversazione */}
        <div className="space-y-4 p-4 text-sm leading-relaxed">
          <div>
            <p className="text-xs text-zinc-500">Tu</p>
            <p className="mt-1 text-zinc-900 dark:text-zinc-100">Come consiglia di ripassare?</p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Resumari</p>
            <p className="mt-1 text-zinc-700 dark:text-zinc-300">
              In tre fasi: ripasso attivo con domande invece della rilettura{" "}
              <Timecode label={MARKS[0].label} />, sessioni distanziate da intervalli sempre più
              lunghi <Timecode label={MARKS[1].label} active />, e una simulazione d’esame
              nell’ultima settimana <Timecode label={MARKS[2].label} />.
            </p>
          </div>
        </div>

        {/* Barra del video: i segni coincidono con i timestamp della risposta */}
        <div className="px-4 pt-1 pb-4" aria-hidden="true">
          <div className="relative h-4">
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-zinc-200 dark:bg-zinc-700" />
            <div
              className="absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-full bg-[#d92d20] dark:bg-[#f97066]"
              style={{ width: pct(PLAYING.time) }}
            />
            {MARKS.map((m) => (
              <span
                key={m.label}
                className="absolute top-1/2 h-2.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-900 dark:bg-zinc-100"
                style={{ left: pct(m.time) }}
              />
            ))}
            <span
              className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#d92d20] ring-2 ring-white dark:bg-[#f97066] dark:ring-zinc-900"
              style={{ left: pct(PLAYING.time) }}
            />
          </div>
          <div className={`${MONO} relative mt-1 h-4 text-[11px] text-zinc-500`}>
            {MARKS.map((m) => (
              <span key={m.label} className="absolute -translate-x-1/2" style={{ left: pct(m.time) }}>
                {m.label}
              </span>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-sm leading-relaxed text-zinc-500">
        Ogni timestamp porta il video a quel punto. Prima di mostrarlo, Resumari lo confronta con
        la trascrizione e lo toglie se la frase non c’è.
      </figcaption>
    </figure>
  );
}

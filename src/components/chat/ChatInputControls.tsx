"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  CircleHelp,
  Cloud,
  Cpu,
  FileAudio,
  Gauge,
  Languages,
  Layers,
  Lightbulb,
  ListChecks,
  ListOrdered,
  Quote,
  Share2,
  Wand2,
} from "lucide-react";
import { CHAT_TOOLS, type ChatTool } from "@/lib/chat-tools";
import {
  AI_EFFORTS,
  AI_EFFORT_ORDER,
  isLocalModelReady,
  type AiEffort,
  type AiPreferences,
} from "@/lib/ai-preferences";
import { getCreditsUsage } from "@/lib/plans";

const TOOL_ICONS: Record<ChatTool["icon"], React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  transcript: FileAudio,
  summary: Wand2,
  keypoints: ListChecks,
  chapters: ListOrdered,
  quotes: Quote,
  simple: Lightbulb,
  quiz: CircleHelp,
  flashcards: Layers,
  actions: CheckSquare,
  social: Share2,
  translate: Languages,
};

/**
 * Scorciatoie: ogni pulsante inserisce una richiesta pronta nel campo.
 * Su telefono una riga che scorre col dito, da tablet in su tutte visibili.
 */
export function ChatToolChips({ onPick, disabled }: { onPick: (prompt: string) => void; disabled?: boolean }) {
  return (
    <div
      role="toolbar"
      aria-label="Strumenti rapidi"
      className="scrollbar-none -mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible"
    >
      {CHAT_TOOLS.map((tool) => {
        const Icon = TOOL_ICONS[tool.icon];
        return (
          <button
            key={tool.id}
            type="button"
            onClick={() => onPick(tool.prompt)}
            disabled={disabled}
            title={tool.hint}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 transition-colors hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-purple-500 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <Icon size={13} strokeWidth={1.75} />
            {tool.label}
          </button>
        );
      })}
    </div>
  );
}

const selectClass =
  "h-8 cursor-pointer appearance-none rounded-lg border border-gray-200 bg-white pl-7 pr-6 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-purple-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 bg-[length:12px] bg-[right_6px_center] bg-no-repeat bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")]";

const CONFIGURE_LOCAL = "__configure_local__";

/** Impegno della risposta e modello (Resumari o locale), accanto al campo di testo. */
export function AiPreferencePickers({
  prefs,
  onChange,
}: {
  prefs: AiPreferences;
  onChange: (next: AiPreferences) => void;
}) {
  const router = useRouter();
  const localReady = isLocalModelReady({ ...prefs, provider: "local" });

  return (
    <div className="flex items-center gap-1.5">
      <label className="relative" title="Quanto deve ragionare l'AI e quanto dettagliata deve essere la risposta">
        <span className="sr-only">Impegno dell’AI</span>
        <Gauge size={13} strokeWidth={1.75} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
        <select
          value={prefs.effort}
          onChange={(e) => onChange({ ...prefs, effort: e.target.value as AiEffort })}
          className={selectClass}
        >
          {AI_EFFORT_ORDER.map((key) => (
            <option key={key} value={key}>
              {AI_EFFORTS[key].label}
            </option>
          ))}
        </select>
      </label>

      <label className="relative" title="Modello che genera le risposte">
        <span className="sr-only">Modello AI</span>
        {prefs.provider === "local" ? (
          <Cpu size={13} strokeWidth={1.75} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
        ) : (
          <Cloud size={13} strokeWidth={1.75} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
        )}
        <select
          value={prefs.provider === "local" && localReady ? "local" : "cloud"}
          onChange={(e) => {
            if (e.target.value === CONFIGURE_LOCAL) {
              router.push("/settings#modello-ai");
              return;
            }
            onChange({ ...prefs, provider: e.target.value === "local" ? "local" : "cloud" });
          }}
          className={`${selectClass} max-w-[11rem] truncate`}
        >
          <option value="cloud">Resumari</option>
          {localReady && <option value="local">Locale: {prefs.local.model}</option>}
          <option value={CONFIGURE_LOCAL}>{localReady ? "Cambia modello locale…" : "Configura modello locale…"}</option>
        </select>
      </label>
    </div>
  );
}

/**
 * Barra dei crediti sotto il campo di testo: quanto del pool mensile è stato
 * usato. Con il modello locale le risposte non consumano crediti.
 */
export function CreditsMeter({
  user,
  usingLocalModel,
}: {
  user: { credits?: number | null; plan?: string | null } | null;
  usingLocalModel: boolean;
}) {
  if (!user) return null;
  const usage = getCreditsUsage(user);
  const percent = usage.limit > 0 ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;
  const level = usage.exhausted ? "exhausted" : percent >= 80 ? "low" : "ok";
  const barColor =
    level === "exhausted" ? "bg-red-500" : level === "low" ? "bg-amber-500" : "bg-gray-900 dark:bg-zinc-200";
  const format = new Intl.NumberFormat("it-IT");

  return (
    <div className="mt-2 flex items-center gap-3 text-[11px] text-gray-500 dark:text-zinc-400">
      <div
        role="meter"
        aria-label="Crediti usati questo mese"
        aria-valuemin={0}
        aria-valuemax={usage.limit}
        aria-valuenow={usage.used}
        className="h-1 w-24 shrink-0 overflow-hidden rounded-full bg-gray-200 dark:bg-zinc-800"
      >
        <div className={`h-full rounded-full transition-[width] duration-300 ${barColor}`} style={{ width: `${percent}%` }} />
      </div>
      <p className="min-w-0 truncate tabular-nums">
        {format.format(usage.used)} di {format.format(usage.limit)} crediti usati, piano {usage.planName}
        {usingLocalModel && ": il modello locale non ne consuma"}
      </p>
      {level !== "ok" && !usingLocalModel && (
        <Link
          href="/#pricing"
          className={`ml-auto shrink-0 font-medium underline underline-offset-2 ${
            level === "exhausted" ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-400"
          }`}
        >
          {level === "exhausted" ? "Crediti finiti: aggiorna il piano" : "Quasi finiti: aggiorna il piano"}
        </Link>
      )}
    </div>
  );
}

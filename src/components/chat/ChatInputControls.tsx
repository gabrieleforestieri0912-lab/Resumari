"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  CircleHelp,
  Cloud,
  Cpu,
  FileAudio,
  FileText,
  Gauge,
  Languages,
  Layers,
  Lightbulb,
  ListChecks,
  ListOrdered,
  Quote,
  Share2,
  Sparkles,
  Video,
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

const menuItemClass =
  "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-gray-700 transition-colors hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-purple-500 disabled:opacity-50 dark:text-zinc-200 dark:hover:bg-zinc-800";

/**
 * Tutto ciò che sta attorno al campo di testo in un solo menu: strumenti pronti,
 * domande suggerite e nuova chat. Strumenti e domande riempiono il campo.
 */
export function ChatToolsMenu({
  suggestions,
  disabled,
  onPick,
  onNewVideoChat,
  onNewDocChat,
}: {
  suggestions: string[];
  disabled?: boolean;
  onPick: (prompt: string) => void;
  onNewVideoChat: () => void;
  onNewDocChat: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    // Senza `relative`: il menu si allinea al campo intero, non al pulsante.
    <div ref={rootRef} className="shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Strumenti"
        title="Strumenti, domande suggerite e nuova chat"
        className={`flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-purple-500 ${
          open
            ? "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300"
            : "text-gray-600 hover:bg-gray-200/70 dark:text-zinc-300 dark:hover:bg-zinc-700"
        }`}
      >
        <Sparkles size={15} strokeWidth={1.75} />
        <span className="hidden sm:inline">Strumenti</span>
      </button>

      {open && (
        <div className="absolute bottom-full left-0 z-20 mb-2 max-h-[55vh] w-full max-w-md overflow-y-auto rounded-2xl border border-gray-200 bg-white p-2 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
          <div className="grid grid-cols-2 gap-0.5">
            {CHAT_TOOLS.map((tool) => {
              const Icon = TOOL_ICONS[tool.icon];
              return (
                <button key={tool.id} type="button" disabled={disabled} title={tool.hint} onClick={run(() => onPick(tool.prompt))} className={menuItemClass}>
                  <Icon size={14} strokeWidth={1.75} />
                  {tool.label}
                </button>
              );
            })}
          </div>
          {suggestions.length > 0 && (
            <div className="mt-1.5 border-t border-gray-100 pt-1.5 dark:border-zinc-800">
              <p className="px-2.5 py-1 text-[11px] text-gray-500 dark:text-zinc-400">Domande suggerite</p>
              {suggestions.map((question) => (
                <button key={question} type="button" onClick={run(() => onPick(question))} className={menuItemClass}>
                  {question}
                </button>
              ))}
            </div>
          )}
          <div className="mt-1.5 grid grid-cols-2 gap-0.5 border-t border-gray-100 pt-1.5 dark:border-zinc-800">
            <button type="button" onClick={run(onNewVideoChat)} className={menuItemClass}>
              <Video size={14} strokeWidth={1.75} />
              Nuova chat video
            </button>
            <button type="button" onClick={run(onNewDocChat)} className={menuItemClass}>
              <FileText size={14} strokeWidth={1.75} />
              Nuova chat documenti
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const selectClass =
  "h-8 cursor-pointer appearance-none rounded-lg bg-transparent pl-7 pr-6 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-200/70 focus-visible:outline-2 focus-visible:outline-purple-500 dark:text-zinc-300 dark:hover:bg-zinc-700 [&>option]:bg-white dark:[&>option]:bg-zinc-900 bg-[length:12px] bg-[right_6px_center] bg-no-repeat bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")]";

const CONFIGURE_LOCAL = "__configure_local__";

/** Impegno della risposta e modello (Resumari o locale), dentro il campo di testo. */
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
    <div className="flex min-w-0 items-center gap-0.5">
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
          className={`${selectClass} max-w-[11rem] truncate max-sm:w-8 max-sm:bg-none max-sm:px-0 max-sm:text-transparent`}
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
 * Crediti del mese usati, dentro il campo di testo. Con il modello locale le
 * risposte non consumano crediti.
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
  const count = `${format.format(usage.used)}/${format.format(usage.limit)}`;
  const description = `${format.format(usage.used)} di ${format.format(usage.limit)} crediti usati, piano ${usage.planName}${
    usingLocalModel ? ": il modello locale non ne consuma" : ""
  }`;

  return (
    <div className="ml-auto flex shrink-0 items-center gap-2 px-1 text-[11px] text-gray-500 dark:text-zinc-400" title={description}>
      <div
        role="meter"
        aria-label="Crediti usati questo mese"
        aria-valuemin={0}
        aria-valuemax={usage.limit}
        aria-valuenow={usage.used}
        aria-valuetext={description}
        className="hidden h-1 w-12 overflow-hidden rounded-full bg-gray-200 sm:block dark:bg-zinc-700"
      >
        <div className={`h-full rounded-full transition-[width] duration-300 ${barColor}`} style={{ width: `${percent}%` }} />
      </div>
      {level === "ok" || usingLocalModel ? (
        <span className="tabular-nums">
          {count}
          <span className="hidden sm:inline"> crediti</span>
        </span>
      ) : (
        <Link
          href="/#pricing"
          className={`font-medium tabular-nums underline underline-offset-2 ${
            level === "exhausted" ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-400"
          }`}
        >
          {level === "exhausted" ? "Crediti finiti" : count}
        </Link>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Cloud, Cpu, Loader2, Plug } from "lucide-react";
import { useAiPreferences } from "@/components/chat/useAiPreferences";
import {
  AI_EFFORTS,
  AI_EFFORT_ORDER,
  LOCAL_MODEL_PRESETS,
  normalizeBaseUrl,
  type AiPreferences,
} from "@/lib/ai-preferences";
import { listLocalModels } from "@/lib/local-model";

type Status = { type: "success" | "error"; text: string } | null;

const inputClass =
  "w-full rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-gray-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-300";

/**
 * Impostazioni → Modello AI: impegno predefinito e modello locale.
 * Tutto resta nel browser dell'utente: indirizzo, modello e chiave del
 * modello locale non vengono mai inviati ai server di Resumari.
 */
export default function AiModelSection() {
  const [prefs, setPrefs] = useAiPreferences();
  const [draft, setDraft] = useState<AiPreferences>(prefs);
  const [models, setModels] = useState<string[]>([]);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [origin, setOrigin] = useState("https://resumari.vercel.app");

  useEffect(() => setDraft(prefs), [prefs]);
  useEffect(() => setOrigin(window.location.origin), []);

  const baseUrlValid = normalizeBaseUrl(draft.local.baseUrl) !== null;
  const localIncomplete = draft.provider === "local" && (!baseUrlValid || !draft.local.model.trim());
  const dirty = JSON.stringify(draft) !== JSON.stringify(prefs);

  const testConnection = async () => {
    setTesting(true);
    setStatus(null);
    try {
      const found = await listLocalModels(draft.local);
      setModels(found);
      setStatus({
        type: "success",
        text: found.length
          ? `Connesso: ${found.length} ${found.length === 1 ? "modello installato" : "modelli installati"}.`
          : "Connesso, ma non risulta nessun modello installato.",
      });
      if (!draft.local.model && found[0]) setDraft({ ...draft, local: { ...draft.local, model: found[0] } });
    } catch (e) {
      setStatus({ type: "error", text: e instanceof Error ? e.message : "Connessione non riuscita." });
    } finally {
      setTesting(false);
    }
  };

  const save = () => {
    setPrefs(draft);
    setStatus({ type: "success", text: "Preferenze salvate. La chat le usa dal prossimo messaggio." });
  };

  return (
    <div id="modello-ai" className="scroll-mt-24">
      <h2 className="text-xs font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest mb-4">Modello AI</h2>
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 divide-y divide-gray-100 dark:divide-zinc-800">
        {/* Impegno */}
        <fieldset className="p-5">
          <legend className="font-bold text-gray-900 dark:text-zinc-100 text-sm">Impegno predefinito</legend>
          <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
            Quanto deve ragionare l’AI e quanto dettagliate devono essere le risposte. Puoi cambiarlo
            anche dalla chat, per ogni domanda.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {AI_EFFORT_ORDER.map((key) => {
              const active = draft.effort === key;
              return (
                <label
                  key={key}
                  className={`cursor-pointer rounded-xl border px-3 py-2.5 transition-colors ${
                    active
                      ? "border-gray-900 bg-gray-50 dark:border-zinc-200 dark:bg-zinc-800"
                      : "border-gray-200 hover:bg-gray-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  }`}
                >
                  <input
                    type="radio"
                    name="effort"
                    value={key}
                    checked={active}
                    onChange={() => setDraft({ ...draft, effort: key })}
                    className="sr-only"
                  />
                  <span className="block text-sm font-bold text-gray-900 dark:text-zinc-100">{AI_EFFORTS[key].label}</span>
                  <span className="block text-xs text-gray-500 dark:text-zinc-400">{AI_EFFORTS[key].description}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* Modello */}
        <fieldset className="p-5">
          <legend className="font-bold text-gray-900 dark:text-zinc-100 text-sm">Modello</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {(
              [
                { value: "cloud", icon: Cloud, title: "Resumari", text: "Il modello dei nostri server. Ogni messaggio usa 1 credito." },
                { value: "local", icon: Cpu, title: "Modello locale", text: "Ollama, LM Studio o un altro server sul tuo computer. Non usa crediti." },
              ] as const
            ).map(({ value, icon: Icon, title, text }) => {
              const active = draft.provider === value;
              return (
                <label
                  key={value}
                  className={`flex cursor-pointer gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                    active
                      ? "border-gray-900 bg-gray-50 dark:border-zinc-200 dark:bg-zinc-800"
                      : "border-gray-200 hover:bg-gray-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  }`}
                >
                  <input
                    type="radio"
                    name="provider"
                    value={value}
                    checked={active}
                    onChange={() => setDraft({ ...draft, provider: value })}
                    className="sr-only"
                  />
                  <Icon size={18} className="mt-0.5 shrink-0 text-gray-500 dark:text-zinc-400" />
                  <span>
                    <span className="block text-sm font-bold text-gray-900 dark:text-zinc-100">{title}</span>
                    <span className="block text-xs text-gray-500 dark:text-zinc-400">{text}</span>
                  </span>
                </label>
              );
            })}
          </div>

          {draft.provider === "local" && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {LOCAL_MODEL_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDraft({ ...draft, local: { ...draft.local, baseUrl: preset.baseUrl } })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                      normalizeBaseUrl(draft.local.baseUrl) === preset.baseUrl
                        ? "border-gray-900 text-gray-900 dark:border-zinc-200 dark:text-zinc-100"
                        : "border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <label className="block">
                <span className="text-xs font-bold text-gray-700 dark:text-zinc-300">Indirizzo del server</span>
                <input
                  type="url"
                  value={draft.local.baseUrl}
                  onChange={(e) => setDraft({ ...draft, local: { ...draft.local, baseUrl: e.target.value } })}
                  placeholder="http://localhost:11434/v1"
                  className={`${inputClass} mt-1 font-mono`}
                  spellCheck={false}
                />
                {!baseUrlValid && <span className="mt-1 block text-xs text-red-600">Inserisci un indirizzo http:// o https://</span>}
              </label>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <label className="block flex-1">
                  <span className="text-xs font-bold text-gray-700 dark:text-zinc-300">Modello</span>
                  <input
                    type="text"
                    list="local-models"
                    value={draft.local.model}
                    onChange={(e) => setDraft({ ...draft, local: { ...draft.local, model: e.target.value } })}
                    placeholder="es. llama3.1, qwen2.5, mistral"
                    className={`${inputClass} mt-1 font-mono`}
                    spellCheck={false}
                  />
                  <datalist id="local-models">
                    {models.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </label>
                <button
                  type="button"
                  onClick={testConnection}
                  disabled={testing || !baseUrlValid}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-200 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
                >
                  {testing ? <Loader2 size={16} className="animate-spin" /> : <Plug size={16} />}
                  Prova connessione
                </button>
              </div>

              <label className="block">
                <span className="text-xs font-bold text-gray-700 dark:text-zinc-300">Chiave API (facoltativa)</span>
                <input
                  type="password"
                  value={draft.local.apiKey || ""}
                  onChange={(e) => setDraft({ ...draft, local: { ...draft.local, apiKey: e.target.value || undefined } })}
                  placeholder="Solo se il tuo server la richiede"
                  autoComplete="off"
                  className={`${inputClass} mt-1`}
                />
              </label>

              <div className="rounded-xl bg-gray-50 dark:bg-zinc-800/60 p-3 text-xs leading-relaxed text-gray-600 dark:text-zinc-400">
                <p className="font-bold text-gray-700 dark:text-zinc-300">Come collegarlo</p>
                <p className="mt-1">
                  Il browser chiama il modello direttamente sul tuo computer, quindi il server deve
                  accettare richieste da questo sito.
                </p>
                <p className="mt-2">
                  <strong>Ollama</strong>: avvialo con{" "}
                  <code className="rounded bg-white dark:bg-zinc-900 px-1 py-0.5 font-mono text-[11px]">OLLAMA_ORIGINS={origin} ollama serve</code>
                </p>
                <p className="mt-1">
                  <strong>LM Studio</strong>: nella scheda Developer avvia il server e attiva “Enable CORS”.
                </p>
                <p className="mt-2">
                  Indirizzo, modello e chiave restano in questo browser: Resumari prepara il contesto
                  del video, la risposta la genera il tuo computer.
                </p>
              </div>
            </div>
          )}
        </fieldset>

        <div className="flex flex-wrap items-center gap-3 p-5">
          <button
            type="button"
            onClick={save}
            disabled={!dirty || localIncomplete}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-gray-900 text-white dark:bg-white dark:text-zinc-900 hover:bg-gray-700 dark:hover:bg-zinc-200 transition-colors disabled:opacity-40"
          >
            Salva preferenze
          </button>
          {localIncomplete && (
            <span className="text-xs text-gray-500 dark:text-zinc-400">Per il modello locale servono indirizzo e nome del modello.</span>
          )}
          {status && (
            <span
              role="status"
              className={`flex items-start gap-1.5 text-xs ${status.type === "success" ? "text-green-700 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
            >
              {status.type === "success" ? <CheckCircle2 size={14} className="mt-px shrink-0" /> : <AlertCircle size={14} className="mt-px shrink-0" />}
              {status.text}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

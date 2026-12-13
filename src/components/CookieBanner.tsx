"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { OPEN_CONSENT_EVENT, readConsent, saveConsent } from "@/lib/consent";

/**
 * Banner dei cookie. Compare finché l'utente non sceglie; "Rifiuta" e
 * "Accetta" hanno lo stesso peso, e chiudere il banner equivale a rifiutare.
 * Si riapre dal link "Preferenze cookie" nel footer.
 */
export default function CookieBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Solo dopo il montaggio: la scelta vive nel localStorage, non sul server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!readConsent()) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, []);

  if (!open) return null;

  const choose = (analytics: boolean) => {
    saveConsent(analytics);
    setOpen(false);
  };

  const button =
    "h-10 flex-1 rounded-xl px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 dark:focus-visible:outline-zinc-100";

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-banner-title"
      className="fixed inset-x-3 bottom-3 z-[60] sm:inset-x-auto sm:left-4 sm:bottom-4 sm:w-[400px] motion-safe:animate-[cookie-in_200ms_ease-out]"
    >
      <div className="relative rounded-2xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-12px_rgba(0,0,0,0.18)] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:shadow-none">
        <button
          type="button"
          onClick={() => choose(false)}
          aria-label="Chiudi e continua senza consenso"
          className="absolute right-3 top-3 rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <X size={16} strokeWidth={1.75} />
        </button>
        <p id="cookie-banner-title" className="pr-8 text-sm font-semibold">
          Cookie e privacy
        </p>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Usiamo l’archiviazione del browser per tenerti collegato e ricordare le tue preferenze:
          serve al funzionamento del sito. Con il tuo consenso misuriamo anche, in forma anonima,
          visite e velocità delle pagine.{" "}
          <Link
            href="/privacy#cookie"
            className="font-medium text-zinc-900 underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900 dark:text-zinc-100 dark:decoration-zinc-600 dark:hover:decoration-zinc-100"
          >
            Informativa
          </Link>
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => choose(false)}
            className={`${button} border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800`}
          >
            Rifiuta
          </button>
          <button
            type="button"
            onClick={() => choose(true)}
            className={`${button} border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800`}
          >
            Accetta
          </button>
        </div>
      </div>
    </div>
  );
}

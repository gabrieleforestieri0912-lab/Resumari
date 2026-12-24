"use client";

import { useEffect, useState } from "react";

type Subscription = { active: boolean; cancelAtPeriodEnd?: boolean; periodEnd?: number | null };

/** Rinnovo e disdetta dell'abbonamento. Non mostra nulla senza abbonamento. */
export default function SubscriptionSection({ locale }: { locale: string }) {
  const it = locale === "it";
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const call = async (cancel?: boolean) => {
    const token = localStorage.getItem("token");
    const response = await fetch("/api/subscription", {
      method: cancel === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
      ...(cancel !== undefined && { body: JSON.stringify({ cancel }) }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message);
    setSubscription(data);
  };

  useEffect(() => {
    call().catch(() => setError(it ? "Stato dell'abbonamento non disponibile. Ricarica la pagina." : "Subscription status unavailable. Reload the page."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = async (cancel: boolean) => {
    setSaving(true);
    setError("");
    try {
      await call(cancel);
      setConfirming(false);
    } catch (err) {
      setError((err instanceof Error && err.message) || (it ? "Errore di rete. Riprova." : "Network error. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const date = subscription?.periodEnd
    ? new Date(subscription.periodEnd * 1000).toLocaleDateString(it ? "it-IT" : "en-GB", { day: "numeric", month: "long", year: "numeric" })
    : null;
  const button = "px-4 py-2 rounded-xl text-xs font-bold border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50";

  if (!subscription?.active && !error) return null;

  return (
    <div className="mt-4 pt-4 border-t border-gray-100 dark:border-zinc-800 space-y-3">
      {error && <p role="alert" className="text-xs font-bold text-red-600 dark:text-red-400">{error}</p>}
      {subscription?.active && (
        <>
          <p className="text-xs text-gray-500 dark:text-zinc-400">
            {subscription.cancelAtPeriodEnd
              ? it ? `Abbonamento disdetto: resta attivo fino al ${date ?? "termine del periodo pagato"}.` : `Subscription cancelled: active until ${date ?? "the end of the paid period"}.`
              : it ? `Prossimo rinnovo: ${date ?? "a fine periodo"}.` : `Next renewal: ${date ?? "at the end of the period"}.`}
          </p>
          {subscription.cancelAtPeriodEnd ? (
            <button type="button" disabled={saving} onClick={() => change(false)} className={button}>
              {it ? "Riattiva il rinnovo" : "Resume renewal"}
            </button>
          ) : confirming ? (
            <div className="space-y-3">
              <p className="text-xs font-bold text-gray-700 dark:text-zinc-300">
                {it ? "Non ci saranno altri addebiti e il piano resta attivo fino a fine periodo. Confermi?" : "You won't be charged again and the plan stays active until the period ends. Confirm?"}
              </p>
              <div className="flex gap-3">
                <button type="button" disabled={saving} onClick={() => setConfirming(false)} className={button}>
                  {it ? "Mantieni il piano" : "Keep the plan"}
                </button>
                <button type="button" disabled={saving} onClick={() => change(true)} className={`${button} text-red-600 dark:text-red-400`}>
                  {it ? "Conferma disdetta" : "Confirm cancellation"}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className={button}>
              {it ? "Disdici abbonamento" : "Cancel subscription"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

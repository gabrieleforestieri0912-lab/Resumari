"use client";

import { useEffect, useState } from "react";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { CONSENT_CHANGE_EVENT, readConsent, type Consent } from "@/lib/consent";

/**
 * Vercel Web Analytics e Speed Insights, montati solo dopo un "Accetta" nel
 * banner dei cookie. Se il consenso viene revocato smettono di essere
 * montati dalla navigazione successiva.
 */
export default function ConsentedAnalytics() {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAllowed(readConsent()?.analytics === true);
    const onChange = (e: Event) => setAllowed((e as CustomEvent<Consent>).detail?.analytics === true);
    window.addEventListener(CONSENT_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, onChange);
  }, []);

  if (!allowed) return null;
  return (
    <>
      <SpeedInsights />
      <Analytics />
    </>
  );
}

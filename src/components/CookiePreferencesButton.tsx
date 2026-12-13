"use client";

import { openConsentPreferences } from "@/lib/consent";

/** Link del footer che riapre il banner dei cookie per cambiare la scelta. */
export default function CookiePreferencesButton({ className = "" }: { className?: string }) {
  return (
    <button type="button" onClick={openConsentPreferences} className={className}>
      Preferenze cookie
    </button>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AI_PREFERENCES_EVENT,
  AI_PREFERENCES_KEY,
  DEFAULT_AI_PREFERENCES,
  readAiPreferences,
  saveAiPreferences,
  type AiPreferences,
} from "@/lib/ai-preferences";

/**
 * Preferenze AI condivise tra chat e Impostazioni, sempre allineate: una
 * modifica in una scheda o in un componente arriva subito agli altri.
 */
export function useAiPreferences(): [AiPreferences, (next: AiPreferences) => void] {
  const [prefs, setPrefs] = useState<AiPreferences>(DEFAULT_AI_PREFERENCES);

  useEffect(() => {
    // Le preferenze vivono nel localStorage: si leggono dopo il montaggio.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPrefs(readAiPreferences());
    const onChange = (e: Event) => setPrefs((e as CustomEvent<AiPreferences>).detail ?? readAiPreferences());
    const onStorage = (e: StorageEvent) => {
      if (e.key === AI_PREFERENCES_KEY) setPrefs(readAiPreferences());
    };
    window.addEventListener(AI_PREFERENCES_EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(AI_PREFERENCES_EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const update = useCallback((next: AiPreferences) => setPrefs(saveAiPreferences(next)), []);
  return [prefs, update];
}

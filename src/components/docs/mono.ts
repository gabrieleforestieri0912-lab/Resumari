import { JetBrains_Mono } from "next/font/google";

/**
 * Monospace di /docs e /changelog: timecode, date ed esempi di codice.
 * Caricato solo da queste pagine, non dal layout globale.
 */
export const docsMono = JetBrains_Mono({
  variable: "--font-docs-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

/** Classe Tailwind che applica il font mono delle pagine di documentazione. */
export const MONO = "font-[family-name:var(--font-docs-mono)] tabular-nums";

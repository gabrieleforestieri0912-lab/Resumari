"use client";

import { useState, useCallback } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ToolExtraSections from "@/components/tools/ToolExtraSections";
import Breadcrumb from "@/components/Breadcrumb";
import { toolsExtra } from "@/lib/tools-extra";
import { FileText, Copy, Check, ArrowRightLeft } from "lucide-react";

import { convertSubtitles, type SubtitleFormat } from "@/lib/tools/subtitles";

type Format = SubtitleFormat;

export default function SubtitleConverterPage() {
  const [input, setInput] = useState("");
  const [from, setFrom] = useState<Format>("srt");
  const [to, setTo] = useState<Format>("vtt");
  const [output, setOutput] = useState("");
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState("");

  const convert = useCallback(() => {
    if (!input.trim()) return;
    if (from === to || from === "txt") {
      // Il testo normale non ha tempi: non c'è niente da convertire (un
      // avviso sotto lo spiega).
      setOutput(input);
      setNote("");
      return;
    }
    const result = convertSubtitles(input, to);
    setOutput(result.output);
    setNote(
      result.cues === 0
        ? "Nessuna didascalia riconosciuta: controlla che ogni blocco abbia la riga dei tempi (00:00:01,000 --> 00:00:04,000)."
        : result.skipped > 0
          ? `${result.cues} didascalie convertite, ${result.skipped} blocchi saltati perché senza tempi validi.`
          : `${result.cues} didascalie convertite.`,
    );
  }, [input, from, to]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 bg-[radial-gradient(#e5e7eb_0.5px,transparent_0.5px)] dark:bg-[radial-gradient(#27272a_0.5px,transparent_0.5px)] bg-[length:24px_24px]">
      <Navbar />
      <main className="pt-32 pb-24 px-6">
        <div className="max-w-4xl mx-auto">
          <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Strumenti", href: "/tools" }, { label: toolsExtra["subtitle-converter"].name }]} className="mb-6" />
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-50 dark:bg-purple-950/40 border border-purple-200 text-purple-700 dark:text-purple-300 text-xs font-bold uppercase tracking-wider mb-6">
              Strumento
            </div>
            <h1 className="text-3xl md:text-4xl font-black text-gray-900 dark:text-zinc-100 mb-4">
              {toolsExtra["subtitle-converter"].name}
            </h1>
            <p className="text-gray-500 dark:text-zinc-400">
              Converti tra formati SRT, VTT e testo semplice all&apos;istante.
              Incolla, converti, copia.
            </p>
          </div>

          <div className="flex items-center justify-center gap-4 mb-8">
            <select
              value={from}
              onChange={(e) => setFrom(e.target.value as Format)}
              className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-zinc-700 font-bold text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200"
            >
              <option value="srt">SRT</option>
              <option value="vtt">VTT</option>
              <option value="txt">Testo normale</option>
            </select>
            <ArrowRightLeft className="text-gray-400 dark:text-zinc-500" size={24} />
            <select
              value={to}
              onChange={(e) => setTo(e.target.value as Format)}
              className="px-4 py-2.5 rounded-xl border border-gray-300 dark:border-zinc-700 font-bold text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-200"
            >
              <option value="vtt">VTT</option>
              <option value="srt">SRT</option>
              <option value="txt">Testo normale</option>
            </select>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label className="block text-sm font-bold text-gray-700 dark:text-zinc-300 mb-2">
                Input
              </label>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Incolla il contenuto ${from.toUpperCase()} qui...`}
                rows={12}
                className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-zinc-700 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 outline-none transition-all text-sm font-mono resize-y"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-bold text-gray-700 dark:text-zinc-300">
                  Output
                </label>
                {output && (
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1 text-sm font-semibold text-purple-600 hover:text-purple-800 transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check size={16} /> Copiato
                      </>
                    ) : (
                      <>
                        <Copy size={16} /> Copia
                      </>
                    )}
                  </button>
                )}
              </div>
              <textarea
                value={output}
                readOnly
                rows={12}
                placeholder="Il risultato convertito apparirà qui..."
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800 text-sm font-mono resize-y"
              />
            </div>
          </div>

          <div className="mt-6 text-center">
            {from === "txt" && to !== "txt" && (
              <p className="text-xs text-gray-400 dark:text-zinc-500 font-medium mb-2">
                Il testo semplice non contiene timestamp: il contenuto verrà
                copiato invariato. Incolla SRT o VTT per una conversione reale.
              </p>
            )}
            {note && (
              <p role="status" className="text-xs text-gray-500 dark:text-zinc-400 font-medium mb-2">
                {note}
              </p>
            )}
            <button
              onClick={convert}
              className="px-8 py-3 bg-linear-to-r from-purple-600 to-red-600 text-white font-bold rounded-xl hover:scale-[1.02] transition-all shadow-lg shadow-purple-500/25 inline-flex items-center gap-2"
            >
              <FileText size={18} />
              Converti in {to.toUpperCase()}
            </button>
          </div>
        </div>
        <ToolExtraSections slug="subtitle-converter" />
      </main>
      <Footer />
    </div>
  );
}

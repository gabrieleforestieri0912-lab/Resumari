"use client";

import { useState, useMemo } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ToolExtraSections from "@/components/tools/ToolExtraSections";
import Breadcrumb from "@/components/Breadcrumb";
import { toolsExtra } from "@/lib/tools-extra";
import { DollarSign, TrendingUp, Award } from "lucide-react";

import { CREATOR_SHARE, DEFAULT_MONETIZED_RATE, NICHE_CPM, estimateEarnings, formatUsd } from "@/lib/tools/earnings";

const niches: Record<string, { min: number; max: number; label: string }> = {
  ...NICHE_CPM,
  custom: { min: 0, max: 0, label: "Personalizzato" },
};

const formatCurrency = formatUsd;

export default function EarningsCalculatorPage() {
  const [views, setViews] = useState("10000");
  const [niche, setNiche] = useState("tech");
  const [customCpm, setCustomCpm] = useState("5");
  const [videoCount, setVideoCount] = useState("1");

  const result = useMemo(
    () =>
      estimateEarnings({
        views: parseInt(views) || 0,
        videos: parseInt(videoCount) || 1,
        cpm: niche === "custom" ? parseFloat(customCpm) || 0 : (niches[niche].min + niches[niche].max) / 2,
      }),
    [views, niche, customCpm, videoCount],
  );

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 bg-[radial-gradient(#e5e7eb_0.5px,transparent_0.5px)] dark:bg-[radial-gradient(#27272a_0.5px,transparent_0.5px)] bg-[length:24px_24px]">
      <Navbar />
      <main className="pt-32 pb-24 px-6">
        <div className="max-w-3xl mx-auto">
          <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Strumenti", href: "/tools" }, { label: toolsExtra["earnings-calculator"].name }]} className="mb-6" />
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-50 dark:bg-purple-950/40 border border-purple-200 text-purple-700 dark:text-purple-300 text-xs font-bold uppercase tracking-wider mb-6">
              Strumento
            </div>
            <h1 className="text-3xl md:text-4xl font-black text-gray-900 dark:text-zinc-100 mb-4">
              {toolsExtra["earnings-calculator"].name}
            </h1>
            <p className="text-gray-500 dark:text-zinc-400">
              Stima i guadagni pubblicitari YouTube da visualizzazioni e CPM.
              Include preset per nicchia e traguardi YPP.
            </p>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-200 dark:border-zinc-800 p-6 mb-8">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-bold text-gray-700 dark:text-zinc-300 mb-2">
                  Visualizzazioni per Video
                </label>
                <input
                  type="number"
                  value={views}
                  onChange={(e) => setViews(e.target.value)}
                  min="0"
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-zinc-700 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 outline-none transition-all text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 dark:text-zinc-300 mb-2">
                  Numero di Video
                </label>
                <input
                  type="number"
                  value={videoCount}
                  onChange={(e) => setVideoCount(e.target.value)}
                  min="1"
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-zinc-700 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 outline-none transition-all text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 dark:text-zinc-300 mb-2">
                  Niche
                </label>
                <select
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-zinc-700 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 outline-none transition-all text-sm font-bold"
                >
                  {Object.entries(niches).map(([key, n]) => (
                    <option key={key} value={key}>
                      {n.label} {key !== "custom" ? `(${n.min}-${n.max} CPM)` : ""}
                    </option>
                  ))}
                </select>
              </div>
              {niche === "custom" && (
                <div>
                  <label className="block text-sm font-bold text-gray-700 dark:text-zinc-300 mb-2">
                    Custom CPM ($)
                  </label>
                  <input
                    type="number"
                    value={customCpm}
                    onChange={(e) => setCustomCpm(e.target.value)}
                    min="0"
                    step="0.5"
                    className="w-full px-4 py-3 rounded-xl border border-gray-300 dark:border-zinc-700 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 outline-none transition-all text-sm"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 mb-8">
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-200 dark:border-zinc-800 p-5 text-center">
              <DollarSign size={20} className="text-purple-500 mx-auto mb-2" />
                <p className="text-sm font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                  Guadagno per Video
                </p>
              <p className="text-2xl font-black text-gray-900 dark:text-zinc-100">
                {formatCurrency(result.perVideo)}
              </p>
              <p className="text-xs text-gray-400 dark:text-zinc-500 mt-1">
                RPM stimato: {formatCurrency(result.rpm)} ogni 1.000 visualizzazioni
              </p>
            </div>
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-200 dark:border-zinc-800 p-5 text-center">
              <TrendingUp size={20} className="text-purple-500 mx-auto mb-2" />
              <p className="text-sm font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                Totale ({videoCount} video)
              </p>
              <p className="text-2xl font-black text-gray-900 dark:text-zinc-100">
                {formatCurrency(result.total)}
              </p>
            </div>
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-200 dark:border-zinc-800 p-5 text-center">
              <TrendingUp size={20} className="text-purple-500 mx-auto mb-2" />
              <p className="text-sm font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider mb-1">
                Mensile Stimato
              </p>
              <p className="text-2xl font-black text-gray-900 dark:text-zinc-100">
                {formatCurrency(result.monthly)}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-200 dark:border-zinc-800 p-6">
            <div className="flex items-center gap-2 mb-3">
              <Award size={18} className="text-purple-500" />
              <span className="text-sm font-bold text-gray-700 dark:text-zinc-300">
                Come leggere la stima
              </span>
            </div>
            <ul className="text-sm text-gray-500 dark:text-zinc-400 space-y-2 leading-relaxed">
              <li>
                <strong className="text-gray-700 dark:text-zinc-300">Mensile stimato</strong> = stessi views
                × {videoCount} video × 4 settimane.
              </li>
              <li>
                <strong className="text-gray-700 dark:text-zinc-300">Guadagno del creator</strong> = CPM
                della nicchia × {Math.round(CREATOR_SHARE * 100)}% (la quota che YouTube riconosce al
                creator) × {Math.round(DEFAULT_MONETIZED_RATE * 100)}% (visualizzazioni che mostrano
                annunci, in media). Il CPM è quanto pagano gli inserzionisti, non quanto incassi tu.
              </li>
              <li>
                Il CPM è una media di nicchia: il valore reale varia per paese del pubblico,
                stagione e formato degli annunci. Gli Shorts hanno un modello di guadagno diverso.
              </li>
              <li>
                Per entrare nello YouTube Partner Program servono 1.000 iscritti + 4.000 ore
                di watch time (oppure 10M di views Shorts in 90 giorni).
              </li>
            </ul>
          </div>
        </div>
        <ToolExtraSections slug="earnings-calculator" />
      </main>
      <Footer />
    </div>
  );
}

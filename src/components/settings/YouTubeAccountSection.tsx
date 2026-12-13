"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, MonitorPlay, Plus } from "lucide-react";
import { readStoredToken } from "@/lib/session";

type Channel = {
  channelId: string;
  title: string;
  customUrl: string | null;
  thumbnailUrl: string | null;
  subscriberCount: number | null;
  videoCount: number | null;
};

type Notice = { type: "success" | "error"; text: string } | null;

/** Esito del ritorno da Google (`/settings?youtube=…`). */
const RESULT_MESSAGES: Record<string, Notice> = {
  connected: { type: "success", text: "Account YouTube collegato. Resumari ora conosce i tuoi canali." },
  denied: { type: "error", text: "Collegamento annullato: non hai dato il consenso su Google." },
  expired: { type: "error", text: "Il collegamento è scaduto. Riprova da questa pagina." },
  no_channel: { type: "error", text: "L’account Google scelto non ha un canale YouTube. Scegli l’account o l’account brand che gestisce il canale." },
  error: { type: "error", text: "Non è stato possibile leggere i tuoi canali. Riprova tra qualche minuto." },
};

const count = new Intl.NumberFormat("it-IT", { notation: "compact", maximumFractionDigits: 1 });

/**
 * Impostazioni → YouTube: collega l'account per far conoscere a Resumari i
 * canali dell'utente (usati come contesto nella chat).
 */
export default function YouTubeAccountSection() {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const authHeaders = useCallback((): HeadersInit => {
    const token = readStoredToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  useEffect(() => {
    // Esito del ritorno da Google: mostrato una volta, poi tolto dall'URL.
    const params = new URLSearchParams(window.location.search);
    const result = params.get("youtube");
    if (result) {
      setNotice(RESULT_MESSAGES[result] ?? RESULT_MESSAGES.error);
      params.delete("youtube");
      const query = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}#youtube`);
    }

    fetch("/api/youtube/channels", { headers: authHeaders() })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setChannels(Array.isArray(data.channels) ? data.channels : []);
        setAvailable(data.available !== false);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [authHeaders]);

  const connect = async () => {
    setBusy("connect");
    setNotice(null);
    try {
      const res = await fetch("/api/youtube/connect", { method: "POST", headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.message || "Collegamento non disponibile.");
      window.location.href = data.url;
    } catch (e) {
      setNotice({ type: "error", text: e instanceof Error ? e.message : "Collegamento non disponibile." });
      setBusy(null);
    }
  };

  const disconnect = async (channelId: string) => {
    setBusy(channelId);
    try {
      const res = await fetch(`/api/youtube/channels?channelId=${encodeURIComponent(channelId)}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Impossibile scollegare il canale.");
      setChannels(Array.isArray(data.channels) ? data.channels : []);
      setNotice({ type: "success", text: "Canale scollegato." });
    } catch (e) {
      setNotice({ type: "error", text: e instanceof Error ? e.message : "Impossibile scollegare il canale." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div id="youtube" className="scroll-mt-24">
      <h2 className="text-xs font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest mb-4">YouTube</h2>
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-5">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-gray-50 dark:bg-zinc-800 flex items-center justify-center text-gray-600 dark:text-zinc-300 shrink-0">
            <MonitorPlay size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-gray-900 dark:text-zinc-100 text-sm">Account YouTube</p>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
              Collega l’account con cui gestisci il tuo canale: in chat Resumari saprà quali sono i
              tuoi canali quando parli del “mio canale”. Leggiamo solo nome, immagine, iscritti e
              numero di video, poi revochiamo subito l’accesso a Google.
            </p>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className={`mt-4 flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm ${
              notice.type === "success"
                ? "bg-green-50 text-green-800 dark:bg-green-500/10 dark:text-green-300"
                : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300"
            }`}
          >
            {notice.type === "success" ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <AlertCircle size={16} className="mt-0.5 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}

        {loading ? (
          <div className="mt-4 h-10 rounded-xl bg-gray-50 dark:bg-zinc-800 animate-pulse" aria-hidden="true" />
        ) : (
          <>
            {channels.length > 0 && (
              <ul className="mt-4 divide-y divide-gray-100 dark:divide-zinc-800 rounded-xl border border-gray-100 dark:border-zinc-800">
                {channels.map((c) => (
                  <li key={c.channelId} className="flex items-center gap-3 px-3 py-3">
                    {c.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={c.thumbnailUrl}
                        alt=""
                        width={36}
                        height={36}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover bg-gray-100 dark:bg-zinc-800"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-gray-100 dark:bg-zinc-800" aria-hidden="true" />
                    )}
                    <div className="flex-1 min-w-0">
                      <a
                        href={`https://www.youtube.com/channel/${c.channelId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block truncate text-sm font-bold text-gray-900 dark:text-zinc-100 hover:underline"
                      >
                        {c.title}
                      </a>
                      <p className="text-xs text-gray-500 dark:text-zinc-400 tabular-nums">
                        {[
                          c.customUrl,
                          c.subscriberCount !== null ? `${count.format(c.subscriberCount)} iscritti` : "iscritti nascosti",
                          c.videoCount !== null ? `${count.format(c.videoCount)} video` : null,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>
                    <button
                      onClick={() => disconnect(c.channelId)}
                      disabled={busy !== null}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
                    >
                      {busy === c.channelId ? "Scollego…" : "Scollega"}
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <button
              onClick={connect}
              disabled={busy !== null || !available}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-gray-900 text-white dark:bg-white dark:text-zinc-900 hover:bg-gray-700 dark:hover:bg-zinc-200 transition-colors disabled:opacity-50"
            >
              {busy === "connect" ? <Loader2 size={16} className="animate-spin" /> : channels.length > 0 ? <Plus size={16} /> : <MonitorPlay size={16} />}
              {channels.length > 0 ? "Collega un altro canale" : "Collega account YouTube"}
            </button>
            {!available && (
              <p className="mt-2 text-xs text-gray-500 dark:text-zinc-400">
                Il collegamento con YouTube non è ancora attivo su questo sito.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

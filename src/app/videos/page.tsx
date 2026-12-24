/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { clearSession, useSessionRestored } from "@/lib/session";
import TranscriptionProgress, {
  type TranscriptionProgressState,
} from "@/components/TranscriptionProgress";
import {
  MessageSquare,
  Sparkles,
  FileText,
  LogOut,
  LayoutDashboard,
  Video,
  Home,
  PanelLeftClose,
  Settings,
  CreditCard,
  ChevronDown,
} from "lucide-react";

/**
 * Video trascritti quando si avvia un intero canale: gli ultimi N caricamenti.
 * Ogni video costa una trascrizione, quindi il numero è dichiarato all'utente.
 */
const CHANNEL_TRANSCRIBE_LIMIT = 10;

/** Messaggio per un canale che il server non ha trovato. */
function res404Message(serverMessage?: string): string {
  if (serverMessage && !/non trovato/i.test(serverMessage)) return serverMessage;
  return "Canale non trovato: controlla il link, per esempio https://www.youtube.com/@nomecanale.";
}

export default function Videos() {
  const pathname = usePathname();
  const router = useRouter();
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
  // Mobile/tablet: la sidebar avvia chiusa e si apre solo come overlay (vedi classi fixed).
  useEffect(() => {
    if (window.innerWidth < 1024) setIsLeftSidebarOpen(false);
  }, []);
  const [user, setUser] = useState<any>(null);
  const [videos, setVideos] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("");
  // Progresso della trascrizione in corso (video singolo o intero canale):
  // alimenta la barra di caricamento con percentuale e conteggio.
  const [progress, setProgress] = useState<TranscriptionProgressState | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<any>(null);
  const serverFetchedRef = useRef(false);
  // Il link ?channel= dall'estensione va messo in coda una sola volta: l'effetto
  // sotto riparte a ogni cambio di stato e, finché l'URL non è ripulito, lo
  // rileggerebbe avviando una seconda raccolta (e addebiti doppi).
  const channelHandoffRef = useRef(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  // Attende il ripristino della sessione (LocalStorage o cookie NextAuth) prima di
  // decidere se l'utente debba essere rimandato al login.
  const sessionRestored = useSessionRestored();

  useEffect(() => {
    if (!sessionRestored) return;

    console.log("Videos page useEffect running");

    // Handoff from the extension's "Trascrivi canale" button on YouTube: the
    // channel URL arrives as ?channel=... and is queued in localStorage so it
    // survives the login redirect; the URL is cleaned right after auth so the
    // request is never re-triggered on later visits to this page.
    const channelParam = new URLSearchParams(window.location.search).get("channel");
    if (channelParam && !channelHandoffRef.current) {
      channelHandoffRef.current = true;
      try {
        localStorage.setItem(
          "resumari_pending_channel",
          JSON.stringify({ url: channelParam, action: "transcribe_all" }),
        );
      } catch (e) {
        /* ignore quota errors */
      }
    }

    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    // Header auth per le API che richiedono l'utente (cookie NextAuth da solo
    // non basta per chi si è registrato con email/password custom).
    const bearer: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

    console.log("Token exists:", !!token);
    console.log("Channel param:", channelParam);

    if (!token || !storedUser) {
      router.push("/login");
      return;
    }

    // Authed: clean the handoff URL and consume the pending markers exactly
    // once, so re-renders triggered by the loading/state changes below never
    // start the same fetch chain twice.
    if (channelParam) router.replace("/videos");
    const pendingVideo = localStorage.getItem("resumari_pending_video");
    const pendingChannel = localStorage.getItem("resumari_pending_channel");
    localStorage.removeItem("resumari_pending_video");
    localStorage.removeItem("resumari_pending_channel");

    setUser(JSON.parse(storedUser));

    // Persists a transcript to the user's collection (upsert per video): the
    // Trascrizioni section reloads them via GET /api/transcripts, so videos
    // transcribed from a channel (or from the extension) survive page reloads.
    const saveTranscript = (v: any) => {
      const authToken = localStorage.getItem("token");
      if (!authToken || !v || !v.videoId || !Array.isArray(v.transcript) || v.transcript.length === 0) {
        return;
      }
      fetch("/api/transcripts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          videoId: v.videoId,
          title: v.title,
          channel: v.channel,
          transcript: v.transcript,
          isGenerated: v.isGenerated,
        }),
      }).catch(() => {
        /* best-effort persistence */
      });
    };

    console.log("Pending video:", pendingVideo);
    if (pendingVideo) {
      const pending = JSON.parse(pendingVideo);
      console.log("Pending action:", pending.action);
      if (pending.action === "transcribe_full") {
        setLoading(true);
        setLoadingText("Caricamento trascrizione...");
        setProgress({
          variant: "video",
          phase: "fetching",
          message: "Caricamento trascrizione...",
        });
        let failed = false;
        fetch("/api/video", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...bearer },
          body: JSON.stringify({
            videoUrl: `https://youtube.com/watch?v=${pending.videoId}`,
          }),
        })
          .then((res) => res.json())
          .then((data) => {
            console.log("API response:", data);
            if (data.error === "insufficient_credits") {
              // Pool mensile del piano esaurito: la trascrizione non parte e
              // l'utente vede il limite reale del suo piano.
              localStorage.removeItem("resumari_pending_video");
              failed = true;
              const msg = data.message || "Crediti esauriti. Passa a un piano superiore.";
              setLoadingText(msg);
              setProgress({ variant: "video", phase: "error", error: msg });
            } else if (data.videoId) {
              console.log("Transcript available:", data.transcript?.length);

              const hasTranscript =
                data.transcript && data.transcript.length > 0;
              const isGenerated = data.transcriptLanguage === "generated";

              const videoData = {
                videoId: data.videoId,
                title: data.title || "Video",
                channel: data.channelTitle || "Canale",
                description: data.description || "",
                transcript: data.transcript || [],
                transcriptAvailable: hasTranscript,
                isGenerated: isGenerated,
              };

              setSelectedVideo(videoData);
              setVideos((prev: any[]) => [
                ...prev.filter((v: any) => v.videoId !== videoData.videoId),
                videoData,
              ]);
              saveTranscript(videoData);
              localStorage.removeItem("resumari_pending_video");
              setProgress({
                variant: "video",
                phase: "done",
                message: "Trascrizione completata",
              });
            } else {
              // No transcript / clear failure: drop the pending marker so the
              // request is not retried on every page load.
              console.log("No video ID in response, message:", data.message);
              localStorage.removeItem("resumari_pending_video");
              failed = true;
              const msg = "Errore: " + (data.message || "Video non trovato");
              setLoadingText(msg);
              setProgress({ variant: "video", phase: "error", error: msg });
            }
          })
          .catch((err) => {
            console.error("Fetch error:", err);
            failed = true;
            setLoadingText("Errore di connessione");
            setProgress({
              variant: "video",
              phase: "error",
              error: "Errore di connessione",
            });
          })
          .finally(() => {
            // In caso di errore la barra resta visibile con lo stato di errore,
            // altrimenti si chiude e si mostra il video trascritto.
            if (!failed) {
              setLoading(false);
              setProgress(null);
            }
          });
      }
    }

    console.log("Pending channel:", pendingChannel);
    if (pendingChannel) {
      const pending = JSON.parse(pendingChannel);
      if (pending.action === "transcribe_all") {
        setLoading(true);
        setLoadingText("Raccolta video dal canale...");
        setProgress({
          variant: "channel",
          phase: "fetching",
          current: 0,
          total: 0,
          message: "Raccolta video dal canale...",
        });
        let failed = false;

        fetch("/api/channel-videos", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...bearer },
          body: JSON.stringify({ channelUrl: pending.url }),
        })
          .then(async (res) => ({ ok: res.ok, data: await res.json().catch(() => ({})) }))
          .then(async ({ ok, data }) => {
            if (!ok || !Array.isArray(data.videos) || data.videos.length === 0) {
              // Prima il caso finiva in silenzio su "Nessuna trascrizione".
              failed = true;
              const msg = !ok
                ? res404Message(data.message)
                : "Il canale non ha video pubblici da trascrivere.";
              setLoadingText(msg);
              setProgress({ variant: "channel", phase: "error", error: msg });
              return;
            }
            if (data.error === "insufficient_credits") {
              // Limite del piano raggiunto prima di iniziare la raccolta.
              localStorage.removeItem("resumari_pending_channel");
              failed = true;
              const msg = data.message || "Crediti esauriti. Passa a un piano superiore.";
              setLoadingText(msg);
              setProgress({ variant: "channel", phase: "error", error: msg });
              return;
            }
            if (data.videos && data.videos.length > 0) {
              const channelVideos: any[] = [];
              const total = Math.min(data.videos.length, CHANNEL_TRANSCRIBE_LIMIT);
              setProgress({
                variant: "channel",
                phase: "transcribing",
                current: 0,
                total,
                message: `Trascrizione degli ultimi ${total} video di ${data.channelTitle || "questo canale"}: 1 di ${total}...`,
                currentTitle: data.videos[0]?.title,
              });

              for (let i = 0; i < total; i++) {
                const video = data.videos[i];
                setLoadingText(
                  `Trascrizione ${i + 1} di ${total}...`,
                );
                setProgress({
                  variant: "channel",
                  phase: "transcribing",
                  current: i,
                  total,
                  currentTitle: video.title,
                  message: `Trascrizione ${i + 1} di ${total}...`,
                });

                try {
                  const res = await fetch("/api/video", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", ...bearer },
                    body: JSON.stringify({
                      videoUrl: `https://youtube.com/watch?v=${video.videoId}`,
                    }),
                  });
                  const videoData = await res.json().catch(() => ({}));

                  if (res.status === 401) {
                    // Sessione scaduta: inutile provare gli altri video.
                    failed = true;
                    const msg = "Sessione scaduta: accedi di nuovo e riavvia la trascrizione del canale.";
                    setLoadingText(msg);
                    setProgress({ variant: "channel", phase: "error", current: i, total, error: msg });
                    break;
                  }

                  if (videoData.error === "insufficient_credits") {
                    // Crediti finiti a metà raccolta: si ferma il ciclo sul video
                    // che ha sbattuto contro il limite del piano.
                    localStorage.removeItem("resumari_pending_channel");
                    failed = true;
                    const msg =
                      videoData.message || "Crediti esauriti. Passa a un piano superiore.";
                    setLoadingText(msg);
                    setProgress({
                      variant: "channel",
                      phase: "error",
                      current: i,
                      total,
                      currentTitle: video.title,
                      error: msg,
                    });
                    break;
                  }

                  if (videoData.transcript && videoData.transcript.length > 0) {
                    channelVideos.push({
                      videoId: video.videoId,
                      title: video.title,
                      channel: data.channelTitle,
                      transcript: videoData.transcript,
                      publishedAt: video.publishedAt,
                    });
                    saveTranscript({
                      videoId: video.videoId,
                      title: video.title,
                      channel: data.channelTitle,
                      transcript: videoData.transcript,
                      isGenerated: videoData.transcriptLanguage === "generated",
                    });
                  }
                } catch (e) {
                  console.error("Error transcribing video:", video.videoId);
                }

                setProgress({
                  variant: "channel",
                  phase: "transcribing",
                  current: i + 1,
                  total,
                  currentTitle: video.title,
                  message: `Trascrizione ${i + 1} di ${total} completata`,
                });
              }

              // Si aggiungono alle trascrizioni già presenti invece di sostituirle.
              setVideos((prev: any[]) => [
                ...channelVideos,
                ...prev.filter((v: any) => !channelVideos.some((c) => c.videoId === v.videoId)),
              ]);
              localStorage.removeItem("resumari_pending_channel");
              if (!failed && channelVideos.length === 0) {
                // Nessun video con sottotitoli: lo si dice invece di mostrare la lista vuota.
                failed = true;
                const msg = `Nessuno degli ultimi ${total} video del canale ha i sottotitoli disponibili.`;
                setLoadingText(msg);
                setProgress({ variant: "channel", phase: "error", current: total, total, error: msg });
              }
              if (!failed) {
                setProgress({
                  variant: "channel",
                  phase: "done",
                  current: total,
                  total,
                  message: `Trascritti ${channelVideos.length} degli ultimi ${total} video del canale`,
                });
              }
            }
          })
          .catch((err) => {
            console.error("Errore canale:", err);
            failed = true;
            setLoadingText("Errore di connessione");
            setProgress({
              variant: "channel",
              phase: "error",
              error: "Errore di connessione",
            });
          })
          .finally(() => {
            // In caso di errore la barra resta visibile con lo stato di errore,
            // altrimenti si chiude e si mostra la lista dei video trascritti.
            if (!failed) {
              setLoading(false);
              setProgress(null);
            }
          });
      }
    }

    const storedChats = localStorage.getItem("resumari_chats");
    if (videos.length === 0 && !loading) {
      const videosWithTranscript: any[] = [];

      const storedMsgs = localStorage.getItem("resumari_chat_messages");
      if (storedChats && storedMsgs) {
        const msgs = JSON.parse(storedMsgs);
        Object.values(msgs).forEach((chatMsgs: any) => {
          chatMsgs.forEach((msg: any) => {
            if (msg.videoId && msg.transcript && msg.transcript.length > 0) {
              const exists = videosWithTranscript.find(
                (v: any) => v.videoId === msg.videoId,
              );
              if (!exists) {
                videosWithTranscript.push({
                  videoId: msg.videoId,
                  title: msg.videoTitle || "Video senza titolo",
                  channel: msg.videoChannel || "Canale sconosciuto",
                  transcript: msg.transcript,
                  date: msg.time,
                });
              }
            }
          });
        });
      }

      if (!selectedVideo) {
        setVideos(videosWithTranscript);
      }

      // Persistent transcripts saved on the server (channel flow, extension):
      // merged once per page load so the Trascrizioni section survives reloads.
      // Skipped when a transcription flow is starting (pending markers) so the
      // server merge never races / replaces the freshly produced list.
      if (!serverFetchedRef.current && !selectedVideo && !pendingVideo && !pendingChannel) {
        serverFetchedRef.current = true;
        const authToken = localStorage.getItem("token");
        fetch("/api/transcripts", {
          headers: { Authorization: `Bearer ${authToken}` },
        })
          .then((res) => (res.ok ? res.json() : []))
          .then((list: any[]) => {
            if (!Array.isArray(list)) return;
            const serverVideos = list
              .filter(
                (t: any) =>
                  t && Array.isArray(t.transcript) && t.transcript.length > 0,
              )
              .map((t: any) => ({
                videoId: t.video_id,
                title: t.title || "Video",
                channel: t.channel || "Canale",
                transcript: t.transcript,
                isGenerated: !!t.is_generated,
                date: t.created_at || t.updated_at,
              }));
            setVideos((prev: any[]) => {
              const merged = [...serverVideos];
              for (const v of prev) {
                if (!merged.some((m: any) => m.videoId === v.videoId)) {
                  merged.push(v);
                }
              }
              return merged.sort(
                (a: any, b: any) =>
                  new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime(),
              );
            });
          })
          .catch(() => {
            /* offline / server unavailable: keep the local list */
          });
      }
    }
  }, [loading, selectedVideo, videos.length, sessionRestored, router]);

  useEffect(() => {
    document.title = "Trascrizioni | Resumari";
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', 'Gestisci le tue trascrizioni video');
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    clearSession();
    router.push("/");
  };

  const userInitial = user?.name
    ? user.name.charAt(0).toUpperCase()
    : user?.email?.charAt(0).toUpperCase() || "?";

  const displayName = user?.name || user?.email?.split("@")[0] || "Utente";

  const navItems = [
    { href: "/", icon: Home, label: "Home" },
    { href: "/chat", icon: MessageSquare, label: "Chat" },
    { href: "/videos", icon: Video, label: "Trascrizioni", active: true },
    { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  ];

  return (
    <div className="flex h-screen bg-white dark:bg-zinc-950 overflow-hidden">
      <AnimatePresence mode="wait">
        {isLeftSidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 300, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="fixed lg:relative inset-y-0 left-0 z-40 border-r border-gray-100 dark:border-zinc-800 flex flex-col shrink-0 overflow-hidden bg-gray-50/50 dark:bg-zinc-900/50"
          >
            <div className="p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest px-2">
                  Menu
                </span>
                <button
                  onClick={() => setIsLeftSidebarOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-500 dark:text-zinc-400 transition-all"
                  title="Chiudi sidebar"
                >
                  <PanelLeftClose size={16} />
                </button>
              </div>

              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.active || pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm shadow-sm transition-all ${
                      isActive
                        ? "bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300"
                        : "bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:border-purple-300 hover:bg-purple-50"
                    }`}
                  >
                    <Icon
                      size={18}
                      className={isActive ? "text-purple-600 dark:text-purple-400" : "text-gray-500 dark:text-zinc-400"}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <div className="mt-auto p-4 border-t border-gray-100 dark:border-zinc-800" ref={accountMenuRef}>
              <div className="relative">
                <button
                  onClick={() => setIsAccountMenuOpen(!isAccountMenuOpen)}
                  className="w-full flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 hover:border-purple-200 dark:hover:border-purple-700 hover:bg-purple-50/30 dark:hover:bg-purple-900/30 transition-all group"
                >
                  <div className="w-9 h-9 rounded-xl bg-linear-to-br from-purple-600 to-red-500 text-white flex items-center justify-center font-black text-xs shrink-0">
                    {userInitial}
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <p className="text-sm font-bold text-gray-900 dark:text-zinc-100 truncate">
                      {displayName}
                    </p>
                    <p className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 truncate">
                      {user?.email}
                    </p>
                  </div>
                  <ChevronDown size={16} className={`text-gray-400 dark:text-zinc-500 shrink-0 transition-transform ${isAccountMenuOpen ? "rotate-180" : ""}`} />
                </button>
                {isAccountMenuOpen && (
                  <div className="absolute bottom-full left-0 right-0 mb-2 py-2 bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-800 shadow-lg overflow-hidden z-50">
                    <Link
                      href="/settings"
                      onClick={() => setIsAccountMenuOpen(false)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-bold text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <Settings size={16} className="text-gray-500 dark:text-zinc-400" />
                      Impostazioni
                    </Link>
                    <Link
                      href="/#pricing"
                      onClick={() => setIsAccountMenuOpen(false)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-bold text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <CreditCard size={16} className="text-gray-500 dark:text-zinc-400" />
                      Pricing
                    </Link>
                    <button
                      onClick={() => { handleLogout(); setIsAccountMenuOpen(false); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-950 transition-colors"
                    >
                      <LogOut size={16} />
                      Esci
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile: sfondo sfumato sotto la sidebar-overlay (tocca per chiudere) */}
      {isLeftSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={() => setIsLeftSidebarOpen(false)}
          aria-hidden
        />
      )}

      {!isLeftSidebarOpen && (
        <button
          onClick={() => setIsLeftSidebarOpen(true)}
          className="fixed top-4 left-4 z-50 p-2.5 rounded-lg bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 shadow-sm hover:bg-gray-50 dark:hover:bg-zinc-700 transition-all"
        >
          <PanelLeftClose size={18} className="text-gray-500 dark:text-zinc-400" />
        </button>
      )}

      <main className="flex-1 overflow-auto">
        <header className={`h-16 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-sm border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between px-4 md:px-8 ${!isLeftSidebarOpen ? "pl-14 md:pl-16" : ""}`}>
          <div>
            <h1 className="text-xl font-black text-gray-900 dark:text-zinc-100">Trascrizioni</h1>
            <p className="hidden sm:block text-xs text-gray-500 dark:text-zinc-400">
              Visualizza tutte le trascrizioni dei video analizzati
            </p>
          </div>
        </header>
        <div className="p-4 md:p-8">
          {loading ? (
            progress ? (
              <TranscriptionProgress progress={progress} />
            ) : (
              <div className="bg-white rounded-2xl p-12 border border-gray-100 shadow-lg shadow-gray-100/50 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-purple-100 dark:bg-purple-900/40 flex items-center justify-center animate-pulse">
                  <FileText size={32} className="text-purple-600 dark:text-purple-400" />
                </div>
                <h3 className="text-lg font-black text-gray-900 dark:text-zinc-100 mb-2">
                  Caricamento...
                </h3>
                <p className="text-gray-500 dark:text-zinc-400 text-sm">
                  {loadingText || "Sto elaborando la richiesta"}
                </p>
              </div>
            )
          ) : selectedVideo ? (
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-lg">
              <div className="p-6 border-b border-gray-100">
                <button
                  onClick={() => setSelectedVideo(null)}
                  className="text-purple-600 dark:text-purple-400 font-bold text-sm hover:underline mb-4"
                >
                  ← Torna alla lista
                </button>
                <div className="aspect-video w-full rounded-xl overflow-hidden bg-gray-100 dark:bg-zinc-800 mb-4 relative group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://img.youtube.com/vi/${selectedVideo.videoId}/hqdefault.jpg`}
                    alt={selectedVideo.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <a
                    href={`https://www.youtube.com/watch?v=${selectedVideo.videoId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/20 transition-colors"
                    title="Apri su YouTube"
                  >
                    <span className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                      <Video size={20} className="text-red-600 ml-0.5" />
                    </span>
                  </a>
                </div>
                <h3 className="text-xl font-black text-gray-900 dark:text-zinc-100 mb-1">
                  {selectedVideo.title}
                </h3>
                <p className="text-sm text-gray-500 dark:text-zinc-400 mb-4">
                  {selectedVideo.channel}
                </p>
                {selectedVideo.description && (
                  <p className="text-sm text-gray-600 dark:text-zinc-400 mb-4 line-clamp-3">
                    {selectedVideo.description}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  {selectedVideo.transcript &&
                  selectedVideo.transcript.length > 0 ? (
                    <span className="px-2 py-1 bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 text-xs font-bold rounded-md">
                      {selectedVideo.transcript.length} parole
                    </span>
                  ) : (
                    <span className="px-2 py-1 bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 text-xs font-bold rounded-md">
                      Nessuna trascrizione disponibile
                    </span>
                  )}
                  {selectedVideo.isGenerated && (
                    <span className="px-2 py-1 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-xs font-bold rounded-md">
                      AI Generata
                    </span>
                  )}
                </div>
              </div>
              {selectedVideo.transcript &&
              selectedVideo.transcript.length > 0 ? (
                <div className="p-6 max-h-[600px] overflow-y-auto">
                  <h4 className="text-sm font-black text-gray-400 dark:text-zinc-500 uppercase tracking-widest mb-4">
                    Trascrizione completa
                  </h4>
                  <div className="space-y-3 text-sm text-gray-700 dark:text-zinc-300 leading-relaxed">
                    {selectedVideo.transcript.map((segment: any, idx: number) => (
                      <p key={idx}>
                        <span className="text-purple-600 dark:text-purple-400 font-bold mr-2">
                          [{Math.floor(segment.time / 60)}:
                          {(segment.time % 60).toString().padStart(2, "0")}]
                        </span>
                        {segment.text}
                      </p>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-6 text-center">
                  <p className="text-gray-500 dark:text-zinc-400 font-medium">
                    Questo video non ha sottotitoli automatici disponibili su
                    YouTube.
                  </p>
                  <p className="text-sm text-gray-400 dark:text-zinc-500 mt-2">
                    Prova con un altro video che ha i sottotitoli abilitati.
                  </p>
                </div>
              )}
            </div>
          ) : videos.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-gray-100 shadow-lg shadow-gray-100/50 text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center">
                <FileText size={32} className="text-gray-400 dark:text-zinc-500" />
              </div>
              <h3 className="text-lg font-black text-gray-900 dark:text-zinc-100 mb-2">
                Nessuna trascrizione
              </h3>
              <p className="text-gray-500 dark:text-zinc-400 mb-4">
                Analizza dei video nella chat per vedere le trascrizioni qui.
              </p>
              <Link
                href="/chat"
                className="px-5 py-2.5 bg-linear-to-r from-purple-600 to-red-500 text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all shadow-lg shadow-purple-200 inline-block"
              >
                Vai alla Chat
              </Link>
            </div>
          ) : (
            <div className="grid gap-4">
              {videos.map((video: any, idx: number) => (
                <button
                  key={`${video.videoId}-${idx}`}
                  onClick={() => setSelectedVideo(video)}
                  className="w-full text-left bg-white dark:bg-zinc-900 rounded-2xl p-6 border border-gray-100 dark:border-zinc-800 shadow-lg shadow-gray-100/50 dark:shadow-none hover:shadow-xl hover:shadow-purple-500/5 hover:border-purple-200 dark:hover:border-purple-800 transition-all cursor-pointer group"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-28 h-20 sm:w-48 sm:h-28 rounded-xl overflow-hidden bg-gray-100 dark:bg-zinc-800 shrink-0 relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg`}
                        alt={video.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-black text-gray-900 dark:text-zinc-100 mb-1 line-clamp-2 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                        {video.title}
                      </h3>
                      <p className="text-sm text-gray-500 dark:text-zinc-400 mb-3">
                        {video.channel}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-1 bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 text-xs font-bold rounded-md">
                          {video.transcript.length} segmenti
                        </span>
                        <span className="text-xs font-bold text-purple-600 opacity-0 group-hover:opacity-100 transition-opacity">
                          Apri trascrizione →
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

import { Upload, Scissors, X } from "lucide-react";
import { RefObject, SVGProps, useCallback, useEffect, useMemo, useRef, useState } from "react";

// Dopo un'interazione manuale con la lista, l'auto-scroll resta in pausa per questo tempo.
const MANUAL_SCROLL_PAUSE_MS = 4000;

const Youtube = ({ size = 24, className = "", ...props }: SVGProps<SVGSVGElement> & { size?: number }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
    <path d="m10 15 5-3-5-3z" />
  </svg>
);

interface TranscriptLine {
  time: number;
  text: string;
  isKeyPoint: boolean;
}

interface Message {
  transcript?: TranscriptLine[];
  [key: string]: unknown;
}

interface MediaPanelProps {
  currentVideoId: string | null;
  currentVideoStartTime: number | null;
  fileInputRef: RefObject<HTMLInputElement | null>;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  messages: Message[];
  handleSeekTo: (time: number) => void;
  formatTimestamp: (time: number) => string;
  /** Sotto lg il pannello mostra solo il video, sopra la chat, dopo il tocco su un timestamp. */
  isMobileOpen: boolean;
  onMobileClose: () => void;
}

export default function MediaPanel({
  currentVideoId,
  currentVideoStartTime,
  fileInputRef,
  handleFileUpload,
  messages,
  handleSeekTo,
  formatTimestamp,
  isMobileOpen,
  onMobileClose
}: MediaPanelProps) {
  // Dimensione dei segmenti di trascrizione (3s – 30s), scelta con lo slider.
  const [segmentSeconds, setSegmentSeconds] = useState(10);

  const fullTranscript: TranscriptLine[] | undefined = useMemo(
    () => messages.find((m) => m.transcript)?.transcript as TranscriptLine[] | undefined,
    [messages],
  );

  // Raggruppa le righe fini della trascrizione in segmenti della durata scelta.
  const groupedTranscript: TranscriptLine[] | undefined = useMemo(() => {
    if (!fullTranscript || fullTranscript.length === 0) return fullTranscript;
    const buckets: { time: number; text: string }[] = [];
    for (const line of fullTranscript) {
      const t = line.time || 0;
      const idx = Math.floor(t / segmentSeconds);
      if (!buckets[idx]) buckets[idx] = { time: idx * segmentSeconds, text: "" };
      buckets[idx].text += (buckets[idx].text ? " " : "") + line.text;
    }
    return buckets
      .filter(Boolean)
      .map((b) => ({ time: b.time, text: b.text, isKeyPoint: false }));
  }, [fullTranscript, segmentSeconds]);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const segmentRefs = useRef<(HTMLDivElement | null)[]>([]);
  const manualScrollUntilRef = useRef(0);
  const [playerTime, setPlayerTime] = useState<number | null>(null);

  useEffect(() => {
    setPlayerTime(null);
  }, [currentVideoId]);

  // Il player YouTube (enablejsapi=1) invia "infoDelivery" con currentTime solo
  // dopo un messaggio "listening"; lo si ripete finché il player non risponde.
  const subscribeToPlayer = useCallback(() => {
    let attempts = 0;
    const timer = window.setInterval(() => {
      const win = iframeRef.current?.contentWindow;
      if (!win || attempts++ >= 20) {
        window.clearInterval(timer);
        return;
      }
      win.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");
    }, 250);
    return timer;
  }, []);

  const subscribeTimerRef = useRef<number | null>(null);

  const handleIframeLoad = useCallback(() => {
    if (subscribeTimerRef.current) window.clearInterval(subscribeTimerRef.current);
    subscribeTimerRef.current = subscribeToPlayer();
  }, [subscribeToPlayer]);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      const win = iframeRef.current?.contentWindow;
      if (!win || e.source !== win) return;
      if (typeof e.data !== "string") return;
      let data: { event?: string; info?: { currentTime?: unknown } | null };
      try {
        data = JSON.parse(e.data);
      } catch {
        return;
      }
      if (data.event === "onReady" || data.event === "initialDelivery" || data.event === "infoDelivery") {
        if (subscribeTimerRef.current) {
          window.clearInterval(subscribeTimerRef.current);
          subscribeTimerRef.current = null;
        }
      }
      const t = data.info?.currentTime;
      if (typeof t === "number" && Number.isFinite(t)) setPlayerTime(t);
    }
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      if (subscribeTimerRef.current) window.clearInterval(subscribeTimerRef.current);
    };
  }, []);

  const activeIndex = useMemo(() => {
    if (playerTime === null || !groupedTranscript?.length) return -1;
    let idx = -1;
    for (let i = 0; i < groupedTranscript.length; i++) {
      if (groupedTranscript[i].time <= playerTime) idx = i;
      else break;
    }
    return idx;
  }, [playerTime, groupedTranscript]);

  const markManualScroll = useCallback(() => {
    manualScrollUntilRef.current = performance.now() + MANUAL_SCROLL_PAUSE_MS;
  }, []);

  // Scorre solo il contenitore della trascrizione (non la pagina né l'aside).
  useEffect(() => {
    if (activeIndex < 0 || performance.now() < manualScrollUntilRef.current) return;
    const container = listContainerRef.current;
    const el = segmentRefs.current[activeIndex];
    if (!container || !el) return;
    const target = el.offsetTop - container.clientHeight / 2 + el.offsetHeight / 2;
    container.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
  }, [activeIndex]);

  function formatSegmentLabel(totalSeconds: number) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return m > 0 ? `${m}:${s.toString().padStart(2, "0")}` : `0:${s.toString().padStart(2, "0")}`;
  }

  const closeOnMobile = () => {
    // Il player resta montato: senza pausa continuerebbe a suonare nascosto.
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func: "pauseVideo", args: [] }),
      "*",
    );
    onMobileClose();
  };

  return (
    <aside className={`${isMobileOpen && currentVideoId ? "flex" : "hidden"} lg:flex order-first lg:order-none w-full lg:w-96 border-b lg:border-b-0 lg:border-l border-gray-100 dark:border-zinc-800 flex-col bg-gray-50/50 dark:bg-zinc-900/50 overflow-y-auto shrink-0 lg:h-full`}>
      {/* Spazio a sinistra: qui sopra c'è il pulsante fisso del menu. */}
      <div className="lg:hidden flex items-center justify-between pl-20 pr-4 pt-4 pb-3">
        <span className="text-sm font-bold text-gray-900 dark:text-zinc-100">Video</span>
        <button
          type="button"
          onClick={closeOnMobile}
          aria-label="Chiudi video"
          className="p-2.5 rounded-lg text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <X size={18} />
        </button>
      </div>
      <div className="px-4 pb-4 lg:p-6">
        <div className="lg:space-y-8">
          <div className="aspect-video max-lg:max-h-[40vh] w-full rounded-xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 overflow-hidden shadow-xl shadow-gray-200/50 dark:shadow-none group relative">
            {currentVideoId ? (
              <iframe
                key={currentVideoId}
                ref={iframeRef}
                onLoad={handleIframeLoad}
                width="100%"
                height="100%"
                src={`https://www.youtube.com/embed/${currentVideoId}?${currentVideoStartTime ? `start=${Math.floor(currentVideoStartTime)}&` : ""}autoplay=1&enablejsapi=1&rel=0`}
                title="YouTube video player"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              ></iframe>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-300 dark:text-zinc-600 p-6 text-center">
                <Youtube
                  size={48}
                  strokeWidth={1.5}
                  className="mb-4 opacity-20"
                />
                <p className="text-[10px] font-black uppercase tracking-widest leading-relaxed">
                  Nessuna anteprima
                  <br />
                  carica un link video
                </p>
              </div>
            )}
          </div>

          {!currentVideoId && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full p-8 bg-white dark:bg-zinc-900 border-2 border-dashed border-gray-200 dark:border-zinc-700 rounded-2xl flex flex-col items-center justify-center gap-4 hover:border-purple-300 dark:hover:border-purple-700 hover:bg-purple-50/30 dark:hover:bg-purple-950/30 transition-all group active:scale-98 shadow-sm text-center"
            >
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 group-hover:bg-purple-100 dark:group-hover:bg-purple-950 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-all inline-flex items-center justify-center">
                <Upload size={28} />
              </div>
              <div>
                <p className="text-sm font-black text-gray-900 dark:text-zinc-100 mb-1">
                  Carica Documenti
                </p>
                <p className="text-[10px] font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-widest">
                  PDF o file TXT
                </p>
              </div>
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept=".pdf,.txt"
                onChange={handleFileUpload}
              />
            </button>
          )}

          {currentVideoId && fullTranscript && fullTranscript.length > 0 && (
            <div className="hidden lg:block bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 overflow-hidden shadow-lg">
              <div className="p-4 border-b border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/60">
                <p className="text-xs font-black text-purple-600 uppercase tracking-widest">
                  Trascrizione
                </p>
                {/* Slider dimensione segmenti: 3s – 30s */}
                <div className="mt-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
                      <Scissors size={12} className="text-purple-500" />
                      Segmenti
                    </span>
                    <span className="text-[10px] font-black font-mono text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950 px-2 py-0.5 rounded-md">
                      {formatSegmentLabel(segmentSeconds)}/seg
                    </span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={30}
                    step={1}
                    value={segmentSeconds}
                    onChange={(e) => setSegmentSeconds(Number(e.target.value))}
                    aria-label="Durata dei segmenti di trascrizione in secondi"
                    title={`Dividi la trascrizione in segmenti da ${segmentSeconds} secondi (3s – 30s)`}
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-gray-200 dark:bg-zinc-700 accent-purple-600"
                  />
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-[9px] font-mono text-gray-400 dark:text-zinc-500">0:03</span>
                    <span className="text-[9px] font-mono text-gray-400 dark:text-zinc-500">0:30</span>
                  </div>
                </div>
              </div>
              <div
                ref={listContainerRef}
                onWheel={markManualScroll}
                onTouchMove={markManualScroll}
                onPointerDown={markManualScroll}
                className="relative p-4 space-y-1 max-h-100 overflow-y-auto"
              >
                {groupedTranscript?.map((line, i) => {
                  const isActive = i === activeIndex;
                  return (
                    <div
                      key={i}
                      ref={(el) => {
                        segmentRefs.current[i] = el;
                      }}
                      aria-current={isActive ? "true" : undefined}
                      className={`flex gap-2 text-xs px-1.5 py-1 -mx-1.5 rounded-lg transition-colors ${
                        isActive ? "bg-purple-50 dark:bg-purple-950/50 ring-1 ring-purple-200 dark:ring-purple-800" : ""
                      }`}
                    >
                      <button
                        onClick={() => {
                          manualScrollUntilRef.current = 0;
                          setPlayerTime(line.time);
                          handleSeekTo(line.time);
                        }}
                        className="shrink-0 h-fit bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 px-1 rounded font-mono font-bold hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors"
                      >
                        {formatTimestamp(line.time)}
                      </button>
                      <span
                        className={
                          isActive
                            ? "font-semibold text-gray-900 dark:text-zinc-100"
                            : line.isKeyPoint
                              ? "font-bold text-gray-900 dark:text-zinc-100"
                              : "text-gray-600 dark:text-zinc-400"
                        }
                      >
                        {line.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

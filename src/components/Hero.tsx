"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, Zap, Shield, Sparkles } from "lucide-react";
import { useRef } from "react";
import Link from "next/link";
import AddToChromeButton from "./AddToChromeButton";

export default function Hero() {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, ease: "easeOut" as const },
    },
  };

  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  const blob1Y = useTransform(scrollYProgress, [0, 1], ["-5%", "5%"]);
  const blob2Y = useTransform(scrollYProgress, [0, 1], ["5%", "-5%"]);
  const blob3Y = useTransform(scrollYProgress, [0, 1], ["0%", "8%"]);

  // 48 episodi lunghi (oltre 20 minuti, niente Shorts) di podcast e interviste
  // in inglese su crescita personale, disciplina, motivazione e apprendimento:
  // Andrew Huberman, Mel Robbins, The Diary Of A CEO, Jocko Podcast, Lewis
  // Howes, Rich Roll, Tim Ferriss, Ali Abdaal, Daily Stoic, Mark Manson, Simon
  // Sinek, Ed Mylett, Brendon Burchard, Chris Williamson, Tom Bilyeu.
  // Scelti dicembre 2026 con la YouTube Data API (titoli filtrati per tema),
  // canali alternati così ogni riga mescola autori diversi; miniature
  // verificate (200).
  const ytThumbs = [
    "XViYVrtQgYo", "qyA5_uVIEy0", "9UfsMYCzwuQ", "OJUkCkDz1gI", "VHteXaxb5lk", "tUD2DaYMyY0", "URwlV0URyH0", "Y0-xv7bNVvU", "IQcMbsbrrTE", "8o4FwiST_Uo", "bFIR7s_TNzI", "3tFYbQfGJaI",
    "SzYQSHZ2kCs", "awBialpvOKk", "0o9HGhk8hXw", "2MVPbYbZ7ao", "B0uqpHvVwjw", "FRoQOzZRcpw", "7mV46zHreLI", "O_00ysamInM", "VRTTdp4Tc-Y", "f4r3aUiWpQY", "uRCskQbL1KY", "NIV3LP4eVqg",
    "MCsFfS5dU7w", "NyQu6rJVSXo", "QsFW3tn4SFA", "MqVTEJSLqr0", "M6KFJxYoot0", "-6PuYw92m1c", "LUZP83OdvXo", "CdoE9wOqzx0", "G7wWt-tBI1o", "BNRfzI6E1Es", "fwTVrJafRpE", "Uo77yoH4JrU",
    "b7toZmGJ_ho", "KVDs3-zuTyo", "N7rShowwYro", "3cbE498Pt3Y", "Y1yFz1DytDo", "szVXpM7VVMg", "UzA0WaXlNZ0", "7CbgMvXYpsM", "brzkTni-nTQ", "ZfN-FFHS0w4", "Xsm7KrMQtrQ", "mmNFcjmKI_0",
  ];
  const rows = [
    ytThumbs.slice(0, 12),
    ytThumbs.slice(12, 24),
    ytThumbs.slice(24, 36),
    ytThumbs.slice(36, 48),
  ];

  return (
    <section ref={sectionRef} className="min-h-screen flex flex-col items-center justify-center text-center px-6 pt-28 pb-16 md:pt-44 md:pb-20 overflow-hidden bg-white dark:bg-zinc-950" style={{ position: 'relative' }}>
      {/* Pannello a griglia con copertine YT — copre TUTTA la hero, brick-wall, scroll orizzontale continuo */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none" aria-hidden>
        {/* Dissolvenza ai bordi del pannello: maschera orizzontale (bordi di
            uscita/entrata dello scroll) + verticale (stacco sezione). La riga
            è triplicata per il loop, quindi il punto di cucitura è a -1/3. */}
        <div
          className="absolute inset-0 flex flex-col justify-center gap-2 md:gap-3 py-4 opacity-100"
          style={{
            WebkitMaskImage:
              "linear-gradient(to right, transparent, black 7%, black 93%, transparent), linear-gradient(to bottom, transparent, black 10%, black 90%, transparent)",
            WebkitMaskComposite: "source-in",
            maskImage:
              "linear-gradient(to right, transparent, black 7%, black 93%, transparent), linear-gradient(to bottom, transparent, black 10%, black 90%, transparent)",
            maskComposite: "intersect",
          }}
        >
          {rows.map((row, rowIdx) => {
            const isReverse = rowIdx % 2 === 1;
            return (
              <div
                key={rowIdx}
                className={`flex gap-3 md:gap-4 w-max will-change-transform ${
                  isReverse ? "animate-hero-scroll-right" : "animate-hero-scroll-left"
                }`}
                style={{
                  animationDuration: `${52 + (rowIdx % 3) * 8}s`,
                }}
              >
                {[...row, ...row, ...row].map((vid, i) => (
                  <div
                    key={`${rowIdx}-${i}-${vid}`}
                    className="shrink-0 w-[180px] md:w-[220px] lg:w-[244px] aspect-video rounded-lg overflow-hidden bg-gray-100 dark:bg-zinc-800 shadow-md ring-1 ring-black/10 dark:ring-white/10 opacity-95"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://img.youtube.com/vi/${vid}/mqdefault.jpg`}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                      draggable={false}
                    />
                  </div>
                ))}
              </div>
            );
          })}
        </div>
        {/* Velo coprente per leggibilità delle scritte sopra la griglia */}
        <div className="absolute inset-0 bg-white/75 dark:bg-zinc-950/70 backdrop-blur-[0.5px]" />
      </div>

      {/* Blobs decorativi dietro la griglia */}
      <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none opacity-40">
        <motion.div style={{ y: blob1Y }} className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-100/40 dark:bg-purple-900/18 rounded-full blur-[140px] animate-pulse" />
        <motion.div style={{ y: blob2Y }} className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-red-50/40 dark:bg-red-900/16 rounded-full blur-[120px]" />
        <motion.div style={{ y: blob3Y }} className="absolute top-[20%] right-[15%] w-[30%] h-[30%] bg-blue-50/30 dark:bg-blue-900/14 rounded-full blur-[100px]" />
      </div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-7xl min-[1920px]:max-w-[1680px] min-[2560px]:max-w-[1920px] w-full flex flex-col items-center relative z-10"
      >
        {/* Title */}
        <motion.h1
          variants={itemVariants}
          className="text-5xl md:text-6xl lg:text-7xl font-black leading-[1.1] text-gray-900 dark:text-gray-100 tracking-tight"
        >
          Smettila di rincorrere il tempo.{" "}
          <span className="relative inline-block">
            <span className="bg-clip-text text-transparent bg-linear-to-r from-purple-600 via-red-500 to-red-600">
              Trascrivi ore di video
            </span>

          </span>
          <br />
          <span className="text-gray-900 dark:text-gray-100">
            in pochi{" "}
            <span className="inline-block px-4 -mx-2 italic text-glow-pulse py-1">
              semplici secondi
            </span>
          </span>
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          variants={itemVariants}
          className="mt-8 text-xl md:text-2xl text-gray-900 dark:text-gray-100 max-w-3xl leading-relaxed font-bold tracking-tight"
        >
          Basta subire il <u>sovraccarico di informazioni</u>. La nostra IA distilla i
          <u>concetti chiave</u> da <u>video YouTube</u> e <u>documenti infiniti</u>, consegnandoti
          solo la <u>conoscenza che conta</u> per il tuo successo.
        </motion.p>

        {/* CTA Buttons */}
        <motion.div
          variants={itemVariants}
          className="mt-10 flex flex-col sm:flex-row flex-wrap gap-4 w-full max-w-2xl justify-center items-center"
        >
          <Link
            href="/chat"
            aria-label="Inizia ora a riassumere i tuoi video gratuitamente"
            className="group flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-gray-950 dark:bg-black text-white font-black text-base transition-all transform hover:-translate-y-1 hover:shadow-2xl active:scale-95 shadow-xl shadow-gray-950/20"
          >
            Prova Gratis
            <ArrowRight
              size={18}
              className="group-hover:translate-x-1 transition-transform"
            />
          </Link>
          <Link
            href="#demo"
            aria-label="Guarda la demo di Resumari"
            className="group flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-white text-gray-950 font-black text-base transition-all transform hover:-translate-y-1 hover:shadow-2xl active:scale-95 shadow-xl shadow-gray-500/20"
          >
            Guarda la demo
            <ArrowRight
              size={18}
              className="group-hover:translate-x-1 transition-transform"
            />
          </Link>
          <AddToChromeButton variant="hero" />
        </motion.div>

        {/* Trust Badges */}
        <motion.div
          variants={itemVariants}
          className="mt-16 flex flex-wrap justify-center gap-8 opacity-40 grayscale hover:grayscale-0 transition-all duration-500"
        >
          <div className="flex items-center gap-2 font-bold text-sm tracking-tighter uppercase">
            <Zap size={18} fill="currentColor" /> Turbo Processing
          </div>
          <div className="flex items-center gap-2 font-bold text-sm tracking-tighter uppercase">
            <Shield size={18} fill="currentColor" /> Secure Data
          </div>
          <div className="flex items-center gap-2 font-bold text-sm tracking-tighter uppercase">
            <Sparkles size={18} fill="currentColor" /> AI Powered
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
}

"use client";

import { useEffect, type MouseEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Trophy,
  Sparkles,
  TrendingUp,
  X,
  Shield,
  Radio,
  Headphones,
  PhoneOutgoing,
  Clock,
  Award,
  Volume2,
  Flame,
  Star,
  Crown,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { OdometerNumber } from "./OdometerNumber";
import { BroadcastStatusBadge } from "./StatusBadge";
import { playEntrance, unlockAudio } from "./sound";
import {
  formatTalkTime,
  getInitials,
  type DealClosedEvent,
  type EntranceStyleId,
  type SoundPack,
} from "./types";

interface StyleVisual {
  label: string;
  stamp: string;
  kicker: string;
  frame: string;
  glow: string;
  nameGradient: string;
  stampClass: string;
  chipClass: string;
  statClass: string;
  barClass: string;
  confetti: string[];
}

const STYLE_VISUALS: Record<EntranceStyleId, StyleVisual> = {
  wave: {
    label: "WAVE 2.0 Anthem",
    stamp: "WAVE!",
    kicker: "Ride the Wave",
    frame: "from-[#7FD6FF] via-[#2AA9FF] to-[#1E88E5]",
    glow: "radial-gradient(circle_at_50%_42%,rgba(42,169,255,0.42),transparent_52%),radial-gradient(circle_at_12%_12%,rgba(127,214,255,0.3),transparent_45%),radial-gradient(circle_at_88%_12%,rgba(30,136,229,0.34),transparent_45%)",
    nameGradient: "from-white via-[#BEE8FF] to-[#2AA9FF]",
    stampClass:
      "border-[#7FD6FF] bg-gradient-to-r from-[#7FD6FF] via-[#2AA9FF] to-[#1E88E5] text-slate-950",
    chipClass: "border-[#7FD6FF]/50 bg-[#2AA9FF]/20 text-[#BEE8FF]",
    statClass: "border-[#7FD6FF]/45 bg-gradient-to-b from-[#2AA9FF]/30 to-[#0B4FA8]/15",
    barClass: "from-[#0B4FA8] via-[#2AA9FF] to-[#7FD6FF]",
    confetti: ["#7FD6FF", "#2AA9FF", "#1E88E5", "#ffffff", "#0B4FA8"],
  },
  wwe: {
    label: "WWE Superstar Entrance",
    stamp: "SALE!",
    kicker: "Superstar Entrance",
    frame: "from-amber-300 via-red-500 to-amber-400",
    glow: "radial-gradient(circle_at_50%_42%,rgba(239,68,68,0.36),transparent_52%),radial-gradient(circle_at_12%_12%,rgba(251,191,36,0.3),transparent_45%),radial-gradient(circle_at_88%_12%,rgba(249,115,22,0.3),transparent_45%)",
    nameGradient: "from-white via-amber-200 to-red-400",
    stampClass:
      "border-amber-300 bg-gradient-to-r from-amber-300 via-yellow-200 to-red-400 text-slate-950",
    chipClass: "border-amber-300/50 bg-amber-500/20 text-amber-100",
    statClass: "border-amber-300/45 bg-gradient-to-b from-amber-400/25 to-red-500/10",
    barClass: "from-red-500 via-amber-400 to-yellow-200",
    confetti: ["#fbbf24", "#f87171", "#ffffff", "#fb923c", "#fde047"],
  },
  stadium: {
    label: "Stadium Tunnel Walk",
    stamp: "SCORE!",
    kicker: "Player of the Moment",
    frame: "from-sky-300 via-white to-emerald-300",
    glow: "radial-gradient(circle_at_50%_40%,rgba(56,189,248,0.36),transparent_52%),radial-gradient(circle_at_10%_10%,rgba(255,255,255,0.2),transparent_42%),radial-gradient(circle_at_90%_10%,rgba(16,185,129,0.28),transparent_45%)",
    nameGradient: "from-white via-sky-100 to-emerald-300",
    stampClass:
      "border-white bg-gradient-to-r from-sky-200 via-white to-emerald-200 text-slate-950",
    chipClass: "border-sky-300/50 bg-sky-500/20 text-sky-100",
    statClass: "border-sky-300/45 bg-gradient-to-b from-sky-400/25 to-emerald-500/10",
    barClass: "from-sky-400 via-white to-emerald-300",
    confetti: ["#38bdf8", "#ffffff", "#34d399", "#e2e8f0", "#22d3ee"],
  },
  neon: {
    label: "Neon Arcade",
    stamp: "COMBO!",
    kicker: "New High Score",
    frame: "from-fuchsia-400 via-cyan-400 to-violet-400",
    glow: "radial-gradient(circle_at_50%_42%,rgba(217,70,239,0.36),transparent_52%),radial-gradient(circle_at_12%_12%,rgba(34,211,238,0.32),transparent_45%),radial-gradient(circle_at_88%_12%,rgba(139,92,246,0.34),transparent_45%)",
    nameGradient: "from-white via-fuchsia-200 to-cyan-300",
    stampClass:
      "border-fuchsia-300 bg-gradient-to-r from-fuchsia-400 via-cyan-300 to-violet-400 text-slate-950",
    chipClass: "border-fuchsia-300/50 bg-fuchsia-500/20 text-fuchsia-100",
    statClass: "border-fuchsia-300/45 bg-gradient-to-b from-fuchsia-400/25 to-cyan-500/10",
    barClass: "from-fuchsia-500 via-cyan-400 to-violet-300",
    confetti: ["#e879f9", "#22d3ee", "#a78bfa", "#ffffff", "#f472b6"],
  },
  royal: {
    label: "Royal Gold Fanfare",
    stamp: "SOLD!",
    kicker: "Royal Decree",
    frame: "from-yellow-200 via-amber-400 to-yellow-500",
    glow: "radial-gradient(circle_at_50%_42%,rgba(250,204,21,0.34),transparent_52%),radial-gradient(circle_at_12%_12%,rgba(217,119,6,0.3),transparent_45%),radial-gradient(circle_at_88%_12%,rgba(253,224,71,0.26),transparent_45%)",
    nameGradient: "from-white via-yellow-100 to-amber-400",
    stampClass:
      "border-yellow-200 bg-gradient-to-r from-yellow-200 via-amber-300 to-yellow-400 text-slate-950",
    chipClass: "border-yellow-300/50 bg-yellow-500/20 text-yellow-100",
    statClass: "border-yellow-300/45 bg-gradient-to-b from-yellow-400/25 to-amber-600/10",
    barClass: "from-amber-500 via-yellow-300 to-yellow-100",
    confetti: ["#fde047", "#fbbf24", "#ffffff", "#f59e0b", "#fef08a"],
  },
};

const CONFETTI = Array.from({ length: 40 }, (_, i) => {
  const angle = (i / 40) * Math.PI * 2 + ((i % 4) * 0.19);
  const dist = 210 + ((i * 71) % 360);
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist * 0.72 + 170,
    size: 8 + (i % 5) * 3,
    delay: (i % 9) * 0.045,
    rot: (i * 41) % 360,
    round: i % 3 === 0,
  };
});

const CAMERA_FLASHES = Array.from({ length: 12 }, (_, i) => ({
  id: i,
  left: `${6 + ((i * 37) % 88)}%`,
  top: `${8 + ((i * 53) % 78)}%`,
  delay: 0.25 + i * 0.33,
}));

const EQUALIZER = [0.45, 0.85, 0.6, 1, 0.7, 0.95, 0.5, 0.8, 0.65, 0.9, 0.55, 0.75];

const PYRO_COLUMNS = [8, 22, 78, 92];

export interface SaleSpotlightTakeoverProps {
  event: DealClosedEvent | null;
  style?: EntranceStyleId;
  pack?: SoundPack | null;
  durationMs?: number;
  onDismiss?: () => void;
  connectionName?: string | null;
  source?: "live" | "sandbox";
  soundEnabled?: boolean;
}

export function SaleSpotlightTakeover({
  event,
  style = "wwe",
  pack = null,
  durationMs = 7000,
  onDismiss,
  connectionName,
  source = "live",
  soundEnabled = true,
}: SaleSpotlightTakeoverProps) {
  const reduceMotion = useReducedMotion();
  const vis = STYLE_VISUALS[style] ?? STYLE_VISUALS.wwe;

  // Entrance audio: custom pack links/voice when provided, otherwise the built-in synthesized theme
  useEffect(() => {
    if (!event || !soundEnabled) return;
    unlockAudio();
    const stop = playEntrance(
      style,
      {
        name: event.full_name,
        team: event.team,
        campaign: event.campaign_id,
        sales: event.new_sales_today,
        rank: event.new_rank,
        ext: event.extension,
        delta: event.delta,
      },
      pack
    );
    return () => stop();
  }, [event, soundEnabled, style, pack]);

  useEffect(() => {
    if (!event) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        e.stopPropagation();
        onDismiss?.();
      }
    }
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [event, onDismiss]);

  const jumped =
    event !== null && event.previous_rank !== null && event.new_rank < event.previous_rank;

  function handleBackdropClick(e: MouseEvent<HTMLDivElement>) {
    e.stopPropagation();
    onDismiss?.();
  }

  return (
    <AnimatePresence>
      {event && (
        <motion.div
          key={`${event.id}-${style}`}
          role="dialog"
          aria-modal="true"
          aria-live="assertive"
          aria-label={`Sale closed by ${event.full_name}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onClick={handleBackdropClick}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={0.18}
          onDragEnd={(_e, info) => {
            if (Math.abs(info.offset.y) > 120 || Math.abs(info.velocity.y) > 900) {
              onDismiss?.();
            }
          }}
          className="fixed inset-0 z-[125] flex cursor-pointer flex-col overflow-hidden bg-[#03050c] text-white select-none"
        >
          {/* ================= STYLE-SPECIFIC BACKDROP ================= */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-[#03050c]" />
            <div className="absolute inset-0" style={{ backgroundImage: vis.glow }} />
            <div className="absolute inset-0 broadcast-grid-bg opacity-30" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/85" />

            {/* --- WAVE 2.0: flowing brand-blue ribbons --- */}
            {style === "wave" && !reduceMotion && (
              <>
                {[0, 1, 2, 3].map((r) => (
                  <motion.div
                    key={r}
                    className="absolute -left-1/2 h-40 w-[200%] rounded-[100%] bg-gradient-to-r from-[#0B4FA8]/45 via-[#2AA9FF]/35 to-[#7FD6FF]/40 blur-md"
                    style={{ top: `${58 + r * 9}%` }}
                    animate={{ x: ["-10%", "10%", "-10%"], y: [0, -14, 0] }}
                    transition={{
                      duration: 5 + r,
                      delay: r * 0.4,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />
                ))}
                <motion.div
                  className="absolute left-1/2 top-[46%] h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#7FD6FF]/55"
                  initial={{ scale: 0.15, opacity: 0.95 }}
                  animate={{ scale: [0.15, 6.5], opacity: [0.95, 0] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
                />
              </>
            )}

            {/* --- WWE: pyro flame columns + strobes + smoke --- */}
            {style === "wwe" && !reduceMotion && (
              <>
                {PYRO_COLUMNS.map((left, i) => (
                  <motion.div
                    key={left}
                    className="absolute bottom-0 w-16 rounded-t-full bg-gradient-to-t from-amber-300 via-orange-500 to-transparent blur-md"
                    style={{ left: `${left}%` }}
                    initial={{ height: "0%", opacity: 0 }}
                    animate={{ height: ["0%", "62%", "34%", "58%"], opacity: [0, 1, 0.85, 1] }}
                    transition={{
                      duration: 1.5,
                      delay: i * 0.12,
                      repeat: Infinity,
                      repeatDelay: 0.5,
                      ease: "easeOut",
                    }}
                  />
                ))}
                {[0, 1, 2].map((r) => (
                  <motion.div
                    key={r}
                    className="absolute left-1/2 top-[46%] h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber-300/60"
                    initial={{ scale: 0.15, opacity: 0.95 }}
                    animate={{ scale: [0.15, 6.5], opacity: [0.95, 0] }}
                    transition={{ duration: 1.6, delay: r * 0.3, repeat: Infinity, ease: "easeOut" }}
                  />
                ))}
                <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
              </>
            )}

            {/* --- Stadium: sweeping floodlights + tunnel cone --- */}
            {style === "stadium" && !reduceMotion && (
              <>
                {[0, 1, 2, 3].map((b) => (
                  <motion.div
                    key={b}
                    className="absolute -top-24 h-[150vh] w-24 origin-top bg-gradient-to-b from-white/30 via-sky-200/10 to-transparent blur-md"
                    style={{ left: `${8 + b * 28}%` }}
                    animate={{ rotate: [-16 + b * 4, 16 - b * 4, -16 + b * 4] }}
                    transition={{
                      duration: 3.4,
                      delay: b * 0.35,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />
                ))}
                <motion.div
                  className="absolute left-1/2 top-0 h-full w-[44vw] -translate-x-1/2 bg-gradient-to-b from-sky-200/20 via-white/5 to-transparent blur-xl"
                  animate={{ opacity: [0.4, 0.85, 0.4] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                />
              </>
            )}

            {/* --- Neon: horizon grid + scanlines + glitch bars --- */}
            {style === "neon" && (
              <>
                <div
                  className="absolute inset-x-0 bottom-0 h-1/2 opacity-70"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgba(34,211,238,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(217,70,239,0.35) 1px, transparent 1px)",
                    backgroundSize: "56px 56px",
                    maskImage: "linear-gradient(to top, black 20%, transparent 90%)",
                    WebkitMaskImage: "linear-gradient(to top, black 20%, transparent 90%)",
                  }}
                />
                {!reduceMotion &&
                  [0, 1, 2].map((g) => (
                    <motion.div
                      key={g}
                      className="absolute inset-x-0 h-8 bg-gradient-to-r from-fuchsia-400/30 via-cyan-300/30 to-violet-400/30 mix-blend-screen"
                      initial={{ top: "0%" }}
                      animate={{ top: ["0%", "100%"] }}
                      transition={{
                        duration: 1.8,
                        delay: g * 0.55,
                        repeat: Infinity,
                        ease: "linear",
                      }}
                    />
                  ))}
                <div
                  className="absolute inset-0 opacity-25"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(to bottom, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0.12) 1px, transparent 1px, transparent 4px)",
                  }}
                />
              </>
            )}

            {/* --- Royal: curtains + rising gold particles + rays --- */}
            {style === "royal" && (
              <>
                <div className="absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-red-900/70 via-red-800/30 to-transparent" />
                <div className="absolute inset-y-0 right-0 w-1/4 bg-gradient-to-l from-red-900/70 via-red-800/30 to-transparent" />
                {!reduceMotion && (
                  <motion.div
                    className="absolute left-1/2 top-[46%] h-[150vmax] w-[150vmax] -translate-x-1/2 -translate-y-1/2"
                    style={{
                      background:
                        "repeating-conic-gradient(from 0deg, rgba(253,224,71,0) 0deg 5deg, rgba(253,224,71,0.10) 5deg 8deg)",
                      WebkitMaskImage:
                        "radial-gradient(circle, rgba(0,0,0,1) 8%, rgba(0,0,0,0) 58%)",
                      maskImage:
                        "radial-gradient(circle, rgba(0,0,0,1) 8%, rgba(0,0,0,0) 58%)",
                    }}
                    animate={{ rotate: 360 }}
                    transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
                  />
                )}
                {!reduceMotion &&
                  Array.from({ length: 16 }).map((_, i) => (
                    <motion.span
                      key={i}
                      className="absolute bottom-0 h-2 w-2 rounded-full bg-yellow-200 shadow-[0_0_12px_#fde047]"
                      style={{ left: `${5 + ((i * 23) % 90)}%` }}
                      initial={{ y: 0, opacity: 0 }}
                      animate={{ y: [0, -520 - (i % 5) * 60], opacity: [0, 1, 0] }}
                      transition={{
                        duration: 3 + (i % 4) * 0.5,
                        delay: (i % 6) * 0.3,
                        repeat: Infinity,
                        ease: "easeOut",
                      }}
                    />
                  ))}
              </>
            )}

            {/* Camera flash strobes (all styles) */}
            {!reduceMotion &&
              CAMERA_FLASHES.map((f) => (
                <motion.span
                  key={f.id}
                  className="absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white blur-xl"
                  style={{ left: f.left, top: f.top }}
                  initial={{ opacity: 0, scale: 0.2 }}
                  animate={{ opacity: [0, 0.8, 0], scale: [0.2, 1.5, 0.4] }}
                  transition={{ duration: 0.4, delay: f.delay, repeat: Infinity, repeatDelay: 3.4 }}
                />
              ))}

            {/* Confetti burst */}
            {!reduceMotion &&
              CONFETTI.map((p) => (
                <motion.span
                  key={p.id}
                  className={cn(
                    "absolute left-1/2 top-[46%] block",
                    p.round ? "rounded-full" : "rounded-[2px]"
                  )}
                  style={{
                    width: p.size,
                    height: p.round ? p.size : p.size * 0.55,
                    backgroundColor: vis.confetti[p.id % vis.confetti.length],
                    boxShadow: `0 0 14px ${vis.confetti[p.id % vis.confetti.length]}`,
                  }}
                  initial={{ x: 0, y: 0, opacity: 0, rotate: 0, scale: 0 }}
                  animate={{
                    x: p.x,
                    y: p.y,
                    opacity: [0, 1, 1, 0],
                    rotate: p.rot + 620,
                    scale: [0, 1.3, 1],
                  }}
                  transition={{
                    duration: 2.6,
                    delay: p.delay,
                    repeat: Infinity,
                    ease: "easeOut",
                    repeatDelay: 0.3,
                  }}
                />
              ))}

            {!reduceMotion && (
              <motion.div
                className="absolute inset-0 bg-white"
                initial={{ opacity: 0.95 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.55, ease: "easeOut" }}
              />
            )}
            <div className="vp-grain absolute inset-0 opacity-[0.07]" />
          </div>

          {/* ================= TOP BROADCAST BAR ================= */}
          <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-3 py-1 font-mono text-[11px] font-black uppercase tracking-[0.22em] text-white shadow-[0_0_24px_rgba(244,63,94,0.8)]">
                <span className="h-2 w-2 rounded-full bg-white animate-ping" />
                LIVE
              </span>
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.28em] text-slate-200">
                {vis.label}
                {pack ? ` · ${pack.name}` : ""}
                {connectionName ? ` · ${connectionName}` : ""}
              </span>
              {event.simulated && (
                <span className="rounded-md border border-amber-300/45 bg-amber-400/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-amber-200">
                  Demo Event
                </span>
              )}
              {source === "sandbox" && !event.simulated && (
                <span className="rounded-md border border-indigo-300/40 bg-indigo-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-indigo-200">
                  Sandbox
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {soundEnabled && (
                <span className="hidden items-end gap-[3px] sm:inline-flex" aria-hidden="true">
                  {EQUALIZER.map((h, i) => (
                    <span
                      key={i}
                      className="w-[4px] rounded-full bg-gradient-to-t from-emerald-400 via-cyan-300 to-amber-300 vp-equip-bar"
                      style={{ height: `${Math.round(h * 26)}px`, animationDelay: `${i * 0.07}s` }}
                    />
                  ))}
                  <Volume2 className="ml-1.5 h-4 w-4 text-emerald-300" />
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss?.();
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-md transition hover:bg-white/20 cursor-pointer"
                aria-label="Skip announcement"
              >
                Skip <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* ================= INDIVIDUAL SPOTLIGHT CARD ================= */}
          <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-2 sm:px-8">
            {/* Themed stamp slam */}
            <motion.div
              initial={{ scale: 3.4, opacity: 0, rotate: -22 }}
              animate={{ scale: 1, opacity: 1, rotate: -8 }}
              transition={{ type: "spring", stiffness: 260, damping: 14 }}
              className="relative z-20 mb-2"
            >
              <span
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl border-4 px-5 py-1 font-black italic tracking-tight shadow-[0_0_50px_rgba(251,191,36,0.75)]",
                  vis.stampClass
                )}
              >
                {style === "wwe" && <Flame className="h-6 w-6 fill-slate-950" />}
                {style === "stadium" && <Zap className="h-6 w-6 fill-slate-950" />}
                {(style === "neon" || style === "wave") && <Sparkles className="h-6 w-6" />}
                {style === "royal" && <Crown className="h-6 w-6 fill-slate-950" />}
                <span className="text-3xl sm:text-5xl">{vis.stamp}</span>
              </span>
            </motion.div>

            <motion.div
              initial={{ y: 90, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              transition={{ delay: 0.28, type: "spring", stiffness: 210, damping: 19 }}
              className={cn(
                "relative w-full max-w-5xl overflow-hidden rounded-3xl bg-gradient-to-r p-[2px] shadow-[0_30px_90px_-15px_rgba(251,191,36,0.5)]",
                vis.frame
              )}
            >
              <div className="relative overflow-hidden rounded-[22px] bg-[#060a14]/95 px-5 py-6 backdrop-blur-2xl sm:px-8 sm:py-7">
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ backgroundImage: vis.glow, opacity: 0.55 }}
                />
                {!reduceMotion && (
                  <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-broadcast-shimmer" />
                )}

                <div className="relative z-10 grid items-center gap-6 lg:grid-cols-12">
                  {/* Avatar medallion */}
                  <div className="flex flex-col items-center lg:col-span-3">
                    <motion.div
                      initial={{ scale: 0, rotate: -220 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ delay: 0.42, type: "spring", stiffness: 180, damping: 13 }}
                      className="relative"
                    >
                      <div
                        aria-hidden="true"
                        className="vp-lens-flare pointer-events-none absolute -inset-x-24 top-1/2 h-24 -translate-y-1/2 opacity-70 blur-[2px]"
                      />
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
                        className={cn(
                          "absolute -inset-3 rounded-full bg-[conic-gradient(from_0deg,#34d399,#22d3ee,#fbbf24,#f472b6,#34d399)] opacity-80 blur-[2px]"
                        )}
                      />
                      <div className="relative flex h-32 w-32 items-center justify-center rounded-full bg-slate-950 p-2 shadow-[0_0_60px_rgba(251,191,36,0.55)] sm:h-40 sm:w-40">
                        <div
                          className={cn(
                            "flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br font-mono text-4xl font-black tracking-tight text-slate-950 sm:text-5xl",
                            vis.frame
                          )}
                        >
                          {getInitials(event.full_name)}
                        </div>
                      </div>
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: [0, 1.4, 1] }}
                        transition={{ delay: 0.75, duration: 0.5 }}
                        className="absolute -right-2 -top-2 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-yellow-200 to-amber-400 text-slate-950 shadow-[0_0_28px_rgba(251,191,36,0.95)]"
                      >
                        <Trophy className="h-6 w-6 stroke-[2.4]" />
                      </motion.span>
                    </motion.div>

                    <span
                      className={cn(
                        "mt-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-black uppercase tracking-wider",
                        vis.chipClass
                      )}
                    >
                      <Star className="h-3.5 w-3.5 fill-current" />
                      Ext {event.extension}
                    </span>
                  </div>

                  {/* Name + identity */}
                  <div className="min-w-0 text-center lg:col-span-5 lg:text-left">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-black uppercase tracking-[0.42em] text-emerald-300">
                      <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                      {vis.kicker}
                    </span>

                    <h2 className="mt-1 flex flex-wrap justify-center text-4xl font-black leading-[1.02] tracking-tight lg:justify-start sm:text-6xl">
                      {event.full_name.split("").map((ch, i) => (
                        <motion.span
                          key={`${event.id}-n-${i}`}
                          initial={{ y: 60, opacity: 0, scale: 1.6 }}
                          animate={{ y: 0, opacity: 1, scale: 1 }}
                          transition={{
                            type: "spring",
                            stiffness: 300,
                            damping: 17,
                            delay: 0.5 + i * 0.028,
                          }}
                          className={cn(
                            "vp-chromatic inline-block bg-gradient-to-b bg-clip-text text-transparent drop-shadow-[0_8px_30px_rgba(251,191,36,0.4)]",
                            vis.nameGradient
                          )}
                        >
                          {ch === " " ? "\u00A0" : ch}
                        </motion.span>
                      ))}
                    </h2>

                    {event.agent_title && (
                      <p className="mt-1 font-mono text-xs font-bold uppercase tracking-[0.3em] text-amber-200/90">
                        {event.agent_title}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-white"
                        style={
                          event.team_color
                            ? {
                                borderColor: event.team_color,
                                backgroundColor: `${event.team_color}33`,
                              }
                            : undefined
                        }
                      >
                        <Shield
                          className="h-3.5 w-3.5"
                          style={event.team_color ? { color: event.team_color } : undefined}
                        />
                        Team {event.team}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/50 bg-emerald-500/20 px-3.5 py-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-emerald-100">
                        <Radio className="h-3.5 w-3.5 text-emerald-300" />
                        {event.campaign_id}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-slate-100">
                        <Headphones className="h-3.5 w-3.5 text-slate-300" />
                        ID {event.agent_id}
                      </span>
                      <BroadcastStatusBadge status={event.status} />
                    </div>
                  </div>

                  {/* Stat column */}
                  <div className="grid grid-cols-2 gap-2.5 lg:col-span-4">
                    <div
                      className={cn(
                        "col-span-2 rounded-2xl border p-3.5 text-center",
                        vis.statClass
                      )}
                    >
                      <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/90">
                        Sales Today
                      </p>
                      <OdometerNumber
                        value={event.new_sales_today}
                        className="mt-1 text-5xl font-black text-white sm:text-6xl"
                      />
                      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/80">
                        +{event.delta} just now
                      </p>
                    </div>

                    <div className="rounded-xl border border-white/15 bg-white/[0.05] p-3 text-center">
                      <p className="flex items-center justify-center gap-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-slate-300">
                        <Award className="h-3 w-3 text-amber-300" /> Rank
                      </p>
                      <div className="mt-0.5 flex items-center justify-center gap-1.5">
                        <span className="font-mono text-2xl font-black tabular-nums text-white">
                          #{event.new_rank}
                        </span>
                        {jumped && (
                          <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-300/60 bg-emerald-500/25 px-1.5 py-0.5 font-mono text-[10px] font-black text-emerald-200">
                            <TrendingUp className="h-3 w-3" />
                            {event.previous_rank}→{event.new_rank}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/15 bg-white/[0.05] p-3 text-center">
                      <p className="flex items-center justify-center gap-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-slate-300">
                        <PhoneOutgoing className="h-3 w-3 text-cyan-300" /> Calls
                      </p>
                      <OdometerNumber
                        value={event.calls_today}
                        className="mt-0.5 text-2xl font-black text-white"
                      />
                    </div>

                    <div className="rounded-xl border border-white/15 bg-white/[0.05] p-3 text-center">
                      <p className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-slate-300">
                        Conversion
                      </p>
                      <OdometerNumber
                        value={event.conversion_rate}
                        decimals={1}
                        suffix="%"
                        className="mt-0.5 text-2xl font-black text-cyan-200"
                      />
                    </div>

                    <div className="rounded-xl border border-white/15 bg-white/[0.05] p-3 text-center">
                      <p className="flex items-center justify-center gap-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-slate-300">
                        <Clock className="h-3 w-3 text-emerald-300" /> Talk
                      </p>
                      <p className="mt-0.5 font-mono text-xl font-black tabular-nums text-white">
                        {formatTalkTime(event.talk_time_sec)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* ================= BOTTOM TICKER + COUNTDOWN ================= */}
          <div className="relative z-10 mt-auto shrink-0">
            <div className="overflow-hidden border-y border-white/15 bg-black/65 py-2">
              <motion.div
                className="flex w-max gap-10 whitespace-nowrap font-mono text-xs font-extrabold uppercase tracking-[0.3em] text-amber-200 sm:text-sm"
                animate={reduceMotion ? undefined : { x: ["0%", "-50%"] }}
                transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
              >
                {Array.from({ length: 2 }).flatMap((_, dup) =>
                  Array.from({ length: 6 }).map((__, i) => (
                    <span key={`${dup}-${i}`} className="inline-flex items-center gap-3">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                      {event.full_name} · TEAM {event.team} · {event.campaign_id} ·{" "}
                      {event.new_sales_today} SALES TODAY · RANK #{event.new_rank}
                    </span>
                  ))
                )}
              </motion.div>
            </div>

            <div className="h-1.5 w-full bg-white/10">
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: durationMs / 1000, ease: "linear" }}
                style={{ transformOrigin: "left center" }}
                className={cn("h-full bg-gradient-to-r", vis.barClass)}
              />
            </div>
            <p className="py-2 text-center font-mono text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-400">
              Click anywhere or press Esc to skip
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

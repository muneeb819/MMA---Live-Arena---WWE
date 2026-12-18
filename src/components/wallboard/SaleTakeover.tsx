"use client";

import { useEffect, type MouseEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Trophy,
  Sparkles,
  TrendingUp,
  X,
  Users,
  PhoneCall,
  Headphones,
  Clock,
  Target,
  Award,
  Radio,
  Shield,
  PhoneOutgoing,
  Flame,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { OdometerNumber } from "./OdometerNumber";
import { BroadcastStatusBadge } from "./StatusBadge";
import { formatTalkTime, getInitials, type DealClosedEvent } from "./types";

const CONFETTI = Array.from({ length: 34 }, (_, i) => {
  const angle = (i / 34) * Math.PI * 2 + ((i % 3) * 0.21);
  const dist = 190 + ((i * 67) % 330);
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist * 0.78 + 150,
    size: 7 + (i % 5) * 3,
    color: ["#34d399", "#22d3ee", "#fbbf24", "#f472b6", "#ffffff"][i % 5],
    delay: (i % 8) * 0.05,
    rot: (i * 37) % 360,
    round: i % 3 === 0,
  };
});

const HEADLINE = "DEAL CLOSED!".split("");

export interface SaleTakeoverProps {
  event: DealClosedEvent | null;
  durationMs?: number;
  onDismiss?: () => void;
  connectionName?: string | null;
  source?: "live" | "sandbox";
}

export function SaleTakeover({
  event,
  durationMs = 5000,
  onDismiss,
  connectionName,
  source = "live",
}: SaleTakeoverProps) {
  const reduceMotion = useReducedMotion();

  // Esc dismisses the takeover without also exiting TV mode (capture phase stops propagation)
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
    event !== null &&
    event.previous_rank !== null &&
    event.new_rank < event.previous_rank;

  const target = event ? Math.max(1, event.daily_target) : 1;
  const floorPct = event
    ? Math.min(100, Math.max(0, (event.floor_sales_today / target) * 100))
    : 0;

  function handleBackdropClick(e: MouseEvent<HTMLDivElement>) {
    e.stopPropagation();
    onDismiss?.();
  }

  return (
    <AnimatePresence>
      {event && (
        <motion.div
          key={event.id}
          role="dialog"
          aria-modal="true"
          aria-live="assertive"
          aria-label={`Deal closed by ${event.full_name}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          onClick={handleBackdropClick}
          className="fixed inset-0 z-[120] flex cursor-pointer flex-col overflow-hidden bg-[#03060d] text-white select-none"
        >
          {/* ================= BROADCAST BACKDROP ================= */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_34%,rgba(16,185,129,0.46),transparent_56%),radial-gradient(circle_at_14%_86%,rgba(34,211,238,0.3),transparent_46%),radial-gradient(circle_at_88%_12%,rgba(251,191,36,0.3),transparent_44%),radial-gradient(circle_at_50%_100%,rgba(99,102,241,0.26),transparent_50%)]" />
            <div className="absolute inset-0 broadcast-grid-bg opacity-45" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/80" />

            {/* Rotating god rays behind medallion */}
            {!reduceMotion && (
              <motion.div
                className="absolute left-1/2 top-[34%] h-[150vmax] w-[150vmax] -translate-x-1/2 -translate-y-1/2"
                style={{
                  background:
                    "repeating-conic-gradient(from 0deg, rgba(255,255,255,0) 0deg 5deg, rgba(255,255,255,0.09) 5deg 8deg)",
                  WebkitMaskImage:
                    "radial-gradient(circle, rgba(0,0,0,1) 8%, rgba(0,0,0,0) 58%)",
                  maskImage:
                    "radial-gradient(circle, rgba(0,0,0,1) 8%, rgba(0,0,0,0) 58%)",
                }}
                animate={{ rotate: 360 }}
                transition={{ duration: 46, repeat: Infinity, ease: "linear" }}
              />
            )}

            {/* Sweeping stadium light beams */}
            {!reduceMotion &&
              [0, 1, 2].map((beam) => (
                <motion.div
                  key={beam}
                  className="absolute -inset-y-24 w-1/4 bg-gradient-to-r from-transparent via-white/10 to-transparent"
                  style={{ skewX: "-18deg" }}
                  initial={{ x: "-140%" }}
                  animate={{ x: ["-140%", "520%"] }}
                  transition={{
                    duration: 1.9,
                    delay: beam * 0.55,
                    repeat: Infinity,
                    ease: "easeInOut",
                    repeatDelay: 0.5,
                  }}
                />
              ))}

            {/* Expanding shockwave rings */}
            {!reduceMotion &&
              [0, 1, 2].map((ring) => (
                <motion.div
                  key={ring}
                  className="absolute left-1/2 top-[34%] h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-300/60"
                  initial={{ scale: 0.15, opacity: 0.95 }}
                  animate={{ scale: [0.15, 6.5], opacity: [0.95, 0] }}
                  transition={{
                    duration: 1.7,
                    delay: ring * 0.3,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                />
              ))}

            {/* Confetti / spark shower */}
            {!reduceMotion &&
              CONFETTI.map((p) => (
                <motion.span
                  key={p.id}
                  className={cn(
                    "absolute left-1/2 top-[34%] block",
                    p.round ? "rounded-full" : "rounded-[2px]"
                  )}
                  style={{
                    width: p.size,
                    height: p.round ? p.size : p.size * 0.55,
                    backgroundColor: p.color,
                    boxShadow: `0 0 12px ${p.color}`,
                  }}
                  initial={{ x: 0, y: 0, opacity: 0, rotate: 0, scale: 0 }}
                  animate={{
                    x: p.x,
                    y: p.y,
                    opacity: [0, 1, 1, 0],
                    rotate: p.rot + 540,
                    scale: [0, 1.25, 1],
                  }}
                  transition={{
                    duration: 2.4,
                    delay: p.delay,
                    repeat: Infinity,
                    ease: "easeOut",
                    repeatDelay: 0.35,
                  }}
                />
              ))}

            {/* Entry white flash */}
            {!reduceMotion && (
              <motion.div
                className="absolute inset-0 bg-white"
                initial={{ opacity: 0.9 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            )}
          </div>

          {/* ================= TOP BROADCAST BAR ================= */}
          <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-3 py-1 font-mono text-[11px] font-black uppercase tracking-[0.22em] text-white shadow-[0_0_24px_rgba(244,63,94,0.75)]">
                <span className="h-2 w-2 rounded-full bg-white animate-ping" />
                LIVE
              </span>
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.28em] text-slate-200">
                Sales Broadcast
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

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss?.();
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-md transition hover:bg-white/20 cursor-pointer"
              aria-label="Dismiss sale announcement"
            >
              Skip <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* ================= HERO CENTERPIECE ================= */}
          <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-5 py-2 text-center sm:px-8">
            {/* Kinetic headline slam */}
            <motion.div
              initial={{ scale: 0.25, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 240, damping: 15 }}
              className="flex flex-col items-center"
            >
              <span className="inline-flex items-center gap-2 font-mono text-xs font-black uppercase tracking-[0.55em] text-emerald-300 sm:text-sm">
                <Flame className="h-4 w-4 text-amber-300" />
                New Sale Made
              </span>
              <h2 className="mt-1.5 flex flex-wrap items-center justify-center font-black italic tracking-tight">
                {HEADLINE.map((char, i) => (
                  <motion.span
                    key={`${event.id}-h-${i}`}
                    initial={{ y: 70, opacity: 0, scale: 1.9, rotate: -10 }}
                    animate={{ y: 0, opacity: 1, scale: 1, rotate: 0 }}
                    transition={{
                      type: "spring",
                      stiffness: 320,
                      damping: 16,
                      delay: 0.08 + i * 0.035,
                    }}
                    className="inline-block bg-gradient-to-b from-white via-amber-200 to-amber-400 bg-clip-text text-5xl text-transparent drop-shadow-[0_10px_34px_rgba(251,191,36,0.5)] sm:text-7xl lg:text-8xl"
                  >
                    {char === " " ? "\u00A0" : char}
                  </motion.span>
                ))}
              </h2>
            </motion.div>

            {/* Agent medallion + name */}
            <div className="mt-4 flex flex-col items-center sm:mt-6">
              <motion.div
                initial={{ scale: 0, rotate: -200 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 190, damping: 14, delay: 0.2 }}
                className="relative"
              >
                <div className="absolute -inset-4 rounded-full bg-gradient-to-tr from-emerald-400 via-cyan-300 to-amber-300 opacity-75 blur-2xl animate-pulse" />
                <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-emerald-300 via-teal-400 to-cyan-500 p-1.5 shadow-[0_0_70px_rgba(52,211,153,0.85)] sm:h-36 sm:w-36">
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-slate-950 font-mono text-3xl font-black tracking-tight text-white sm:text-5xl">
                    {getInitials(event.full_name)}
                  </div>
                </div>
                <motion.span
                  initial={{ scale: 0, rotate: -45 }}
                  animate={{ scale: [0, 1.35, 1], rotate: 0 }}
                  transition={{ delay: 0.55, duration: 0.5, ease: "easeOut" }}
                  className="absolute -right-3 -top-3 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-200 to-amber-400 text-slate-950 shadow-[0_0_28px_rgba(251,191,36,0.95)] sm:h-14 sm:w-14"
                >
                  <Trophy className="h-6 w-6 stroke-[2.4] sm:h-7 sm:w-7" />
                </motion.span>
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.7, type: "spring", stiffness: 300, damping: 15 }}
                  className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-emerald-300/60 bg-slate-950 px-3 py-0.5 font-mono text-[11px] font-black uppercase tracking-wider text-emerald-300 shadow-[0_0_18px_rgba(16,185,129,0.6)] whitespace-nowrap"
                >
                  +{event.delta} SALE{event.delta > 1 ? "S" : ""}
                </motion.span>
              </motion.div>

              <motion.h3
                initial={{ y: 34, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.32, type: "spring", stiffness: 220, damping: 19 }}
                className="mt-6 max-w-full break-words text-4xl font-black tracking-tight text-white drop-shadow-[0_6px_34px_rgba(16,185,129,0.6)] sm:text-6xl lg:text-7xl"
              >
                {event.full_name}
              </motion.h3>

              {/* Identity chips: Team, Campaign, Extension, Agent ID, Live status */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45, duration: 0.35 }}
                className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5"
              >
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/50 bg-cyan-500/20 px-3.5 py-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-cyan-100 backdrop-blur-md sm:text-sm">
                  <Shield className="h-3.5 w-3.5 text-cyan-300" />
                  Team {event.team}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/50 bg-emerald-500/20 px-3.5 py-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-emerald-100 backdrop-blur-md sm:text-sm">
                  <Radio className="h-3.5 w-3.5 text-emerald-300" />
                  {event.campaign_id}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-slate-100 backdrop-blur-md sm:text-sm">
                  <Headphones className="h-3.5 w-3.5 text-slate-300" />
                  Ext {event.extension}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-slate-300 backdrop-blur-md sm:text-sm">
                  ID {event.agent_id}
                </span>
                <BroadcastStatusBadge status={event.status} />
              </motion.div>
            </div>

            {/* Big stat tiles */}
            <div className="mt-6 grid w-full max-w-5xl grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {[
                {
                  label: "Today's Sales",
                  icon: Trophy,
                  accent: "from-emerald-400/25 to-teal-500/10 border-emerald-300/50",
                  value: (
                    <OdometerNumber
                      value={event.new_sales_today}
                      className="text-4xl font-black text-emerald-200 sm:text-5xl"
                    />
                  ),
                  sub: `${event.conversion_rate.toFixed(1)}% conversion`,
                },
                {
                  label: "Floor Rank",
                  icon: Award,
                  accent: "from-amber-400/25 to-yellow-500/10 border-amber-300/50",
                  value: (
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-4xl font-black text-amber-200 tabular-nums sm:text-5xl">
                        #{event.new_rank}
                      </span>
                      {jumped && (
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-300/60 bg-emerald-500/25 px-2 py-0.5 font-mono text-xs font-black text-emerald-200">
                          <TrendingUp className="h-3.5 w-3.5" />
                          {event.previous_rank}→{event.new_rank}
                        </span>
                      )}
                    </div>
                  ),
                  sub: `of ${event.total_agents} agents`,
                },
                {
                  label: "Calls Today",
                  icon: PhoneOutgoing,
                  accent: "from-cyan-400/20 to-sky-500/10 border-cyan-300/40",
                  value: (
                    <OdometerNumber
                      value={event.calls_today}
                      className="text-3xl font-black text-white sm:text-4xl"
                    />
                  ),
                  sub: "dials handled",
                },
                {
                  label: "Talk Time",
                  icon: Clock,
                  accent: "from-indigo-400/20 to-violet-500/10 border-indigo-300/40",
                  value: (
                    <span className="font-mono text-3xl font-black tabular-nums text-white sm:text-4xl">
                      {formatTalkTime(event.talk_time_sec)}
                    </span>
                  ),
                  sub: "on the phone",
                },
                {
                  label: "Team / Campaign",
                  icon: Users,
                  accent: "from-rose-400/20 to-pink-500/10 border-rose-300/40",
                  value: (
                    <div className="flex items-baseline gap-1.5">
                      <OdometerNumber
                        value={event.team_sales_today}
                        className="text-3xl font-black text-white sm:text-4xl"
                      />
                      <span className="font-mono text-sm font-bold text-slate-400">/</span>
                      <OdometerNumber
                        value={event.campaign_sales_today}
                        className="text-2xl font-black text-rose-200 sm:text-3xl"
                      />
                    </div>
                  ),
                  sub: "team · campaign sales",
                },
              ].map((tile, i) => {
                const Icon = tile.icon;
                return (
                  <motion.div
                    key={tile.label}
                    initial={{ opacity: 0, y: 26, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      delay: 0.55 + i * 0.07,
                      type: "spring",
                      stiffness: 260,
                      damping: 20,
                    }}
                    className={cn(
                      "relative overflow-hidden rounded-2xl border bg-gradient-to-b p-3.5 text-left backdrop-blur-xl",
                      tile.accent
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-200">
                        {tile.label}
                      </span>
                      <Icon className="h-4 w-4 text-white/70" />
                    </div>
                    <div className="mt-1.5">{tile.value}</div>
                    <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-slate-300/80">
                      {tile.sub}
                    </p>
                  </motion.div>
                );
              })}
            </div>

            {/* Floor daily-target progress strip */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.95, duration: 0.4 }}
              className="mt-5 w-full max-w-4xl rounded-2xl border border-white/15 bg-black/45 p-3.5 backdrop-blur-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em]">
                <span className="inline-flex items-center gap-1.5 text-emerald-200">
                  <Target className="h-3.5 w-3.5 text-emerald-300" />
                  Floor Daily Target
                </span>
                <span className="text-slate-200">
                  <span className="text-white">{event.floor_sales_today}</span> / {target} sales ·{" "}
                  <span className="text-amber-300">{Math.round((event.floor_sales_today / target) * 100)}%</span>
                </span>
              </div>
              <div className="relative mt-2 h-3 w-full overflow-hidden rounded-full border border-white/15 bg-slate-950">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${floorPct}%` }}
                  transition={{ delay: 1.05, duration: 1.1, ease: "easeOut" }}
                  className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-emerald-500 via-cyan-400 to-amber-300"
                >
                  <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-broadcast-shimmer" />
                </motion.div>
              </div>
            </motion.div>
          </div>

          {/* ================= BOTTOM TICKER + COUNTDOWN ================= */}
          <div className="relative z-10 mt-auto shrink-0">
            <div className="overflow-hidden border-y border-white/15 bg-black/60 py-2">
              <motion.div
                className="flex w-max gap-10 whitespace-nowrap font-mono text-xs font-extrabold uppercase tracking-[0.3em] text-amber-200 sm:text-sm"
                animate={reduceMotion ? undefined : { x: ["0%", "-50%"] }}
                transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
              >
                {Array.from({ length: 2 }).flatMap((_, dup) =>
                  Array.from({ length: 6 }).map((__, i) => (
                    <span key={`${dup}-${i}`} className="inline-flex items-center gap-3">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                      NEW SALE · {event.full_name} · {event.campaign_id} · TEAM {event.team}
                      <PhoneCall className="h-3.5 w-3.5 text-cyan-300" />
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
                className="h-full bg-gradient-to-r from-emerald-400 via-cyan-300 to-amber-300"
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

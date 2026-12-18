"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Trophy, Sparkles, TrendingUp, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { OdometerNumber } from "./OdometerNumber";
import { getInitials, type DealClosedEvent } from "./types";

const SPARK_OFFSETS = [
  { x: -160, y: -38, delay: 0.05, color: "bg-emerald-300" },
  { x: -105, y: -52, delay: 0.12, color: "bg-cyan-300" },
  { x: -45, y: -44, delay: 0.08, color: "bg-amber-300" },
  { x: 40, y: -50, delay: 0.14, color: "bg-emerald-300" },
  { x: 112, y: -42, delay: 0.06, color: "bg-amber-200" },
  { x: 168, y: -34, delay: 0.18, color: "bg-cyan-300" },
];

export function DealClosedBanner({
  event,
  durationMs = 5000,
  onDismiss,
  placement = "fixed",
  className,
}: {
  event: DealClosedEvent | null;
  durationMs?: number;
  onDismiss?: () => void;
  /** "fixed" floats bottom-center of viewport; "sticky" anchors at bottom of scoreboard */
  placement?: "fixed" | "sticky";
  className?: string;
}) {
  const jumped =
    event &&
    event.previous_rank !== null &&
    event.new_rank < event.previous_rank;

  return (
    <div
      className={cn(
        "pointer-events-none z-50 flex w-full justify-center px-4",
        placement === "fixed"
          ? "fixed inset-x-0 bottom-5"
          : "sticky bottom-4 mt-4",
        className
      )}
      aria-live="assertive"
      aria-atomic="true"
    >
      <AnimatePresence mode="wait">
        {event && (
          <motion.div
            key={event.id}
            initial={{ y: 72, opacity: 0, scale: 0.92 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 56, opacity: 0, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 360, damping: 26, mass: 0.85 }}
            className="pointer-events-auto relative w-full max-w-2xl"
          >
            {/* Burst micro-particles */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center">
              {SPARK_OFFSETS.map((sp, i) => (
                <motion.span
                  key={i}
                  initial={{ x: 0, y: 12, scale: 0, opacity: 0 }}
                  animate={{
                    x: sp.x,
                    y: [12, sp.y, sp.y + 18],
                    scale: [0, 1.35, 0],
                    opacity: [0, 1, 0],
                  }}
                  transition={{ duration: 1.35, delay: sp.delay, ease: "easeOut" }}
                  className={cn("absolute h-2 w-2 rounded-full blur-[0.3px]", sp.color)}
                />
              ))}
            </div>

            {/* Outer luminous broadcast gradient frame */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-400 via-cyan-400 to-amber-300 p-[1.5px] shadow-[0_20px_60px_-10px_rgba(16,185,129,0.55),0_0_40px_rgba(34,211,238,0.28)]">
              <div className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[15px] bg-[#070d19]/95 px-5 py-3.5 backdrop-blur-2xl sm:flex-nowrap sm:px-6">
                {/* Ambient glow sweep */}
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_left,rgba(16,185,129,0.26),transparent_55%),radial-gradient(ellipse_at_right,rgba(251,191,36,0.18),transparent_50%)]" />
                <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/12 to-transparent animate-broadcast-shimmer" />

                {/* Left: Medallion + Agent Details */}
                <div className="relative z-10 flex min-w-0 items-center gap-3.5">
                  <motion.div
                    initial={{ rotate: -18, scale: 0.7 }}
                    animate={{ rotate: [0, -6, 6, 0], scale: 1 }}
                    transition={{ duration: 0.65, ease: "easeOut" }}
                    className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 via-teal-400 to-cyan-400 text-slate-950 shadow-[0_0_24px_rgba(52,211,153,0.65)]"
                  >
                    <Trophy className="h-6 w-6 stroke-[2.25]" />
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-300 text-slate-950 shadow">
                      <Zap className="h-3 w-3 fill-slate-950" />
                    </span>
                  </motion.div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.2em] text-emerald-300">
                        <Sparkles className="h-3 w-3 text-amber-300" />
                        Deal Closed!
                      </span>
                      <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200 border border-emerald-400/40">
                        +{event.delta} SALE{event.delta > 1 ? "S" : ""}
                      </span>
                      {jumped && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-400/20 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200 border border-amber-300/45">
                          <TrendingUp className="h-3 w-3" />
                          #{event.previous_rank} → #{event.new_rank}
                        </span>
                      )}
                      {event.simulated && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-slate-300">
                          Demo
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/10 font-mono text-[9.5px] font-bold text-white border border-white/15">
                        {getInitials(event.full_name)}
                      </span>
                      <p className="truncate text-lg font-bold tracking-tight text-white sm:text-xl">
                        {event.full_name}
                      </p>
                      <span className="rounded-md border border-cyan-400/30 bg-cyan-500/12 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-cyan-200">
                        {event.campaign_id}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Updated Sales Count Odometer */}
                <div className="relative z-10 flex shrink-0 items-center gap-3 pl-2">
                  <div className="text-right">
                    <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                      Today&apos;s Total
                    </p>
                    <div className="mt-0.5 flex items-baseline justify-end gap-1">
                      <OdometerNumber
                        value={event.new_sales_today}
                        className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-b from-white via-emerald-200 to-emerald-400"
                      />
                      <span className="font-mono text-[11px] font-bold uppercase text-emerald-300/90">
                        sales
                      </span>
                    </div>
                  </div>

                  {onDismiss && (
                    <button
                      type="button"
                      onClick={onDismiss}
                      className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 transition hover:bg-white/15 hover:text-white cursor-pointer"
                      aria-label="Dismiss celebration banner"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* 5-second countdown retract bar */}
                <motion.div
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: durationMs / 1000, ease: "linear" }}
                  style={{ transformOrigin: "left center" }}
                  className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-emerald-400 via-cyan-300 to-amber-300"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

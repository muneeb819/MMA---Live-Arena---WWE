"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Sparkles, Trophy, Crown, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MilestoneEvent } from "./types";

export function MilestoneOverlay({
  milestone,
  durationMs = 4200,
  onDismiss,
}: {
  milestone: MilestoneEvent | null;
  durationMs?: number;
  onDismiss?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const isLeader = milestone?.kind === "leader";

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-24 z-[110] flex justify-center px-4"
      aria-live="polite"
    >
      <AnimatePresence mode="wait">
        {milestone && (
          <motion.div
            key={milestone.id}
            initial={{ y: -80, opacity: 0, scale: 0.86 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -60, opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
            className="pointer-events-auto relative w-full max-w-xl"
          >
            <div
              className={cn(
                "relative overflow-hidden rounded-2xl p-[1.5px] shadow-[0_20px_60px_-12px_rgba(251,191,36,0.55)]",
                isLeader
                  ? "bg-gradient-to-r from-yellow-200 via-amber-400 to-orange-400"
                  : "bg-gradient-to-r from-emerald-400 via-cyan-400 to-amber-300"
              )}
            >
              <div className="relative overflow-hidden rounded-[15px] bg-[#070c18]/95 px-5 py-4 text-white backdrop-blur-2xl">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_left,rgba(251,191,36,0.28),transparent_55%),radial-gradient(ellipse_at_right,rgba(16,185,129,0.22),transparent_50%)]" />
                {!reduceMotion && (
                  <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-broadcast-shimmer" />
                )}

                <div className="relative z-10 flex items-center gap-4">
                  <motion.div
                    initial={{ rotate: -30, scale: 0.6 }}
                    animate={{ rotate: [0, -8, 8, 0], scale: 1 }}
                    transition={{ duration: 0.7, ease: "easeOut" }}
                    className={cn(
                      "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-slate-950 shadow-lg",
                      isLeader
                        ? "bg-gradient-to-br from-yellow-200 via-amber-300 to-orange-400 shadow-[0_0_30px_rgba(251,191,36,0.8)]"
                        : "bg-gradient-to-br from-emerald-300 via-teal-400 to-cyan-400 shadow-[0_0_30px_rgba(52,211,153,0.75)]"
                    )}
                  >
                    {isLeader ? <Crown className="h-7 w-7" /> : <Trophy className="h-7 w-7" />}
                  </motion.div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] font-black uppercase tracking-[0.26em] text-amber-300">
                        <Sparkles className="h-3 w-3" />
                        {isLeader ? "New Leader" : "Floor Milestone"}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-2xl font-black italic tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white via-amber-200 to-amber-400 sm:text-3xl">
                      {milestone.title}
                    </p>
                    <p className="truncate text-xs text-slate-300">{milestone.subtitle}</p>
                  </div>

                  {onDismiss && (
                    <button
                      type="button"
                      onClick={onDismiss}
                      className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-300 transition hover:bg-white/15 hover:text-white cursor-pointer"
                      aria-label="Dismiss milestone"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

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

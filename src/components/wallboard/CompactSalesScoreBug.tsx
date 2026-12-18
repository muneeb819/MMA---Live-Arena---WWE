"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Crown,
  Target,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Maximize2,
  X,
  Pencil,
  Check,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { OdometerNumber } from "./OdometerNumber";
import { getInitials, type RankedLiveAgent, type VicidialCampaignStats } from "./types";

export interface CompactSalesScoreBugProps {
  stats: VicidialCampaignStats;
  topCloser: RankedLiveAgent | null;
  onUpdateTarget?: (next: number) => void;
  onClose?: () => void;
  defaultCollapsed?: boolean;
  className?: string;
}

export function CompactSalesScoreBug({
  stats,
  topCloser,
  onUpdateTarget,
  onClose,
  defaultCollapsed = false,
  className,
}: CompactSalesScoreBugProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState(String(stats.daily_target));

  const target = Math.max(1, stats.daily_target);
  const actual = stats.total_sales;
  const pctRaw = (actual / target) * 100;
  const pctClamped = Math.min(100, Math.max(0, pctRaw));
  const goalReached = actual >= target;
  const remaining = Math.max(0, target - actual);
  const surplus = Math.max(0, actual - target);

  function saveTarget(e: FormEvent) {
    e.preventDefault();
    const parsed = Number(targetDraft);
    if (Number.isFinite(parsed) && parsed >= 1 && onUpdateTarget) {
      onUpdateTarget(Math.round(parsed));
    }
    setEditingTarget(false);
  }

  return (
    <div
      className={cn(
        "fixed bottom-14 right-4 z-40 max-w-[calc(100vw-2rem)]",
        className
      )}
    >
      <motion.div
        layout
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={0.25}
        onDragEnd={(_e, info) => {
          if (info.offset.y > 90 && onClose) onClose();
        }}
        transition={{ type: "spring", stiffness: 380, damping: 32 }}
        className={cn(
          "overflow-hidden rounded-2xl border bg-[#070c18]/92 text-white backdrop-blur-2xl shadow-[0_20px_50px_-12px_rgba(2,6,23,0.75)]",
          goalReached
            ? "border-amber-300/50 shadow-[0_20px_50px_-10px_rgba(251,191,36,0.3)]"
            : "border-white/15"
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {collapsed ? (
            <motion.button
              key="collapsed"
              type="button"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.16 }}
              onClick={() => setCollapsed(false)}
              className="flex items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-white/[0.04] cursor-pointer"
              aria-label="Expand Daily Sales Score Bug"
            >
              <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1 font-mono text-sm font-extrabold">
                  <OdometerNumber value={actual} className="text-emerald-300" />
                  <span className="text-slate-500 text-xs">/</span>
                  <span className="text-slate-300 text-xs">{target}</span>
                </div>
                <div className="mt-1 h-1 w-20 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    animate={{ width: `${pctClamped}%` }}
                    transition={{ type: "spring", stiffness: 240, damping: 26 }}
                    className="h-full rounded-full bg-gradient-to-r from-[#1E88E5] to-[#7FD6FF]"
                  />
                </div>
              </div>
              {topCloser && (
                <span className="hidden items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 sm:inline-flex">
                  <Crown className="h-3 w-3 text-amber-300" />
                  {topCloser.full_name.split(" ")[0]}
                </span>
              )}
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
            </motion.button>
          ) : (
            <motion.div
              key="expanded"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.18 }}
              className="relative w-[308px] p-4"
            >
              {/* Ambient gradient sheen */}
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(42,169,255,0.24),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(11,79,168,0.2),transparent_55%)]" />

              <div className="relative z-10">
                {/* HUD Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="relative flex h-2 w-2 items-center justify-center">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    </span>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-slate-300">
                      Sales Score Bug
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link
                      href="/wallboard"
                      className="rounded-md border border-white/10 bg-white/5 p-1 text-slate-300 transition hover:border-cyan-400/40 hover:bg-cyan-500/15 hover:text-cyan-200"
                      title="Open Full Sales Command Center"
                      aria-label="Open Full Wallboard"
                    >
                      <Maximize2 className="h-3 w-3" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setCollapsed(true)}
                      className="rounded-md border border-white/10 bg-white/5 p-1 text-slate-300 transition hover:bg-white/12 hover:text-white cursor-pointer"
                      title="Collapse Score Bug"
                      aria-label="Collapse Score Bug"
                    >
                      <ChevronDown className="h-3 w-3" />
                    </button>
                    {onClose && (
                      <button
                        type="button"
                        onClick={onClose}
                        className="rounded-md border border-white/10 bg-white/5 p-1 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
                        title="Hide Score Bug (re-enable via HUD button in ticker)"
                        aria-label="Hide Score Bug"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Actual vs Target Row */}
                <div className="mt-3 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      Actual vs. Target
                    </p>
                    <div className="mt-0.5 flex items-baseline gap-1.5">
                      <OdometerNumber
                        value={actual}
                        className={cn(
                          "text-3xl font-extrabold tracking-tight",
                          goalReached ? "text-amber-300" : "text-white"
                        )}
                      />
                      <span className="font-mono text-sm text-slate-500">/</span>
                      {editingTarget ? (
                        <form onSubmit={saveTarget} className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={100000}
                            value={targetDraft}
                            onChange={(e) => setTargetDraft(e.target.value)}
                            autoFocus
                            className="w-16 rounded border border-cyan-400/50 bg-slate-900 px-1.5 py-0.5 font-mono text-xs text-white focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="rounded bg-emerald-500 p-1 text-slate-950 hover:bg-emerald-400 cursor-pointer"
                            aria-label="Save target"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setTargetDraft(String(target));
                            setEditingTarget(true);
                          }}
                          disabled={!onUpdateTarget}
                          className="group inline-flex items-center gap-1 font-mono text-sm font-semibold text-slate-300 hover:text-cyan-200 cursor-pointer disabled:cursor-default"
                          title="Click to adjust daily sales target"
                        >
                          <OdometerNumber value={target} />
                          {onUpdateTarget && (
                            <Pencil className="h-2.5 w-2.5 text-slate-500 opacity-0 transition group-hover:opacity-100" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-xs font-bold",
                      goalReached
                        ? "border-amber-300/50 bg-amber-400/20 text-amber-200"
                        : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                    )}
                  >
                    {goalReached && <Sparkles className="h-3 w-3 text-amber-300" />}
                    {Math.round(pctRaw)}%
                  </span>
                </div>

                {/* Animated Progress Bar */}
                <div className="relative mt-2.5 h-2.5 w-full overflow-hidden rounded-full border border-white/10 bg-slate-900/90">
                  <motion.div
                    initial={false}
                    animate={{ width: `${pctClamped}%` }}
                    transition={{ type: "spring", stiffness: 200, damping: 26 }}
                    className={cn(
                      "relative h-full overflow-hidden rounded-full",
                      goalReached
                        ? "bg-gradient-to-r from-[#2AA9FF] via-amber-300 to-yellow-200"
                        : "bg-gradient-to-r from-[#0B4FA8] via-[#1E88E5] to-[#7FD6FF]"
                    )}
                  >
                    <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent animate-broadcast-shimmer" />
                  </motion.div>
                  {/* Milestone ticks */}
                  <span className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-white/15" />
                  <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-white/15" />
                  <span className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-white/15" />
                </div>

                {/* Secondary telemetry row */}
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="flex items-center justify-between rounded-lg border border-white/8 bg-white/[0.04] px-2.5 py-1.5">
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <TrendingUp className="h-3 w-3 text-cyan-300" />
                      Conv %
                    </span>
                    <OdometerNumber
                      value={stats.conversion_rate}
                      decimals={1}
                      suffix="%"
                      className="font-bold text-cyan-200"
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-white/8 bg-white/[0.04] px-2.5 py-1.5">
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Target className="h-3 w-3 text-emerald-300" />
                      {goalReached ? "Over" : "To Go"}
                    </span>
                    <OdometerNumber
                      value={goalReached ? surplus : remaining}
                      prefix={goalReached ? "+" : ""}
                      className={cn("font-bold", goalReached ? "text-amber-300" : "text-white")}
                    />
                  </div>
                </div>

                {/* Highlighted Top Closer Badge */}
                {topCloser && (
                  <div className="mt-3 flex items-center justify-between gap-2.5 rounded-xl border border-amber-300/30 bg-gradient-to-r from-amber-500/14 via-amber-400/8 to-transparent px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 font-mono text-xs font-black text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.45)]">
                        {getInitials(topCloser.full_name)}
                        <Crown className="absolute -right-1.5 -top-1.5 h-3.5 w-3.5 fill-amber-300 text-slate-950 drop-shadow" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-amber-300">
                          Top Closer · #1
                        </p>
                        <p className="truncate text-xs font-bold text-white">
                          {topCloser.full_name}
                        </p>
                        <p className="truncate font-mono text-[9.5px] text-slate-400">
                          {topCloser.campaign_id}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <OdometerNumber
                        value={topCloser.sales_today}
                        className="text-lg font-extrabold text-amber-200"
                      />
                      <p className="font-mono text-[9px] uppercase text-amber-300/75">sales</p>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

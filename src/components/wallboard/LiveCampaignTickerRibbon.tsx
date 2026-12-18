"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  Users,
  PhoneCall,
  PhoneOutgoing,
  Clock,
  AlertTriangle,
  Trophy,
  Tv,
  ChevronUp,
  ChevronDown,
  Gauge,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { OdometerNumber } from "./OdometerNumber";
import { LiveSyncHeartbeat } from "./StatusBadge";
import type { VicidialCampaignStats } from "./types";

export interface LiveCampaignTickerRibbonProps {
  stats: VicidialCampaignStats;
  syncState: "synced" | "syncing" | "error";
  paused?: boolean;
  source: "live" | "sandbox";
  hasSimulation?: boolean;
  pollIntervalMs?: number;
  isWallboardPage?: boolean;
  scoreBugVisible?: boolean;
  onToggleScoreBug?: () => void;
  onEnterTvMode?: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  className?: string;
}

export function LiveCampaignTickerRibbon({
  stats,
  syncState,
  paused = false,
  source,
  hasSimulation = false,
  pollIntervalMs = 3000,
  isWallboardPage = false,
  scoreBugVisible = true,
  onToggleScoreBug,
  onEnterTvMode,
  collapsed = false,
  onToggleCollapsed,
  className,
}: LiveCampaignTickerRibbonProps) {
  const dropWarning = stats.drop_percentage > 3.0;
  const activeTotal = Math.max(1, stats.incall_count + stats.ready_count);
  const incallShare = Math.round((stats.incall_count / activeTotal) * 100);

  if (collapsed && onToggleCollapsed) {
    return (
      <div
        className={cn(
          "flex items-center justify-between border-b border-white/10 bg-[#070b14]/95 px-4 py-1 text-[11px] text-slate-300 backdrop-blur-xl sm:px-6",
          className
        )}
      >
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
          <LiveSyncHeartbeat
            syncState={syncState}
            paused={paused}
            source={source}
            hasSimulation={hasSimulation}
            intervalMs={pollIntervalMs}
            compact
          />
          <span className="font-mono text-[10.5px] text-slate-400 whitespace-nowrap">
            {stats.total_sales}/{stats.daily_target} sales · {stats.incall_count} in-call ·{" "}
            <span className={dropWarning ? "font-bold text-rose-400" : "text-slate-300"}>
              {stats.drop_percentage.toFixed(1)}% drop
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10.5px] font-medium text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
        >
          Expand Ticker <ChevronDown className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden border-b border-white/10 bg-[#070c17]/95 text-slate-100 backdrop-blur-2xl shadow-[0_8px_28px_-12px_rgba(2,6,23,0.7)]",
        dropWarning && "border-b-rose-500/60",
        className
      )}
      role="region"
      aria-label="Live VICIdial campaign telemetry ticker"
    >
      {/* Subtle luminous ambient edge */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 opacity-75 transition-opacity duration-500",
          dropWarning
            ? "bg-[radial-gradient(ellipse_at_right,rgba(244,63,94,0.22),transparent_50%),radial-gradient(ellipse_at_left,rgba(16,185,129,0.12),transparent_40%)]"
            : "bg-[radial-gradient(ellipse_at_left,rgba(16,185,129,0.14),transparent_38%),radial-gradient(ellipse_at_center,rgba(34,211,238,0.08),transparent_45%),radial-gradient(ellipse_at_right,rgba(99,102,241,0.14),transparent_38%)]"
        )}
      />

      <div className="relative z-10 flex min-w-0 items-center justify-between gap-3 px-4 py-2 sm:px-6">
        {/* Scrollable metrics track */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 overflow-x-auto no-scrollbar sm:gap-3">
          <LiveSyncHeartbeat
            syncState={syncState}
            paused={paused}
            source={source}
            hasSimulation={hasSimulation}
            intervalMs={pollIntervalMs}
            compact
          />

          <span className="h-4 w-px shrink-0 bg-white/12" aria-hidden="true" />

          {/* Logged-In Agents */}
          <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/8 bg-white/[0.04] px-2.5 py-1 whitespace-nowrap">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Logged In
            </span>
            <OdometerNumber
              value={stats.logged_in_agents}
              className="ml-0.5 text-xs font-bold text-white"
            />
          </div>

          {/* In-Call vs Ready Split */}
          <div className="flex shrink-0 items-center gap-2 rounded-lg border border-white/8 bg-white/[0.04] px-2.5 py-1 whitespace-nowrap">
            <div className="flex items-center gap-1">
              <PhoneCall className="h-3 w-3 text-emerald-400" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
                In-Call
              </span>
              <OdometerNumber
                value={stats.incall_count}
                className="text-xs font-bold text-emerald-300"
              />
            </div>
            <div className="hidden h-1.5 w-10 overflow-hidden rounded-full bg-cyan-500/30 xl:block">
              <motion.div
                animate={{ width: `${incallShare}%` }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
                className="h-full rounded-full bg-emerald-400"
              />
            </div>
            <span className="text-[10px] text-slate-600 xl:hidden">/</span>
            <div className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300/80">
                Ready
              </span>
              <OdometerNumber
                value={stats.ready_count}
                className="text-xs font-bold text-cyan-300"
              />
            </div>
          </div>

          {/* Total Dialed Calls */}
          <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/8 bg-white/[0.04] px-2.5 py-1 whitespace-nowrap">
            <PhoneOutgoing className="h-3.5 w-3.5 text-indigo-300" />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Dialed
            </span>
            <OdometerNumber
              value={stats.total_dialed_calls}
              className="ml-0.5 text-xs font-bold text-white"
            />
          </div>

          {/* Calls Waiting */}
          <div
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 whitespace-nowrap transition-colors",
              stats.calls_waiting >= 5
                ? "border-rose-400/45 bg-rose-500/15"
                : stats.calls_waiting > 0
                  ? "border-amber-400/35 bg-amber-500/12"
                  : "border-white/8 bg-white/[0.04]"
            )}
          >
            <Clock
              className={cn(
                "h-3.5 w-3.5",
                stats.calls_waiting >= 5
                  ? "text-rose-300"
                  : stats.calls_waiting > 0
                    ? "text-amber-300"
                    : "text-slate-400"
              )}
            />
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              Waiting
            </span>
            <OdometerNumber
              value={stats.calls_waiting}
              className={cn(
                "ml-0.5 text-xs font-bold",
                stats.calls_waiting >= 5
                  ? "text-rose-200"
                  : stats.calls_waiting > 0
                    ? "text-amber-200"
                    : "text-white"
              )}
            />
          </div>

          {/* Drop Rate % — pulsing red warning state when > 3.0% */}
          <div
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 whitespace-nowrap transition-colors",
              dropWarning
                ? "animate-drop-alert bg-rose-600/25 text-rose-100"
                : "border-white/8 bg-white/[0.04]"
            )}
          >
            {dropWarning ? (
              <motion.span
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 0.9, repeat: Infinity }}
                className="inline-flex"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-rose-300" />
              </motion.span>
            ) : (
              <AlertTriangle className="h-3 w-3 text-slate-400" />
            )}
            <span
              className={cn(
                "text-[10px] font-semibold uppercase tracking-wider",
                dropWarning ? "text-rose-200" : "text-slate-400"
              )}
            >
              Drop Rate
            </span>
            <OdometerNumber
              value={stats.drop_percentage}
              decimals={1}
              suffix="%"
              className={cn(
                "ml-0.5 text-xs font-extrabold",
                dropWarning ? "text-rose-100" : "text-emerald-300"
              )}
            />
            {dropWarning && (
              <span className="rounded bg-rose-500 px-1 py-0.5 font-mono text-[8.5px] font-black uppercase tracking-widest text-white">
                HIGH
              </span>
            )}
          </div>
        </div>

        {/* Right: Quick Mode Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          {!isWallboardPage && onToggleScoreBug && (
            <button
              type="button"
              onClick={onToggleScoreBug}
              className={cn(
                "hidden items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-medium transition whitespace-nowrap cursor-pointer md:inline-flex",
                scoreBugVisible
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                  : "border-white/12 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
              )}
              title="Toggle Floating Sales Score Bug HUD"
            >
              <Gauge className="h-3 w-3" />
              HUD
            </button>
          )}

          {!isWallboardPage ? (
            <Link
              href="/wallboard"
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 px-2.5 py-1 text-[10.5px] font-semibold text-cyan-100 transition hover:brightness-125 whitespace-nowrap"
            >
              <Trophy className="h-3 w-3 text-amber-300" />
              <span className="hidden sm:inline">Wallboard</span>
            </Link>
          ) : (
            onEnterTvMode && (
              <button
                type="button"
                onClick={onEnterTvMode}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-cyan-100 hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
              >
                <Tv className="h-3 w-3" />
                TV Mode
              </button>
            )
          )}

          {onToggleCollapsed && !isWallboardPage && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="rounded-lg border border-white/10 bg-white/5 p-1 text-slate-400 transition hover:bg-white/12 hover:text-white cursor-pointer"
              aria-label="Minimize live campaign ticker"
              title="Minimize ticker ribbon"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

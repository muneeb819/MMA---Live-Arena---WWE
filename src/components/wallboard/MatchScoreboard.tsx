"use client";

import { motion } from "framer-motion";
import {
  Trophy,
  Target,
  TrendingUp,
  PhoneCall,
  Clock,
  AlertTriangle,
  Users,
  Flame,
  Activity,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { OdometerNumber } from "./OdometerNumber";
import { LiveSyncHeartbeat } from "./StatusBadge";
import type { RankedLiveAgent, VicidialCampaignStats } from "./types";

export interface MatchScoreboardProps {
  stats: VicidialCampaignStats;
  topCloser: RankedLiveAgent | null;
  syncState: "synced" | "syncing" | "error";
  source: "live" | "sandbox";
  hasSimulation?: boolean;
  pollIntervalMs?: number;
  saleFlash?: boolean;
  connectionName?: string | null;
  className?: string;
}

function getOversLabel(): { overs: string; hours: number } {
  const now = new Date();
  const hours = now.getHours() + now.getMinutes() / 60;
  const whole = Math.floor(hours);
  const balls = Math.min(5, Math.floor(((hours - whole) * 60) / 10));
  return { overs: `${whole}.${balls}`, hours };
}

export function MatchScoreboard({
  stats,
  topCloser,
  syncState,
  source,
  hasSimulation,
  pollIntervalMs = 3000,
  saleFlash = false,
  connectionName,
  className,
}: MatchScoreboardProps) {
  const target = Math.max(1, stats.daily_target);
  const sales = stats.total_sales;
  const pctRaw = (sales / target) * 100;
  const pctClamped = Math.min(100, Math.max(0, pctRaw));
  const goalReached = sales >= target;
  const dropWarning = stats.drop_percentage > 3;

  const { overs, hours } = getOversLabel();
  const runRate = hours > 0.25 ? sales / hours : sales;
  const hoursLeft = Math.max(0.25, 24 - hours);
  const requiredRate = goalReached ? 0 : Math.max(0, (target - sales) / hoursLeft);

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-2xl border border-white/15 bg-[#070c18]/90 text-white shadow-[0_24px_70px_-24px_rgba(0,0,0,0.85)] backdrop-blur-2xl",
        className
      )}
      aria-label="Live sales match scoreboard"
    >
      {/* Stadium lighting */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_0%,rgba(42,169,255,0.3),transparent_48%),radial-gradient(ellipse_at_88%_0%,rgba(30,136,229,0.26),transparent_46%),radial-gradient(ellipse_at_50%_120%,rgba(11,79,168,0.32),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 broadcast-grid-bg opacity-40" />
      <div className="pointer-events-none absolute -inset-y-16 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/8 to-transparent vp-beam" />
      {saleFlash && (
        <div className="pointer-events-none absolute inset-0 bg-emerald-400/20 vp-flash-once" />
      )}

      <div className="relative z-10 p-5 sm:p-6">
        {/* Top broadcast strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 font-mono text-[10px] font-black uppercase tracking-[0.22em] text-white shadow-[0_0_18px_rgba(244,63,94,0.7)]">
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
              LIVE
            </span>
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.28em] text-slate-300">
              Sales Matchday{connectionName ? ` · ${connectionName}` : ""}
            </span>
          </div>
          <LiveSyncHeartbeat
            syncState={syncState}
            source={source}
            hasSimulation={hasSimulation}
            intervalMs={pollIntervalMs}
            compact
          />
        </div>

        {/* Main scoreline */}
        <div className="mt-4 grid items-center gap-4 lg:grid-cols-12">
          {/* Home: Floor Sales */}
          <div className="flex items-center gap-4 lg:col-span-5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7FD6FF] via-[#2AA9FF] to-[#1E88E5] text-slate-950 shadow-[0_0_28px_rgba(42,169,255,0.55)]">
              <Trophy className="h-7 w-7 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#7FD6FF]">
                FLOOR XI · SALES
              </p>
              <div className="flex items-baseline gap-2">
                <OdometerNumber
                  value={sales}
                  className="text-4xl font-black tracking-tight text-white sm:text-5xl"
                />
                <span className="font-mono text-sm font-bold text-slate-400">
                  / {target}
                </span>
              </div>
            </div>
          </div>

          {/* Progress with milestone flags */}
          <div className="lg:col-span-5">
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              <span className="inline-flex items-center gap-1 text-[#7FD6FF]">
                <Flame className="h-3 w-3 text-amber-300" />
                Innings Progress
              </span>
              <span className={cn(goalReached ? "text-amber-300" : "text-slate-200")}>
                {Math.round(pctRaw)}% of target
              </span>
            </div>
            <div className="relative mt-2 h-4 w-full overflow-hidden rounded-full border border-white/15 bg-slate-950">
              <motion.div
                initial={false}
                animate={{ width: `${pctClamped}%` }}
                transition={{ type: "spring", stiffness: 180, damping: 24 }}
                className={cn(
                  "relative h-full overflow-hidden rounded-full",
                  goalReached
                    ? "bg-gradient-to-r from-[#2AA9FF] via-amber-300 to-yellow-200"
                    : "bg-gradient-to-r from-[#0B4FA8] via-[#1E88E5] to-[#7FD6FF]"
                )}
              >
                <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-broadcast-shimmer" />
              </motion.div>
              {[25, 50, 75].map((mark) => (
                <span
                  key={mark}
                  style={{ left: `${mark}%` }}
                  className={cn(
                    "pointer-events-none absolute inset-y-0 w-0.5",
                    pctRaw >= mark ? "bg-white/60" : "bg-white/20"
                  )}
                />
              ))}
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[9px] font-bold uppercase tracking-wider text-slate-500">
              <span>0</span>
              <span className={cn(pctRaw >= 25 && "text-[#7FD6FF]")}>25</span>
              <span className={cn(pctRaw >= 50 && "text-[#7FD6FF]")}>50</span>
              <span className={cn(pctRaw >= 75 && "text-[#7FD6FF]")}>75</span>
              <span className={cn(goalReached && "text-amber-300")}>TARGET</span>
            </div>
          </div>

          {/* Away: Target */}
          <div className="flex items-center justify-start gap-3 lg:col-span-2 lg:justify-end">
            <div className="text-left lg:text-right">
              <p className="font-mono text-[10px] font-extrabold uppercase tracking-[0.24em] text-cyan-300">
                TARGET
              </p>
              <p className="font-mono text-2xl font-black tabular-nums text-white sm:text-3xl">
                {target}
              </p>
              <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                {goalReached ? "Chased down!" : `${target - sales} to win`}
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-300">
              <Target className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* Bottom stats strip */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: "Overs (hrs)",
              value: <span className="font-mono text-lg font-black tabular-nums">{overs}</span>,
              icon: Clock,
              tone: "text-slate-200",
            },
            {
              label: "Run Rate",
              value: (
                <span className="font-mono text-lg font-black tabular-nums">
                  {runRate.toFixed(1)}
                  <span className="text-[10px] font-bold text-slate-400">/hr</span>
                </span>
              ),
              icon: TrendingUp,
              tone: "text-[#7FD6FF]",
            },
            {
              label: "Req. Rate",
              value: (
                <span className="font-mono text-lg font-black tabular-nums">
                  {requiredRate.toFixed(1)}
                  <span className="text-[10px] font-bold text-slate-400">/hr</span>
                </span>
              ),
              icon: Activity,
              tone: "text-cyan-300",
            },
            {
              label: "In Play",
              value: <OdometerNumber value={stats.incall_count} className="text-lg font-black" />,
              icon: PhoneCall,
              tone: "text-emerald-300",
            },
            {
              label: "Waiting",
              value: <OdometerNumber value={stats.calls_waiting} className="text-lg font-black" />,
              icon: Users,
              tone: stats.calls_waiting >= 5 ? "text-rose-300" : "text-amber-300",
            },
            {
              label: "Drop %",
              value: (
                <OdometerNumber
                  value={stats.drop_percentage}
                  decimals={1}
                  suffix="%"
                  className="text-lg font-black"
                />
              ),
              icon: AlertTriangle,
              tone: dropWarning ? "text-rose-300" : "text-emerald-300",
              alert: dropWarning,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className={cn(
                  "rounded-xl border px-3 py-2 backdrop-blur-md",
                  item.alert
                    ? "animate-drop-alert border-rose-400 bg-rose-600/20"
                    : "border-white/12 bg-white/[0.04]"
                )}
              >
                <p className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">
                  <Icon className="h-3 w-3" />
                  {item.label}
                </p>
                <div className={cn("mt-0.5", item.tone)}>{item.value}</div>
              </div>
            );
          })}
        </div>

        {/* Man of the match teaser */}
        {topCloser && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/30 bg-gradient-to-r from-amber-500/15 via-amber-400/5 to-transparent px-3.5 py-2">
            <span className="inline-flex items-center gap-2 font-mono text-[10px] font-extrabold uppercase tracking-[0.22em] text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
              Man of the Match
            </span>
            <span className="truncate text-sm font-bold text-white">
              {topCloser.full_name}
              <span className="ml-2 font-mono text-[11px] font-semibold text-amber-200">
                {topCloser.sales_today} sales · {topCloser.campaign_id}
              </span>
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

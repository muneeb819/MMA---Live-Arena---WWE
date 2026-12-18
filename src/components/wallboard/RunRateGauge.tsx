"use client";

import { motion } from "framer-motion";
import { Gauge, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { OdometerNumber } from "./OdometerNumber";
import type { VicidialCampaignStats } from "./types";

export function RunRateGauge({
  stats,
  className,
}: {
  stats: VicidialCampaignStats;
  className?: string;
}) {
  const target = Math.max(1, stats.daily_target);
  const pct = Math.min(100, Math.max(0, (stats.total_sales / target) * 100));
  const goalReached = stats.total_sales >= target;

  // Semi-circle gauge geometry
  const radius = 78;
  const circumference = Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const now = new Date();
  const hours = Math.max(0.25, now.getHours() + now.getMinutes() / 60);
  const runRate = stats.total_sales / hours;
  const requiredRate = goalReached
    ? 0
    : Math.max(0, (target - stats.total_sales) / Math.max(0.25, 24 - hours));

  const strokeColor = goalReached ? "#fbbf24" : "#34d399";

  return (
    <div
      className={cn(
        "relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-[#070c18]/90 p-5 text-white backdrop-blur-2xl",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(52,211,153,0.2),transparent_60%)]" />

      <div className="relative z-10 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-extrabold uppercase tracking-[0.22em] text-emerald-300">
          <Gauge className="h-3.5 w-3.5" />
          Run Rate Radar
        </span>
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {Math.round(pct)}% chased
        </span>
      </div>

      <div className="relative z-10 mx-auto mt-2 flex w-full max-w-[240px] flex-col items-center">
        <svg viewBox="0 0 200 120" className="w-full overflow-visible">
          <defs>
            <linearGradient id="vpGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="60%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>
          <path
            d={`M 22 110 A ${radius} ${radius} 0 0 1 178 110`}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={14}
            strokeLinecap="round"
          />
          <motion.path
            d={`M 22 110 A ${radius} ${radius} 0 0 1 178 110`}
            fill="none"
            stroke={goalReached ? strokeColor : "url(#vpGaugeGrad)"}
            strokeWidth={14}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ type: "spring", stiffness: 90, damping: 20 }}
          />
        </svg>
        <div className="-mt-9 flex flex-col items-center">
          <OdometerNumber
            value={stats.total_sales}
            className={cn(
              "text-3xl font-black",
              goalReached ? "text-amber-300" : "text-white"
            )}
          />
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
            of {target} sales
          </span>
        </div>
      </div>

      <div className="relative z-10 mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2">
          <p className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-3 w-3 text-emerald-300" /> Current
          </p>
          <p className="mt-0.5 font-mono text-lg font-black tabular-nums text-emerald-300">
            {runRate.toFixed(1)}
            <span className="text-[10px] font-bold text-slate-400">/hr</span>
          </p>
        </div>
        <div className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2">
          <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
            Required
          </p>
          <p className="mt-0.5 font-mono text-lg font-black tabular-nums text-cyan-300">
            {requiredRate.toFixed(1)}
            <span className="text-[10px] font-bold text-slate-400">/hr</span>
          </p>
        </div>
      </div>
    </div>
  );
}

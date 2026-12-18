"use client";

import { motion } from "framer-motion";
import { Crown, Sparkles, PhoneOutgoing, Clock, TrendingUp, Award } from "lucide-react";
import { cn } from "@/lib/utils";
import { OdometerNumber } from "./OdometerNumber";
import { BroadcastStatusBadge } from "./StatusBadge";
import { formatTalkTime, getInitials, type RankedLiveAgent } from "./types";

const SPARKS = [
  { x: -150, y: -30, d: 0.0 },
  { x: -90, y: -62, d: 0.15 },
  { x: -20, y: -70, d: 0.05 },
  { x: 60, y: -64, d: 0.2 },
  { x: 130, y: -40, d: 0.1 },
  { x: 165, y: 4, d: 0.25 },
];

export function AgentOfTheMatch({
  agent,
  className,
}: {
  agent: RankedLiveAgent | null;
  className?: string;
}) {
  if (!agent) {
    return (
      <div
        className={cn(
          "flex h-full min-h-[220px] items-center justify-center rounded-2xl border border-white/12 bg-[#070c18]/90 text-xs text-slate-400",
          className
        )}
      >
        Waiting for the first closer of the day…
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-amber-300/35 bg-[#070c18]/90 p-5 text-white shadow-[0_20px_60px_-22px_rgba(251,191,36,0.35)] backdrop-blur-2xl",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(251,191,36,0.28),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(16,185,129,0.16),transparent_55%)]" />
      <div className="pointer-events-none absolute -inset-y-12 left-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/10 to-transparent vp-beam" />

      {/* Floating sparks */}
      <div className="pointer-events-none absolute left-1/2 top-16">
        {SPARKS.map((s, i) => (
          <motion.span
            key={i}
            className="absolute h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_10px_#fbbf24]"
            initial={{ x: 0, y: 0, opacity: 0, scale: 0 }}
            animate={{
              x: s.x,
              y: [0, s.y, s.y + 16],
              opacity: [0, 1, 0],
              scale: [0, 1.3, 0],
            }}
            transition={{ duration: 2.6, delay: s.d, repeat: Infinity, ease: "easeOut" }}
          />
        ))}
      </div>

      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-extrabold uppercase tracking-[0.24em] text-amber-300">
            <Crown className="h-3.5 w-3.5 fill-amber-300 text-slate-950" />
            Man of the Match
          </span>
          <BroadcastStatusBadge status={agent.status} compact />
        </div>

        <div className="mt-4 flex items-center gap-3.5">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
            className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-200 via-amber-400 to-orange-500 p-[2px] shadow-[0_0_30px_rgba(251,191,36,0.6)]"
          >
            <div className="flex h-full w-full items-center justify-center rounded-[14px] bg-slate-950 font-mono text-lg font-black text-amber-200">
              {getInitials(agent.full_name)}
            </div>
          </motion.div>
          <div className="min-w-0">
            <p className="truncate text-lg font-black tracking-tight text-white">
              {agent.full_name}
            </p>
            <p className="truncate font-mono text-[11px] text-slate-400">
              Ext {agent.extension} · {agent.campaign_id}
              {agent.user_group ? ` · ${agent.user_group}` : ""}
            </p>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200">
              <Award className="h-3 w-3" />
              Rank #1 of the floor
            </span>
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl border border-amber-300/30 bg-amber-400/12 px-3 py-2">
          <p className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-200/80">
            <Sparkles className="h-3 w-3" /> Sales
          </p>
          <OdometerNumber
            value={agent.sales_today}
            className="mt-0.5 text-2xl font-black text-amber-200"
          />
        </div>
        <div className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2">
          <p className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
            <PhoneOutgoing className="h-3 w-3" /> Calls
          </p>
          <OdometerNumber
            value={agent.calls_today}
            className="mt-0.5 text-2xl font-black text-white"
          />
        </div>
        <div className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2">
          <p className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-3 w-3" /> Conv
          </p>
          <OdometerNumber
            value={agent.conversion_rate ?? 0}
            decimals={1}
            suffix="%"
            className="mt-0.5 text-2xl font-black text-cyan-200"
          />
        </div>
        <div className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2">
          <p className="flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">
            <Clock className="h-3 w-3" /> Talk
          </p>
          <p className="mt-0.5 font-mono text-xl font-black tabular-nums text-white">
            {formatTalkTime(agent.talk_time_sec)}
          </p>
        </div>
      </div>
    </div>
  );
}

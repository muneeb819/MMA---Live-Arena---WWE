"use client";

import { motion } from "framer-motion";
import { PhoneCall, Radio, Clock, PauseCircle, Headphones, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AgentLiveStatus } from "./types";

const STATUS_STYLE: Record<
  AgentLiveStatus,
  {
    label: string;
    pill: string;
    dot: string;
    ring: string;
    icon: typeof PhoneCall;
    glow: string;
  }
> = {
  INCALL: {
    label: "INCALL",
    pill: "bg-emerald-500/15 text-emerald-300 border-emerald-400/40",
    dot: "bg-emerald-400",
    ring: "bg-emerald-400/60",
    icon: PhoneCall,
    glow: "shadow-[0_0_14px_rgba(16,185,129,0.28)]",
  },
  CLOSER: {
    label: "INCALL · CL",
    pill: "bg-emerald-500/18 text-emerald-200 border-emerald-400/50",
    dot: "bg-emerald-300",
    ring: "bg-emerald-300/65",
    icon: Headphones,
    glow: "shadow-[0_0_16px_rgba(52,211,153,0.34)]",
  },
  READY: {
    label: "READY",
    pill: "bg-cyan-500/15 text-cyan-300 border-cyan-400/40",
    dot: "bg-cyan-400",
    ring: "bg-cyan-400/55",
    icon: Radio,
    glow: "shadow-[0_0_14px_rgba(34,211,238,0.24)]",
  },
  DISPO: {
    label: "DISPO",
    pill: "bg-amber-500/15 text-amber-300 border-amber-400/40",
    dot: "bg-amber-400",
    ring: "bg-amber-400/55",
    icon: Clock,
    glow: "shadow-[0_0_14px_rgba(251,191,36,0.24)]",
  },
  PAUSED: {
    label: "PAUSED",
    pill: "bg-rose-500/15 text-rose-300 border-rose-400/40",
    dot: "bg-rose-400",
    ring: "bg-rose-400/55",
    icon: PauseCircle,
    glow: "shadow-[0_0_14px_rgba(251,113,133,0.24)]",
  },
};

export function BroadcastStatusBadge({
  status,
  pauseCode,
  compact = false,
}: {
  status: AgentLiveStatus;
  pauseCode?: string;
  compact?: boolean;
}) {
  const cfg = STATUS_STYLE[status] ?? STATUS_STYLE.READY;
  const Icon = cfg.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-mono font-semibold tracking-wider uppercase whitespace-nowrap backdrop-blur-md",
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[10.5px]",
        cfg.pill,
        cfg.glow
      )}
    >
      <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
        <motion.span
          animate={{ scale: [1, 2.05, 1], opacity: [0.75, 0, 0.75] }}
          transition={{ duration: status === "INCALL" ? 1.4 : 2.1, repeat: Infinity, ease: "easeInOut" }}
          className={cn("absolute inline-flex h-full w-full rounded-full", cfg.ring)}
        />
        <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", cfg.dot)} />
      </span>
      {!compact && <Icon className="h-3 w-3 shrink-0 opacity-90" />}
      <span>
        {cfg.label}
        {status === "PAUSED" && pauseCode ? ` · ${pauseCode}` : ""}
      </span>
    </span>
  );
}

export function LiveSyncHeartbeat({
  syncState,
  paused,
  source,
  hasSimulation,
  intervalMs = 3000,
  compact = false,
}: {
  syncState: "synced" | "syncing" | "error";
  paused?: boolean;
  source: "live" | "sandbox";
  hasSimulation?: boolean;
  intervalMs?: number;
  compact?: boolean;
}) {
  const isError = syncState === "error";
  const isPaused = Boolean(paused);

  const tone = isError
    ? {
        dot: "bg-rose-400",
        ring: "bg-rose-400/70",
        text: "text-rose-200",
        border: "border-rose-500/40 bg-rose-500/12",
      }
    : isPaused
      ? {
          dot: "bg-amber-400",
          ring: "bg-amber-400/50",
          text: "text-amber-200",
          border: "border-amber-500/35 bg-amber-500/10",
        }
      : {
          dot: "bg-emerald-400",
          ring: "bg-emerald-400/70",
          text: "text-emerald-200",
          border: "border-emerald-500/35 bg-emerald-500/10",
        };

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border backdrop-blur-md whitespace-nowrap select-none",
        compact ? "px-2.5 py-1 text-[10.5px]" : "px-3 py-1.5 text-xs",
        tone.border
      )}
      title={
        isError
          ? "Connection error — retrying automatically"
          : isPaused
            ? "Live polling paused"
            : `Polling /api/vicidial/live-wallboard every ${Math.round(intervalMs / 1000)}s`
      }
    >
      {isError ? (
        <WifiOff className="h-3.5 w-3.5 text-rose-400 shrink-0" />
      ) : (
        <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
          {!isPaused && (
            <motion.span
              animate={{ scale: [1, 2.3, 1], opacity: [0.85, 0, 0.85] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
              className={cn("absolute inline-flex h-full w-full rounded-full", tone.ring)}
            />
          )}
          <span className={cn("relative inline-flex h-2 w-2 rounded-full", tone.dot)} />
        </span>
      )}

      <span className={cn("font-semibold tracking-tight", tone.text)}>
        {isError ? "Sync Interrupted" : isPaused ? "Sync Paused" : "VICIdial Live Sync"}
      </span>

      <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-slate-200">
        {hasSimulation ? "SIM" : source === "sandbox" ? "SANDBOX" : "LIVE"}
      </span>
    </div>
  );
}

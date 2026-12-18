"use client";

import { motion } from "framer-motion";
import { Trophy, Sparkles, Crown, AlertTriangle, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LiveEvent } from "./types";

const KIND_STYLE: Record<
  LiveEvent["kind"],
  { icon: typeof Trophy; color: string; tag: string }
> = {
  sale: { icon: Trophy, color: "text-emerald-300", tag: "SALE" },
  milestone: { icon: Sparkles, color: "text-amber-300", tag: "MILESTONE" },
  leader: { icon: Crown, color: "text-yellow-200", tag: "NEW LEADER" },
  alert: { icon: AlertTriangle, color: "text-rose-300", tag: "ALERT" },
  info: { icon: Radio, color: "text-cyan-300", tag: "LIVE" },
};

export function LiveEventTicker({
  events,
  className,
}: {
  events: LiveEvent[];
  className?: string;
}) {
  if (events.length === 0) return null;

  const loop = [...events, ...events];

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-30 flex h-9 items-center overflow-hidden border-t border-white/12 bg-[#04070f]/92 backdrop-blur-xl",
        className
      )}
      aria-label="Live sales event ticker"
    >
      <div className="pointer-events-auto z-10 flex h-full shrink-0 items-center gap-1.5 bg-rose-600 px-3 font-mono text-[10px] font-black uppercase tracking-[0.2em] text-white shadow-[0_0_18px_rgba(244,63,94,0.6)]">
        <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
        LIVE
      </div>

      <div className="relative flex-1 overflow-hidden">
        <motion.div
          className="flex w-max items-center gap-8 whitespace-nowrap px-4"
          animate={{ x: ["0%", "-50%"] }}
          transition={{ duration: Math.max(18, events.length * 5), repeat: Infinity, ease: "linear" }}
        >
          {loop.map((ev, i) => {
            const cfg = KIND_STYLE[ev.kind] ?? KIND_STYLE.info;
            const Icon = cfg.icon;
            return (
              <span key={`${ev.id}-${i}`} className="inline-flex items-center gap-2">
                <Icon className={cn("h-3.5 w-3.5", cfg.color)} />
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[9px] font-black uppercase tracking-widest",
                    cfg.color
                  )}
                >
                  {cfg.tag}
                </span>
                <span className="text-xs font-bold text-white">{ev.title}</span>
                <span className="font-mono text-[11px] text-slate-400">{ev.detail}</span>
                <span className="h-1 w-1 rounded-full bg-white/25" />
              </span>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
}

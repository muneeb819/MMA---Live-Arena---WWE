"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FlaskConical,
  PlusCircle,
  Shuffle,
  AlertTriangle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Crown,
  PhoneOutgoing,
  EyeOff,
  Pause,
  Play,
  Tv,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  CelebrationMode,
  EntranceStyleChoice,
  RankedLiveAgent,
} from "./types";

export interface TestFloorEventsBarProps {
  agents: RankedLiveAgent[];
  hasSimulation: boolean;
  spikeDropRate: boolean;
  pollIntervalMs: number;
  paused: boolean;
  onSimulateSale: (agentId: string, count?: number) => void;
  onSimulateOvertake: () => void;
  onPreviewCelebration?: (agentId?: string) => void;
  celebrationMode?: CelebrationMode;
  onChangeCelebrationMode?: (mode: CelebrationMode) => void;
  entranceStyle?: EntranceStyleChoice;
  onChangeEntranceStyle?: (style: EntranceStyleChoice) => void;
  onRandomizeStatuses: () => void;
  onSimulateDialBurst: () => void;
  onToggleDropSpike: () => void;
  onResetSimulation: () => void;
  onChangePollInterval: (ms: number) => void;
  onTogglePaused: () => void;
  onHideForProduction?: () => void;
  defaultOpen?: boolean;
}

export function TestFloorEventsBar({
  agents,
  hasSimulation,
  spikeDropRate,
  pollIntervalMs,
  paused,
  onSimulateSale,
  onSimulateOvertake,
  onPreviewCelebration,
  celebrationMode = "spotlight",
  onChangeCelebrationMode,
  entranceStyle = "auto",
  onChangeEntranceStyle,
  onRandomizeStatuses,
  onSimulateDialBurst,
  onToggleDropSpike,
  onResetSimulation,
  onChangePollInterval,
  onTogglePaused,
  onHideForProduction,
  defaultOpen = true,
}: TestFloorEventsBarProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [manualAgentId, setManualAgentId] = useState<string>("");

  // Default selection to #2 or #3 closer so pressing +1 Sale quickly shows a rank swap
  const selectedAgentId = useMemo(() => {
    if (manualAgentId && agents.some((a) => a.agent_id === manualAgentId)) {
      return manualAgentId;
    }
    return agents[1]?.agent_id ?? agents[0]?.agent_id ?? "";
  }, [manualAgentId, agents]);

  const quickAgents = useMemo(() => agents.slice(0, 5), [agents]);

  return (
    <div className="overflow-hidden rounded-2xl border border-indigo-400/25 bg-[#0a1020]/85 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.35)]">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-2 text-left cursor-pointer group"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
            <FlaskConical className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-semibold tracking-wide text-slate-100">
            Test Floor Events
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-400">
            Demo Simulator
          </span>
          {hasSimulation && (
            <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-200">
              Sim Delta Active
            </span>
          )}
          <span className="text-slate-400 transition group-hover:text-white">
            {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10.5px] text-slate-300">
            <span className="text-slate-400">Poll:</span>
            <select
              value={pollIntervalMs}
              onChange={(e) => onChangePollInterval(Number(e.target.value))}
              className="bg-transparent font-mono font-semibold text-white focus:outline-none cursor-pointer"
            >
              <option value={3000} className="bg-slate-900">3s</option>
              <option value={5000} className="bg-slate-900">5s</option>
              <option value={10000} className="bg-slate-900">10s</option>
            </select>
            <button
              type="button"
              onClick={onTogglePaused}
              className="ml-1 rounded p-0.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              title={paused ? "Resume polling" : "Pause polling"}
            >
              {paused ? <Play className="h-3 w-3 text-emerald-300" /> : <Pause className="h-3 w-3" />}
            </button>
          </div>

          {hasSimulation && (
            <button
              type="button"
              onClick={onResetSimulation}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-white/12 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Sim
            </button>
          )}

          {onHideForProduction && (
            <button
              type="button"
              onClick={onHideForProduction}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10.5px] text-slate-400 transition hover:border-white/20 hover:text-slate-200 cursor-pointer"
              title="Hide Test Floor Events bar in production mode"
            >
              <EyeOff className="h-3 w-3" />
              <span className="hidden sm:inline">Hide Toolbar</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Controls Body */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-3 border-t border-white/10 px-4 py-3">
              {/* Primary action controls */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-slate-950/70 p-1">
                  <select
                    value={selectedAgentId}
                    onChange={(e) => setManualAgentId(e.target.value)}
                    disabled={agents.length === 0}
                    className="max-w-[200px] truncate bg-transparent px-2 py-1 text-xs font-medium text-white focus:outline-none cursor-pointer"
                    aria-label="Select agent to credit a simulated sale"
                  >
                    {agents.length === 0 ? (
                      <option value="" className="bg-slate-900">No agents online</option>
                    ) : (
                      agents.map((a) => (
                        <option key={a.agent_id} value={a.agent_id} className="bg-slate-900">
                          #{a.rank} {a.full_name} ({a.sales_today})
                        </option>
                      ))
                    )}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedAgentId}
                    onClick={() => selectedAgentId && onSimulateSale(selectedAgentId, 1)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-[0_0_16px_rgba(16,185,129,0.4)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    +1 Sale
                  </button>
                </div>

                <button
                  type="button"
                  disabled={agents.length < 2}
                  onClick={onSimulateOvertake}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.98] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  title="Boost the #2 closer past #1 to preview rank-swap glide & Deal Closed announcement"
                >
                  <Crown className="h-3.5 w-3.5 text-amber-300" />
                  Overtake #1
                </button>

                {onPreviewCelebration && (
                  <button
                    type="button"
                    disabled={agents.length === 0}
                    onClick={() => onPreviewCelebration(selectedAgentId || undefined)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-gradient-to-r from-emerald-500/25 to-cyan-500/20 px-3 py-2 text-xs font-semibold text-emerald-100 transition hover:brightness-125 active:scale-[0.98] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    title="Preview the full-screen sale announcement (with voice + fanfare) without changing stats"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    Preview Announcement
                  </button>
                )}

                {onChangeCelebrationMode && (
                  <div
                    className="inline-flex rounded-xl border border-white/12 bg-slate-950/70 p-0.5 text-[11px]"
                    role="group"
                    aria-label="Sale announcement style"
                  >
                    {(
                      [
                        { id: "spotlight", label: "Spotlight" },
                        { id: "takeover", label: "Wicket" },
                        { id: "lower-third", label: "Lower Third" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeCelebrationMode(opt.id)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold transition cursor-pointer whitespace-nowrap",
                          celebrationMode === opt.id
                            ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950"
                            : "text-slate-300 hover:text-white"
                        )}
                      >
                        {opt.id === "takeover" && <Tv className="h-3 w-3" />}
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                {onChangeEntranceStyle && (
                  <div
                    className="inline-flex rounded-xl border border-white/12 bg-slate-950/70 p-0.5 text-[11px]"
                    role="group"
                    aria-label="Entrance music and display style"
                  >
                    {(
                      [
                        { id: "auto", label: "Auto Mix" },
                        { id: "wave", label: "Wave" },
                        { id: "wwe", label: "WWE" },
                        { id: "stadium", label: "Stadium" },
                        { id: "neon", label: "Neon" },
                        { id: "royal", label: "Royal" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeEntranceStyle(opt.id)}
                        className={cn(
                          "rounded-lg px-2.5 py-1.5 font-semibold transition cursor-pointer whitespace-nowrap",
                          entranceStyle === opt.id
                            ? "bg-white/15 text-white"
                            : "text-slate-300 hover:text-white"
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  disabled={agents.length === 0}
                  onClick={onRandomizeStatuses}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/12 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/22 active:scale-[0.98] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Randomize Statuses
                </button>

                <button
                  type="button"
                  onClick={onSimulateDialBurst}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:bg-white/15 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                >
                  <PhoneOutgoing className="h-3.5 w-3.5 text-indigo-300" />
                  +14 Dialed
                </button>

                <button
                  type="button"
                  onClick={onToggleDropSpike}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-[0.98] cursor-pointer whitespace-nowrap",
                    spikeDropRate
                      ? "border-rose-400 bg-rose-500/25 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.45)]"
                      : "border-rose-400/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
                  )}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {spikeDropRate ? "Normalize Drop %" : "Spike Drop > 3%"}
                </button>
              </div>

              {/* One-click quick +1 sale chips for top 5 agents */}
              {quickAgents.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] font-medium text-slate-400 mr-1">
                    Quick +1:
                  </span>
                  {quickAgents.map((a) => (
                    <button
                      key={a.agent_id}
                      type="button"
                      onClick={() => onSimulateSale(a.agent_id, 1)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-emerald-400/45 hover:bg-emerald-500/15 hover:text-emerald-200 active:scale-[0.97] cursor-pointer"
                    >
                      <span className="font-mono text-[10px] text-slate-400">#{a.rank}</span>
                      <span>{a.full_name.split(" ")[0]}</span>
                      <span className="font-mono text-[10px] font-bold text-emerald-300">
                        +1
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

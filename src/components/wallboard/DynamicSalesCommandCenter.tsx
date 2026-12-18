"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import {
  Trophy,
  Crown,
  Medal,
  Target,
  TrendingUp,
  PhoneOutgoing,
  Clock,
  AlertTriangle,
  Tv,
  Minimize2,
  Volume2,
  VolumeX,
  RefreshCw,
  Pencil,
  Check,
  Search,
  FlaskConical,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Users,
  Headphones,
  ArrowUpDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { VicidialStatsState } from "@/hooks/useVicidialStats";
import { OdometerNumber } from "./OdometerNumber";
import { BroadcastStatusBadge, LiveSyncHeartbeat } from "./StatusBadge";
import { TestFloorEventsBar } from "./TestFloorEventsBar";
import { Reveal, TiltCard } from "@/components/motion";
import {
  formatTalkTime,
  getInitials,
  type AgentLiveStatus,
  type RankedLiveAgent,
} from "./types";

type SortKey = "sales" | "calls" | "talk" | "status";

const STATUS_FILTERS: Array<{ id: "ALL" | AgentLiveStatus; label: string }> = [
  { id: "ALL", label: "All States" },
  { id: "INCALL", label: "In-Call" },
  { id: "READY", label: "Ready" },
  { id: "DISPO", label: "Dispo" },
  { id: "PAUSED", label: "Paused" },
];

const STATUS_SORT_ORDER: Record<AgentLiveStatus, number> = {
  INCALL: 1,
  CLOSER: 1,
  DISPO: 2,
  READY: 3,
  PAUSED: 4,
};

const ROW_SPRING = {
  type: "spring" as const,
  stiffness: 320,
  damping: 28,
  mass: 0.85,
};

function RankMedallion({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-600 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.55)] ring-1 ring-yellow-200/70">
        <Crown className="h-4.5 w-4.5 fill-slate-950/90" />
        <span className="absolute -bottom-1 -right-1 rounded-md bg-slate-950 px-1 py-px font-mono text-[9px] font-black text-amber-300 ring-1 ring-amber-400/70">
          #1
        </span>
      </div>
    );
  }
  if (rank === 2) {
    return (
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-100 via-slate-300 to-slate-500 text-slate-950 shadow-[0_0_16px_rgba(203,213,225,0.4)] ring-1 ring-white/60">
        <Medal className="h-4.5 w-4.5 stroke-[2.2]" />
        <span className="absolute -bottom-1 -right-1 rounded-md bg-slate-950 px-1 py-px font-mono text-[9px] font-black text-slate-200 ring-1 ring-slate-300/70">
          #2
        </span>
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-200 via-amber-600 to-orange-800 text-white shadow-[0_0_16px_rgba(234,88,12,0.4)] ring-1 ring-orange-300/60">
        <Medal className="h-4.5 w-4.5 stroke-[2.2]" />
        <span className="absolute -bottom-1 -right-1 rounded-md bg-slate-950 px-1 py-px font-mono text-[9px] font-black text-orange-300 ring-1 ring-orange-400/70">
          #3
        </span>
      </div>
    );
  }
  return (
    <div className="flex h-8 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] font-mono text-xs font-bold tabular-nums text-slate-300">
      #{rank}
    </div>
  );
}

function PodiumCard({
  agent,
  place,
  isHighlighted,
}: {
  agent: RankedLiveAgent;
  place: 1 | 2 | 3;
  isHighlighted: boolean;
}) {
  const palette =
    place === 1
      ? {
          frame: "border-amber-300/50 bg-gradient-to-b from-amber-400/18 via-amber-500/6 to-slate-950/60",
          glow: "shadow-[0_12px_36px_-10px_rgba(251,191,36,0.38)]",
          badge: "bg-gradient-to-r from-amber-300 to-yellow-400 text-slate-950",
          score: "text-amber-200",
          label: "1ST PLACE",
        }
      : place === 2
        ? {
            frame: "border-slate-300/35 bg-gradient-to-b from-slate-200/12 via-slate-400/5 to-slate-950/60",
            glow: "shadow-[0_10px_30px_-12px_rgba(203,213,225,0.25)]",
            badge: "bg-gradient-to-r from-slate-200 to-slate-300 text-slate-950",
            score: "text-slate-100",
            label: "2ND PLACE",
          }
        : {
            frame: "border-orange-400/35 bg-gradient-to-b from-orange-400/14 via-orange-600/5 to-slate-950/60",
            glow: "shadow-[0_10px_30px_-12px_rgba(249,115,22,0.25)]",
            badge: "bg-gradient-to-r from-orange-300 to-amber-500 text-slate-950",
            score: "text-orange-200",
            label: "3RD PLACE",
          };

  return (
    <motion.div
      layout
      layoutId={`podium-${agent.agent_id}`}
      transition={ROW_SPRING}
      className={cn(
        "relative flex flex-col justify-between overflow-hidden rounded-2xl border p-3.5 backdrop-blur-xl transition-shadow",
        palette.frame,
        palette.glow,
        isHighlighted && "ring-2 ring-emerald-400 shadow-[0_0_32px_rgba(16,185,129,0.5)]",
        place === 1 && "sm:-mt-1.5"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9.5px] font-black tracking-wider",
            palette.badge
          )}
        >
          {place === 1 ? <Crown className="h-3 w-3 fill-slate-950" /> : <Medal className="h-3 w-3" />}
          {palette.label}
        </span>
        <BroadcastStatusBadge status={agent.status} compact />
      </div>

      <div className="mt-3 flex items-center gap-2.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 font-mono text-xs font-extrabold text-white">
          {getInitials(agent.full_name)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">{agent.full_name}</p>
          <p className="truncate font-mono text-[10px] text-slate-400">
            Ext {agent.extension} · {agent.campaign_id}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-end justify-between border-t border-white/10 pt-2.5">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-wider text-slate-400">Closed</p>
          <OdometerNumber
            value={agent.sales_today}
            className={cn("text-2xl font-black", palette.score)}
          />
        </div>
        <div className="text-right font-mono text-[10.5px] text-slate-300">
          <p>
            <OdometerNumber value={agent.calls_today} className="font-bold text-white" />{" "}
            <span className="text-slate-500">calls</span>
          </p>
          <p className="text-cyan-300/90">
            {(agent.conversion_rate ?? 0).toFixed(1)}% conv
          </p>
        </div>
      </div>
    </motion.div>
  );
}

export interface DynamicSalesCommandCenterProps {
  stats: VicidialStatsState;
  tvMode?: boolean;
  onToggleTvMode?: () => void;
  simulatorVisible?: boolean;
  onToggleSimulatorVisible?: (visible: boolean) => void;
  className?: string;
}

export function DynamicSalesCommandCenter({
  stats,
  tvMode = false,
  onToggleTvMode,
  simulatorVisible = true,
  onToggleSimulatorVisible,
  className,
}: DynamicSalesCommandCenterProps) {
  const [campaignFilter, setCampaignFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | AgentLiveStatus>("ALL");
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("sales");
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState(String(stats.campaignStats.daily_target));
  const [refreshing, setRefreshing] = useState(false);

  // Live 1-second broadcast wall clock & active INCALL talk-time ticker (zero sync setState in effect)
  const [clockLabel, setClockLabel] = useState<string>("--:--:--");
  const [tickTracker, setTickTracker] = useState<{ poll: number; sec: number }>({
    poll: stats.pollCount,
    sec: 0,
  });

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockLabel(
        now.toLocaleTimeString("en-US", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      setTickTracker((prev) =>
        prev.poll === stats.pollCount
          ? { poll: stats.pollCount, sec: prev.sec + 1 }
          : { poll: stats.pollCount, sec: 1 }
      );
    };
    const initTimer = setTimeout(updateClock, 0);
    const id = setInterval(updateClock, 1000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(id);
    };
  }, [stats.pollCount]);

  const elapsedSincePoll = tickTracker.poll === stats.pollCount ? tickTracker.sec : 0;

  const cs = stats.campaignStats;
  const target = Math.max(1, cs.daily_target);
  const pctRaw = (cs.total_sales / target) * 100;
  const pctClamped = Math.min(100, Math.max(0, pctRaw));
  const goalReached = cs.total_sales >= target;
  const dropWarning = cs.drop_percentage > 3.0;

  const availableCampaigns = useMemo(() => {
    const set = new Set<string>();
    stats.agents.forEach((a) => {
      if (a.campaign_id && a.campaign_id !== "—") set.add(a.campaign_id);
    });
    return Array.from(set).sort();
  }, [stats.agents]);

  const filteredAndSortedAgents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = stats.agents.filter((a) => {
      if (campaignFilter !== "ALL" && a.campaign_id !== campaignFilter) return false;
      if (statusFilter !== "ALL") {
        if (statusFilter === "INCALL") {
          if (a.status !== "INCALL" && a.status !== "CLOSER") return false;
        } else if (a.status !== statusFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        a.full_name.toLowerCase().includes(q) ||
        a.agent_id.toLowerCase().includes(q) ||
        a.extension.toLowerCase().includes(q) ||
        a.campaign_id.toLowerCase().includes(q)
      );
    });

    if (sortKey === "sales") return list; // already ranked by sales desc
    return [...list].sort((a, b) => {
      if (sortKey === "calls") return b.calls_today - a.calls_today || b.sales_today - a.sales_today;
      if (sortKey === "talk") return b.talk_time_sec - a.talk_time_sec || b.sales_today - a.sales_today;
      return STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status] || b.sales_today - a.sales_today;
    });
  }, [stats.agents, campaignFilter, statusFilter, search, sortKey]);

  const maxSales = Math.max(1, stats.topCloser?.sales_today ?? 1);
  const top3 = stats.agents.slice(0, 3);
  const totalOnline = Math.max(1, cs.logged_in_agents);

  async function handleSaveTarget(e: FormEvent) {
    e.preventDefault();
    const n = Number(targetDraft);
    if (Number.isFinite(n) && n >= 1) {
      await stats.updateDailyTarget(n);
    }
    setEditingTarget(false);
  }

  async function handleManualRefresh() {
    setRefreshing(true);
    try {
      await stats.refreshNow();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div
      className={cn(
        "relative min-h-full w-full overflow-x-clip bg-[#050811] text-slate-100",
        tvMode && "fixed inset-0 z-50 overflow-y-auto",
        className
      )}
    >
      {/* Broadcast Ambient Studio Lighting & Grid */}
      <div
        className={cn(
          "pointer-events-none inset-0 overflow-hidden",
          tvMode ? "fixed" : "absolute"
        )}
        aria-hidden="true"
      >
        <div className="absolute inset-0 broadcast-grid-bg opacity-65" />
        <div className="absolute -left-24 -top-24 h-[440px] w-[440px] rounded-full bg-emerald-500/12 blur-[120px]" />
        <div className="absolute right-0 top-12 h-[420px] w-[420px] rounded-full bg-cyan-500/12 blur-[130px]" />
        <div className="absolute bottom-0 left-1/3 h-[360px] w-[480px] rounded-full bg-indigo-500/10 blur-[140px]" />
        {dropWarning && (
          <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-rose-600/20 to-transparent" />
        )}
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-[1600px] flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
        {/* Top Broadcast Title & Controls Header */}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7FD6FF] via-[#2AA9FF] to-[#1E88E5] text-slate-950 shadow-[0_0_28px_rgba(42,169,255,0.5)]">
              <Trophy className="h-6 w-6 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                  Sales Command Center
                </h1>
                <LiveSyncHeartbeat
                  syncState={stats.syncState}
                  paused={stats.paused}
                  source={stats.source}
                  hasSimulation={stats.hasSimulation}
                  intervalMs={stats.pollIntervalMs}
                  compact
                />
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Real-time gamified leaderboard ·{" "}
                <span className="font-mono text-slate-300">
                  {stats.connection?.name ?? "No instance"}
                </span>{" "}
                · Auto-syncing every{" "}
                <span className="font-mono text-cyan-300">
                  {Math.round(stats.pollIntervalMs / 1000)}s
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Wall Clock */}
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 font-mono text-xs font-bold tabular-nums text-white backdrop-blur-md">
              <Clock className="h-3.5 w-3.5 text-cyan-300" />
              {clockLabel}
            </div>

            {/* Simulator show button if hidden for production */}
            {!simulatorVisible && onToggleSimulatorVisible && (
              <button
                type="button"
                onClick={() => onToggleSimulatorVisible(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/12 px-3 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/22 cursor-pointer whitespace-nowrap"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Test Events
              </button>
            )}

            {/* Sale announcement style: Spotlight / Wicket / Lower Third */}
            <div
              className="inline-flex rounded-xl border border-white/12 bg-white/[0.04] p-0.5 text-[11px]"
              role="group"
              aria-label="Sale announcement style"
            >
              {(
                [
                  {
                    id: "spotlight",
                    label: "Spotlight",
                    title: "Full-screen individual player-card announcement with voice + fanfare",
                  },
                  {
                    id: "takeover",
                    label: "Wicket",
                    title: "Full-screen broadcast wicket-style celebration",
                  },
                  { id: "lower-third", label: "Lower Third", title: "Compact bottom banner" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => stats.setCelebrationMode(opt.id)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold transition cursor-pointer whitespace-nowrap",
                    stats.celebrationMode === opt.id
                      ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-[0_0_14px_rgba(52,211,153,0.45)]"
                      : "text-slate-300 hover:text-white"
                  )}
                  title={opt.title}
                >
                  {opt.id === "takeover" && <Tv className="h-3 w-3" />}
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Entrance style: Auto-rotate / WWE / Stadium / Neon / Royal */}
            <div
              className="inline-flex rounded-xl border border-white/12 bg-white/[0.04] p-0.5 text-[11px]"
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
                  onClick={() => stats.setEntranceStyle(opt.id)}
                  className={cn(
                    "rounded-lg px-2.5 py-1.5 font-semibold transition cursor-pointer whitespace-nowrap",
                    stats.entranceStyle === opt.id
                      ? "bg-white/15 text-white shadow-[0_0_12px_rgba(255,255,255,0.12)]"
                      : "text-slate-300 hover:text-white"
                  )}
                  title={`Entrance style: ${opt.label}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Preview Announcement */}
            <button
              type="button"
              onClick={() => stats.previewCelebration()}
              disabled={stats.agents.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-gradient-to-r from-emerald-500/20 to-teal-500/20 px-3 py-2 text-xs font-semibold text-emerald-100 transition hover:brightness-125 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              title="Fire the full-screen sale announcement for the #1 closer (with audio)"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Preview Announcement
            </button>

            {/* Sound Sting Toggle */}
            <button
              type="button"
              onClick={() => stats.setSoundEnabled(!stats.soundEnabled)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer whitespace-nowrap",
                stats.soundEnabled
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                  : "border-white/12 bg-white/[0.05] text-slate-300 hover:bg-white/10"
              )}
              title="Toggle broadcast audio sting on each sale announcement"
            >
              {stats.soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {stats.soundEnabled ? "Sound On" : "Muted"}
              </span>
            </button>

            {/* Manual Refresh */}
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin text-cyan-300")} />
              Refresh
            </button>

            {/* TV Fullscreen Toggle */}
            {onToggleTvMode && (
              <button
                type="button"
                onClick={onToggleTvMode}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap",
                  tvMode
                    ? "border-amber-400/45 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30"
                    : "border-cyan-400/40 bg-gradient-to-r from-cyan-500/20 to-emerald-500/20 text-white hover:brightness-125"
                )}
              >
                {tvMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Tv className="h-3.5 w-3.5" />}
                {tvMode ? "Exit TV Mode" : "TV Fullscreen"}
              </button>
            )}
          </div>
        </div>

        {/* TV Mode Drop Rate & Live Ticker Bar */}
        {tvMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.04] px-4 py-2.5 backdrop-blur-xl">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                Logged In: <OdometerNumber value={cs.logged_in_agents} className="font-bold text-white" />
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                In-Call: <OdometerNumber value={cs.incall_count} className="font-bold" />
              </span>
              <span className="inline-flex items-center gap-1.5 text-cyan-300">
                Ready: <OdometerNumber value={cs.ready_count} className="font-bold" />
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-200">
                Dialed: <OdometerNumber value={cs.total_dialed_calls} className="font-bold text-white" />
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-200">
                Waiting: <OdometerNumber value={cs.calls_waiting} className="font-bold" />
              </span>
            </div>
            <div
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold",
                dropWarning
                  ? "animate-drop-alert bg-rose-600/25 text-rose-100"
                  : "border-white/10 bg-white/5 text-emerald-300"
              )}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Drop Rate: <OdometerNumber value={cs.drop_percentage} decimals={1} suffix="%" />
            </div>
          </div>
        )}

        {/* Collapsible Test Floor Events Simulator Bar */}
        {simulatorVisible && (
          <TestFloorEventsBar
            agents={stats.agents}
            hasSimulation={stats.hasSimulation}
            spikeDropRate={stats.spikeDropRate}
            pollIntervalMs={stats.pollIntervalMs}
            paused={stats.paused}
            onSimulateSale={stats.simulateSale}
            onSimulateOvertake={stats.simulateOvertakeLeader}
            onPreviewCelebration={stats.previewCelebration}
            celebrationMode={stats.celebrationMode}
            onChangeCelebrationMode={stats.setCelebrationMode}
            entranceStyle={stats.entranceStyle}
            onChangeEntranceStyle={stats.setEntranceStyle}
            onRandomizeStatuses={stats.randomizeStatuses}
            onSimulateDialBurst={() => stats.simulateDialBurst(14)}
            onToggleDropSpike={stats.toggleDropSpike}
            onResetSimulation={stats.resetSimulation}
            onChangePollInterval={stats.setPollIntervalMs}
            onTogglePaused={() => stats.setPaused((p) => !p)}
            onHideForProduction={
              onToggleSimulatorVisible ? () => onToggleSimulatorVisible(false) : undefined
            }
            defaultOpen={!tvMode}
          />
        )}

        {/* Error Warning */}
        {stats.error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{stats.error}</span>
          </div>
        )}

        {/* Hero Telemetry Row */}
        <Reveal delay={0.05}>
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Daily Sales Target Scoreboard */}
          <div
            className={cn(
              "relative overflow-hidden rounded-2xl border bg-white/[0.04] p-5 backdrop-blur-2xl lg:col-span-4",
              goalReached ? "border-amber-300/45" : "border-white/12"
            )}
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(42,169,255,0.26),transparent_60%)]" />
            <div className="relative z-10 flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#7FD6FF]">
                    <Target className="h-3.5 w-3.5" />
                    Daily Sales Goal
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs font-extrabold",
                      goalReached
                        ? "border-amber-300/50 bg-amber-400/20 text-amber-200"
                        : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                    )}
                  >
                    {goalReached && <Sparkles className="h-3 w-3 text-amber-300" />}
                    {Math.round(pctRaw)}%
                  </span>
                </div>

                <div className="mt-3 flex items-baseline gap-2">
                  <OdometerNumber
                    value={cs.total_sales}
                    className={cn(
                      "text-5xl font-black tracking-tight",
                      goalReached
                        ? "text-transparent bg-clip-text bg-gradient-to-b from-yellow-100 via-amber-300 to-amber-500"
                        : "text-white"
                    )}
                  />
                  <span className="font-mono text-xl text-slate-500">/</span>
                  {editingTarget ? (
                    <form onSubmit={handleSaveTarget} className="inline-flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        value={targetDraft}
                        onChange={(e) => setTargetDraft(e.target.value)}
                        autoFocus
                        className="w-24 rounded-lg border border-cyan-400/50 bg-slate-950 px-2 py-1 font-mono text-lg font-bold text-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-emerald-400 p-1.5 text-slate-950 hover:bg-emerald-300 cursor-pointer"
                        aria-label="Save daily target"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setTargetDraft(String(target));
                        setEditingTarget(true);
                      }}
                      className="group inline-flex items-center gap-1.5 font-mono text-xl font-bold text-slate-300 transition hover:text-cyan-200 cursor-pointer"
                      title="Edit daily sales target"
                    >
                      <OdometerNumber value={target} />
                      <Pencil className="h-3.5 w-3.5 text-slate-500 opacity-60 transition group-hover:text-cyan-300 group-hover:opacity-100" />
                    </button>
                  )}
                </div>

                {/* Animated Progress Bar */}
                <div className="relative mt-4 h-3.5 w-full overflow-hidden rounded-full border border-white/10 bg-slate-950/90">
                  <motion.div
                    initial={false}
                    animate={{ width: `${pctClamped}%` }}
                    transition={{ type: "spring", stiffness: 190, damping: 24 }}
                    className={cn(
                      "relative h-full overflow-hidden rounded-full",
                      goalReached
                        ? "bg-gradient-to-r from-[#2AA9FF] via-amber-300 to-yellow-200"
                        : "bg-gradient-to-r from-[#0B4FA8] via-[#1E88E5] to-[#7FD6FF]"
                    )}
                  >
                    <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-broadcast-shimmer" />
                  </motion.div>
                  <span className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-white/15" />
                  <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-white/15" />
                  <span className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-white/15" />
                </div>
                <p className="mt-2 font-mono text-[11px] text-slate-400">
                  {goalReached ? (
                    <span className="text-amber-300 font-semibold">
                      Target crushed by +{cs.total_sales - target} sales!
                    </span>
                  ) : (
                    <>
                      <span className="font-semibold text-white">{target - cs.total_sales}</span> sales
                      remaining to reach daily target
                    </>
                  )}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
                <div className="rounded-xl border border-white/8 bg-white/[0.03] px-2.5 py-2">
                  <p className="flex items-center gap-1 text-[9.5px] uppercase tracking-wider text-slate-400">
                    <TrendingUp className="h-3 w-3 text-cyan-300" /> Conv
                  </p>
                  <OdometerNumber
                    value={cs.conversion_rate}
                    decimals={1}
                    suffix="%"
                    className="mt-1 text-base font-extrabold text-cyan-200"
                  />
                </div>
                <div className="rounded-xl border border-white/8 bg-white/[0.03] px-2.5 py-2">
                  <p className="flex items-center gap-1 text-[9.5px] uppercase tracking-wider text-slate-400">
                    <PhoneOutgoing className="h-3 w-3 text-indigo-300" /> Dialed
                  </p>
                  <OdometerNumber
                    value={cs.total_dialed_calls}
                    className="mt-1 text-base font-extrabold text-white"
                  />
                </div>
                <div className="rounded-xl border border-white/8 bg-white/[0.03] px-2.5 py-2">
                  <p className="flex items-center gap-1 text-[9.5px] uppercase tracking-wider text-slate-400">
                    <Clock className="h-3 w-3 text-emerald-300" /> Avg Talk
                  </p>
                  <p className="mt-1 font-mono text-base font-extrabold tabular-nums text-white">
                    {formatTalkTime(cs.avg_talk_sec)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Top 3 Closers Podium */}
          <div className="rounded-2xl border border-white/12 bg-white/[0.035] p-5 backdrop-blur-2xl lg:col-span-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-amber-300">
                <Crown className="h-3.5 w-3.5" />
                Top Closers Podium
              </span>
              <span className="font-mono text-[10px] text-slate-400">Auto-ranked by SALE</span>
            </div>
            {top3.length === 0 ? (
              <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-white/10 text-xs text-slate-500">
                Waiting for active agents...
              </div>
            ) : (
              <LayoutGroup id="podium-group">
                <div className="grid gap-3 sm:grid-cols-3">
                  {top3.map((agent, idx) => (
                    <TiltCard key={agent.agent_id} intensity={10} className="rounded-2xl">
                      <PodiumCard
                        agent={agent}
                        place={(idx + 1) as 1 | 2 | 3}
                        isHighlighted={stats.lastSaleAgentId === agent.agent_id}
                      />
                    </TiltCard>
                  ))}
                </div>
              </LayoutGroup>
            )}
          </div>

          {/* Floor Distribution & Drop Health */}
          <div
            className={cn(
              "relative overflow-hidden rounded-2xl border bg-white/[0.04] p-5 backdrop-blur-2xl lg:col-span-3",
              dropWarning ? "animate-drop-alert bg-rose-950/35" : "border-white/12"
            )}
          >
            <div className="flex h-full flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-cyan-300">
                    <Headphones className="h-3.5 w-3.5" />
                    Floor Pulse
                  </span>
                  <span className="font-mono text-xs font-bold text-white">
                    <OdometerNumber value={cs.logged_in_agents} /> online
                  </span>
                </div>

                {/* Stacked state distribution bar */}
                <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-950 p-0.5 ring-1 ring-white/10">
                  <motion.div
                    animate={{ width: `${(cs.incall_count / totalOnline) * 100}%` }}
                    transition={ROW_SPRING}
                    className="h-full rounded-l-full bg-emerald-400"
                    title={`In-Call: ${cs.incall_count}`}
                  />
                  <motion.div
                    animate={{ width: `${(cs.ready_count / totalOnline) * 100}%` }}
                    transition={ROW_SPRING}
                    className="h-full bg-cyan-400"
                    title={`Ready: ${cs.ready_count}`}
                  />
                  <motion.div
                    animate={{ width: `${(cs.dispo_count / totalOnline) * 100}%` }}
                    transition={ROW_SPRING}
                    className="h-full bg-amber-400"
                    title={`Dispo: ${cs.dispo_count}`}
                  />
                  <motion.div
                    animate={{ width: `${(cs.paused_count / totalOnline) * 100}%` }}
                    transition={ROW_SPRING}
                    className="h-full rounded-r-full bg-rose-400"
                    title={`Paused: ${cs.paused_count}`}
                  />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1.5">
                    <span className="text-[10.5px] font-semibold text-emerald-200">INCALL</span>
                    <OdometerNumber value={cs.incall_count} className="font-bold text-white" />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1.5">
                    <span className="text-[10.5px] font-semibold text-cyan-200">READY</span>
                    <OdometerNumber value={cs.ready_count} className="font-bold text-white" />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5">
                    <span className="text-[10.5px] font-semibold text-amber-200">DISPO</span>
                    <OdometerNumber value={cs.dispo_count} className="font-bold text-white" />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-rose-400/25 bg-rose-500/10 px-2.5 py-1.5">
                    <span className="text-[10.5px] font-semibold text-rose-200">PAUSED</span>
                    <OdometerNumber value={cs.paused_count} className="font-bold text-white" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
                <div className="rounded-xl border border-white/10 bg-slate-950/55 px-3 py-2">
                  <p className="text-[9.5px] uppercase tracking-wider text-slate-400">Waiting</p>
                  <OdometerNumber
                    value={cs.calls_waiting}
                    className={cn(
                      "mt-0.5 text-xl font-black",
                      cs.calls_waiting >= 5
                        ? "text-rose-300"
                        : cs.calls_waiting > 0
                          ? "text-amber-300"
                          : "text-white"
                    )}
                  />
                </div>
                <div
                  className={cn(
                    "rounded-xl border px-3 py-2",
                    dropWarning
                      ? "border-rose-400/70 bg-rose-600/25"
                      : "border-white/10 bg-slate-950/55"
                  )}
                >
                  <p
                    className={cn(
                      "flex items-center gap-1 text-[9.5px] uppercase tracking-wider",
                      dropWarning ? "font-bold text-rose-200" : "text-slate-400"
                    )}
                  >
                    {dropWarning && <AlertTriangle className="h-3 w-3 text-rose-300" />}
                    Drop %
                  </p>
                  <OdometerNumber
                    value={cs.drop_percentage}
                    decimals={1}
                    suffix="%"
                    className={cn(
                      "mt-0.5 text-xl font-black",
                      dropWarning ? "text-rose-100" : "text-emerald-300"
                    )}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        </Reveal>

        {/* Gamified Auto-Sorting Agent Leaderboard */}
        <Reveal delay={0.1}>
        <section
          className="relative overflow-hidden rounded-2xl border border-white/12 bg-white/[0.035] shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur-2xl"
          aria-label="Live gamified sales leaderboard"
        >
          {/* Leaderboard Toolbar */}
          <div className="flex flex-col gap-3 border-b border-white/10 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold tracking-wide text-white uppercase font-mono mr-1">
                Live Agent Leaderboard
              </h2>
              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10.5px] text-slate-300">
                {filteredAndSortedAgents.length} / {stats.agents.length}
              </span>

              {/* Campaign pills */}
              <div className="flex flex-wrap items-center gap-1 ml-1">
                <button
                  type="button"
                  onClick={() => setCampaignFilter("ALL")}
                  className={cn(
                    "rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold transition cursor-pointer",
                    campaignFilter === "ALL"
                      ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-100"
                      : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                  )}
                >
                  ALL
                </button>
                {availableCampaigns.map((camp) => (
                  <button
                    key={camp}
                    type="button"
                    onClick={() => setCampaignFilter(camp)}
                    className={cn(
                      "rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold transition cursor-pointer",
                      campaignFilter === camp
                        ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-100"
                        : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                    )}
                  >
                    {camp}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-white/10 bg-slate-950/60 p-0.5 text-[10.5px]">
                {STATUS_FILTERS.map((sf) => (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() => setStatusFilter(sf.id)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 font-medium transition cursor-pointer whitespace-nowrap",
                      statusFilter === sf.id
                        ? "bg-white/15 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    )}
                  >
                    {sf.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find agent or ext..."
                  className="w-44 rounded-xl border border-white/12 bg-slate-950/60 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Scrollable CSS-Grid Table for silky 60fps Framer Motion layout sorting */}
          <div className="overflow-x-auto">
            <div className="min-w-[860px]">
              {/* Column Headers */}
              <div className="grid grid-cols-[78px_minmax(190px,1.4fr)_92px_130px_112px_100px_140px_168px] items-center gap-3 border-b border-white/10 bg-slate-950/55 px-5 py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                <div>Rank</div>
                <div>Agent</div>
                <div>Ext</div>
                <div>Campaign</div>
                <button
                  type="button"
                  onClick={() => setSortKey("talk")}
                  className={cn(
                    "inline-flex items-center justify-end gap-1 hover:text-white cursor-pointer",
                    sortKey === "talk" && "text-cyan-300"
                  )}
                >
                  Talk Time <ArrowUpDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setSortKey("calls")}
                  className={cn(
                    "inline-flex items-center justify-end gap-1 hover:text-white cursor-pointer",
                    sortKey === "calls" && "text-cyan-300"
                  )}
                >
                  Calls <ArrowUpDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setSortKey("sales")}
                  className={cn(
                    "inline-flex items-center justify-end gap-1 hover:text-white cursor-pointer",
                    sortKey === "sales" && "text-emerald-300"
                  )}
                >
                  Closed Sales <ArrowUpDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setSortKey("status")}
                  className={cn(
                    "inline-flex items-center justify-end gap-1 hover:text-white cursor-pointer",
                    sortKey === "status" && "text-cyan-300"
                  )}
                >
                  Live Status <ArrowUpDown className="h-3 w-3" />
                </button>
              </div>

              {/* Animated Rows */}
              <div className="divide-y divide-white/[0.06] p-2 space-y-1.5">
                {stats.loading && stats.agents.length === 0 ? (
                  <div className="flex h-48 items-center justify-center font-mono text-xs text-slate-400">
                    Syncing live VICIdial agent roster...
                  </div>
                ) : filteredAndSortedAgents.length === 0 ? (
                  <div className="flex h-40 items-center justify-center text-xs text-slate-400">
                    No logged-in agents match the active filter.
                  </div>
                ) : (
                  <LayoutGroup id="leaderboard-rows">
                    <AnimatePresence initial={false}>
                      {filteredAndSortedAgents.map((agent) => {
                        const isTop1 = agent.rank === 1;
                        const isTop2 = agent.rank === 2;
                        const isTop3 = agent.rank === 3;
                        const isJustClosed = stats.lastSaleAgentId === agent.agent_id;
                        const isOnCall = agent.status === "INCALL" || agent.status === "CLOSER";
                        const liveTalkSec = agent.talk_time_sec + (isOnCall ? elapsedSincePoll : 0);
                        const barPct = Math.round((agent.sales_today / maxSales) * 100);

                        const rowTone = isJustClosed
                          ? "border-emerald-400/75 bg-gradient-to-r from-emerald-500/22 via-teal-500/12 to-cyan-500/10 shadow-[0_0_28px_rgba(16,185,129,0.28)]"
                          : isTop1
                            ? "border-amber-300/35 bg-gradient-to-r from-amber-400/14 via-amber-500/[0.04] to-transparent"
                            : isTop2
                              ? "border-slate-300/25 bg-gradient-to-r from-slate-200/10 via-white/[0.02] to-transparent"
                              : isTop3
                                ? "border-orange-400/25 bg-gradient-to-r from-orange-500/10 via-white/[0.02] to-transparent"
                                : "border-white/[0.05] bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]";

                        return (
                          <motion.div
                            key={agent.agent_id}
                            layout="position"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            transition={ROW_SPRING}
                            className={cn(
                              "grid grid-cols-[78px_minmax(190px,1.4fr)_92px_130px_112px_100px_140px_168px] items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors will-change-transform",
                              rowTone
                            )}
                          >
                            {/* Rank + Delta */}
                            <div className="flex items-center gap-1.5">
                              <RankMedallion rank={agent.rank} />
                              <AnimatePresence>
                                {agent.rankDelta !== 0 && (
                                  <motion.span
                                    initial={{ opacity: 0, scale: 0.6, y: agent.rankDelta > 0 ? 6 : -6 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.6 }}
                                    className={cn(
                                      "inline-flex items-center font-mono text-[10px] font-black",
                                      agent.rankDelta > 0 ? "text-emerald-300" : "text-rose-400"
                                    )}
                                  >
                                    {agent.rankDelta > 0 ? (
                                      <>
                                        <ArrowUp className="h-3 w-3" />
                                        {agent.rankDelta}
                                      </>
                                    ) : (
                                      <>
                                        <ArrowDown className="h-3 w-3" />
                                        {Math.abs(agent.rankDelta)}
                                      </>
                                    )}
                                  </motion.span>
                                )}
                              </AnimatePresence>
                            </div>

                            {/* Agent Name */}
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div
                                className={cn(
                                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-mono text-xs font-extrabold",
                                  isJustClosed
                                    ? "border-emerald-300 bg-emerald-400/25 text-emerald-100"
                                    : isTop1
                                      ? "border-amber-300/50 bg-amber-400/15 text-amber-200"
                                      : "border-white/12 bg-white/[0.06] text-slate-100"
                                )}
                              >
                                {getInitials(agent.full_name)}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-sm font-bold text-white">
                                    {agent.full_name}
                                  </p>
                                  {isJustClosed && (
                                    <span className="rounded bg-emerald-400/25 px-1.5 py-px font-mono text-[9px] font-extrabold uppercase text-emerald-200 border border-emerald-400/45">
                                      +SALE
                                    </span>
                                  )}
                                </div>
                                <p className="truncate font-mono text-[10px] text-slate-400">
                                  ID {agent.agent_id}
                                  {agent.user_group ? ` · ${agent.user_group}` : ""}
                                </p>
                              </div>
                            </div>

                            {/* Extension */}
                            <div className="font-mono text-xs font-semibold tabular-nums text-slate-300">
                              {agent.extension}
                            </div>

                            {/* Campaign ID */}
                            <div>
                              <span className="inline-block max-w-full truncate rounded-md border border-white/12 bg-slate-950/65 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-200">
                                {agent.campaign_id}
                              </span>
                            </div>

                            {/* Talk Time */}
                            <div
                              className={cn(
                                "text-right font-mono text-xs font-semibold tabular-nums",
                                isOnCall ? "text-emerald-300" : "text-slate-300"
                              )}
                            >
                              {formatTalkTime(liveTalkSec)}
                            </div>

                            {/* Total Calls */}
                            <div className="text-right">
                              <OdometerNumber
                                value={agent.calls_today}
                                className="text-sm font-bold text-slate-100"
                              />
                            </div>

                            {/* Closed Sales + Relative Bar */}
                            <div className="flex flex-col items-end gap-1">
                              <div className="flex items-baseline gap-1.5">
                                <OdometerNumber
                                  value={agent.sales_today}
                                  className={cn(
                                    "text-lg font-black",
                                    isJustClosed
                                      ? "text-emerald-300"
                                      : isTop1
                                        ? "text-amber-200"
                                        : "text-white"
                                  )}
                                />
                                <span className="font-mono text-[9.5px] text-slate-400">
                                  {(agent.conversion_rate ?? 0).toFixed(1)}%
                                </span>
                              </div>
                              <div className="h-1 w-24 overflow-hidden rounded-full bg-white/10">
                                <motion.div
                                  animate={{ width: `${barPct}%` }}
                                  transition={ROW_SPRING}
                                  className={cn(
                                    "h-full rounded-full",
                                    isTop1
                                      ? "bg-gradient-to-r from-amber-400 to-yellow-200"
                                      : isTop2
                                        ? "bg-gradient-to-r from-slate-300 to-white"
                                        : isTop3
                                          ? "bg-gradient-to-r from-orange-500 to-amber-300"
                                          : "bg-gradient-to-r from-emerald-500 to-cyan-400"
                                  )}
                                />
                              </div>
                            </div>

                            {/* Real-Time Status Badge */}
                            <div className="flex justify-end">
                              <BroadcastStatusBadge
                                status={agent.status}
                                pauseCode={agent.pause_code}
                              />
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </LayoutGroup>
                )}
              </div>
            </div>
          </div>
        </section>
        </Reveal>

        {/* Sale announcement layer (full-screen takeover or lower-third) is rendered globally by WallboardProvider */}
        <p className="pb-2 text-center font-mono text-[10px] uppercase tracking-[0.24em] text-slate-500">
          Sale announcements broadcast as{" "}
          <span className="text-emerald-300">
            {stats.celebrationMode === "takeover" ? "Full-Screen Takeover" : "Lower Third"}
          </span>{" "}
          · click anywhere or press Esc to skip
        </p>
      </div>
    </div>
  );
}

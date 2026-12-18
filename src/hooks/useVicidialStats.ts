"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playSaleSting } from "@/components/wallboard/sound";
import {
  buildDealEvent,
  resolveAnnouncement,
  resolveDirectory,
  sortBySales,
} from "@/lib/wallboard-relations";
import {
  type AgentLiveStatus,
  type AgentOverride,
  type CelebrationMode,
  type DealClosedEvent,
  type EntranceStyleChoice,
  type EntranceStyleId,
  type LiveEvent,
  type MilestoneEvent,
  type RankedLiveAgent,
  type SoundPack,
  type TeamOverride,
  type VicidialCampaignStats,
  type VicidialLiveAgent,
  type WallboardConnectionMeta,
  type WallboardPayload,
} from "@/components/wallboard/types";

export interface UseVicidialStatsOptions {
  /** Backend JSON endpoint returning vicidial_live_agents & vicidial_campaign_stats */
  endpoint?: string;
  /** Polling cadence in milliseconds (default: 3000ms) */
  intervalMs?: number;
  /** Enable or pause automatic polling */
  enabled?: boolean;
  /** Optional ViciDial connection UUID scope */
  connectionId?: string | null;
  /** Duration in ms to hold each Deal Closed lower-third celebration (default: 5000ms) */
  celebrationMs?: number;
}

interface SimOverlay {
  salesDelta: Record<string, number>;
  callsDelta: Record<string, number>;
  statusOverride: Record<string, { status: AgentLiveStatus; pause_code?: string }>;
  extraDialed: number;
  extraWaiting: number;
  spikeDropRate: boolean;
}

const EMPTY_OVERLAY: SimOverlay = {
  salesDelta: {},
  callsDelta: {},
  statusOverride: {},
  extraDialed: 0,
  extraWaiting: 0,
  spikeDropRate: false,
};

const EMPTY_STATS: VicidialCampaignStats = {
  logged_in_agents: 0,
  incall_count: 0,
  ready_count: 0,
  dispo_count: 0,
  paused_count: 0,
  total_dialed_calls: 0,
  calls_waiting: 0,
  drop_percentage: 0,
  total_sales: 0,
  daily_target: 100,
  conversion_rate: 0,
  avg_talk_sec: 0,
  campaigns: [],
};

const SIM_PAUSE_CODES = ["BREAK", "LUNCH", "COACH", "TRAIN", "WRAP", "MEET"];
const SIM_STATUS_POOL: AgentLiveStatus[] = [
  "INCALL",
  "INCALL",
  "INCALL",
  "INCALL",
  "READY",
  "READY",
  "READY",
  "DISPO",
  "DISPO",
  "PAUSED",
  "PAUSED",
  "CLOSER",
];

function applyOverlay(
  rawAgents: VicidialLiveAgent[],
  rawStats: VicidialCampaignStats,
  overlay: SimOverlay
): { agents: VicidialLiveAgent[]; stats: VicidialCampaignStats; hasSim: boolean } {
  const hasSim =
    overlay.extraDialed > 0 ||
    overlay.extraWaiting !== 0 ||
    overlay.spikeDropRate ||
    Object.keys(overlay.salesDelta).length > 0 ||
    Object.keys(overlay.callsDelta).length > 0 ||
    Object.keys(overlay.statusOverride).length > 0;

  if (!hasSim) {
    return { agents: rawAgents, stats: rawStats, hasSim: false };
  }

  let incall = 0;
  let ready = 0;
  let dispo = 0;
  let paused = 0;
  let totalSales = 0;
  let totalAgentCalls = 0;
  let totalAddedCalls = 0;
  let totalTalk = 0;

  const agents = rawAgents.map((a) => {
    const sDelta = overlay.salesDelta[a.agent_id] ?? 0;
    const cDelta = overlay.callsDelta[a.agent_id] ?? 0;
    const ov = overlay.statusOverride[a.agent_id];
    const status = ov ? ov.status : a.status;
    const pause_code = ov
      ? status === "PAUSED"
        ? ov.pause_code || "BREAK"
        : undefined
      : a.pause_code;
    const sales_today = Math.max(0, a.sales_today + sDelta);
    const calls_today = Math.max(sales_today, a.calls_today + cDelta);

    if (status === "INCALL" || status === "CLOSER") incall++;
    else if (status === "READY") ready++;
    else if (status === "DISPO") dispo++;
    else paused++;

    totalSales += sales_today;
    totalAgentCalls += calls_today;
    totalAddedCalls += cDelta;
    totalTalk += a.talk_time_sec;

    return {
      ...a,
      status,
      pause_code,
      sales_today,
      calls_today,
      conversion_rate: calls_today > 0 ? Number(((sales_today / calls_today) * 100).toFixed(1)) : 0,
    };
  });

  const totalDialed = rawStats.total_dialed_calls + totalAddedCalls + overlay.extraDialed;
  const callsWaiting = Math.max(0, rawStats.calls_waiting + overlay.extraWaiting);
  const dropPercentage = overlay.spikeDropRate
    ? Math.max(4.2, Number((rawStats.drop_percentage + 2.1).toFixed(1)))
    : rawStats.drop_percentage;
  const conversionRate =
    totalAgentCalls > 0 ? Number(((totalSales / totalAgentCalls) * 100).toFixed(1)) : rawStats.conversion_rate;
  const avgTalkSec = totalAgentCalls > 0 ? Math.round(totalTalk / totalAgentCalls) : rawStats.avg_talk_sec;

  return {
    agents,
    stats: {
      ...rawStats,
      logged_in_agents: agents.length,
      incall_count: incall,
      ready_count: ready,
      dispo_count: dispo,
      paused_count: paused,
      total_dialed_calls: totalDialed,
      calls_waiting: callsWaiting,
      drop_percentage: dropPercentage,
      total_sales: totalSales,
      conversion_rate: conversionRate,
      avg_talk_sec: avgTalkSec,
    },
    hasSim: true,
  };
}

export function useVicidialStats(options: UseVicidialStatsOptions = {}) {
  const {
    endpoint = "/api/vicidial/live-wallboard",
    intervalMs = 3000,
    enabled = true,
    connectionId = null,
    celebrationMs = 5000,
  } = options;

  const [rawAgents, setRawAgents] = useState<VicidialLiveAgent[]>([]);
  const [rawStats, setRawStats] = useState<VicidialCampaignStats>(EMPTY_STATS);
  const [connection, setConnection] = useState<WallboardConnectionMeta | null>(null);
  const [source, setSource] = useState<"live" | "sandbox">("sandbox");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<"synced" | "syncing" | "error">("syncing");
  const [pollCount, setPollCount] = useState(0);

  const [overlay, setOverlay] = useState<SimOverlay>(EMPTY_OVERLAY);
  const [rankDeltas, setRankDeltas] = useState<Record<string, number>>({});
  const [lastSaleAgentId, setLastSaleAgentId] = useState<string | null>(null);
  const [celebrationQueue, setCelebrationQueue] = useState<DealClosedEvent[]>([]);
  const [activeCelebration, setActiveCelebration] = useState<DealClosedEvent | null>(null);

  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>([]);
  const [activeMilestone, setActiveMilestone] = useState<MilestoneEvent | null>(null);
  const milestoneRef = useRef<{
    connId: string | null;
    sales: number;
    target: number;
    leaderId: string | null;
  }>({ connId: null, sales: 0, target: 0, leaderId: null });
  const milestoneTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [showSimulatorConfig, setShowSimulatorConfig] = useState<boolean>(true);
  const [celebrationMode, setCelebrationModeState] = useState<CelebrationMode>("spotlight");
  const [entranceStyle, setEntranceStyleState] = useState<EntranceStyleChoice>("auto");
  const [activeCelebrationStyle, setActiveCelebrationStyle] = useState<EntranceStyleId>("wwe");
  const [activeCelebrationPack, setActiveCelebrationPack] = useState<SoundPack | null>(null);
  const [soundPacks, setSoundPacks] = useState<SoundPack[]>([]);
  const [directoryTeams, setDirectoryTeams] = useState<TeamOverride[]>([]);
  const [directoryAgents, setDirectoryAgents] = useState<AgentOverride[]>([]);
  const teamsRef = useRef<TeamOverride[]>([]);
  const agentOverridesRef = useRef<AgentOverride[]>([]);
  const [celebrationDurationMs, setCelebrationDurationMs] = useState<number>(celebrationMs);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [pollIntervalMs, setPollIntervalMs] = useState<number>(intervalMs);
  const [paused, setPaused] = useState<boolean>(false);
  const soundEnabledRef = useRef<boolean>(true);
  const celebrationModeRef = useRef<CelebrationMode>("spotlight");
  const entranceStyleRef = useRef<EntranceStyleChoice>("auto");
  const styleRotationRef = useRef<number>(0);
  const soundPacksRef = useRef<SoundPack[]>([]);

  // Refs for diff detection across live 3s polls without stale closures
  const prevPollSalesRef = useRef<Map<string, number>>(new Map());
  const prevPollConnIdRef = useRef<string | null>(null);
  const prevRanksRef = useRef<Map<string, number>>(new Map());
  const overlayRef = useRef<SimOverlay>(EMPTY_OVERLAY);
  const rawAgentsRef = useRef<VicidialLiveAgent[]>([]);
  const rawStatsRef = useRef<VicidialCampaignStats>(EMPTY_STATS);
  const inFlightRef = useRef<boolean>(false);
  const rankDeltaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    overlayRef.current = overlay;
  }, [overlay]);

  useEffect(() => {
    rawAgentsRef.current = rawAgents;
  }, [rawAgents]);

  useEffect(() => {
    rawStatsRef.current = rawStats;
  }, [rawStats]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    celebrationModeRef.current = celebrationMode;
  }, [celebrationMode]);

  useEffect(() => {
    entranceStyleRef.current = entranceStyle;
  }, [entranceStyle]);

  useEffect(() => {
    soundPacksRef.current = soundPacks;
  }, [soundPacks]);

  useEffect(() => {
    teamsRef.current = directoryTeams;
  }, [directoryTeams]);

  useEffect(() => {
    agentOverridesRef.current = directoryAgents;
  }, [directoryAgents]);

  // Load custom team + agent directory overrides
  const refreshDirectory = useCallback(async () => {
    try {
      const qs = connectionId ? `?connectionId=${encodeURIComponent(connectionId)}` : "";
      const res = await fetch(`/api/wallboard/directory${qs}`, { cache: "no-store" });
      const data = await res.json();
      if (data.ok) {
        if (Array.isArray(data.teams)) setDirectoryTeams(data.teams as TeamOverride[]);
        if (Array.isArray(data.agents)) setDirectoryAgents(data.agents as AgentOverride[]);
      }
    } catch {
      // ignore — raw ViciDial names still work
    }
  }, [connectionId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshDirectory();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshDirectory]);

  // Load custom sound packs (music/SFX links + voice settings) for this connection
  const refreshSoundPacks = useCallback(async () => {
    try {
      const qs = connectionId ? `?connectionId=${encodeURIComponent(connectionId)}` : "";
      const res = await fetch(`/api/wallboard/sound-packs${qs}`, { cache: "no-store" });
      const data = await res.json();
      if (data.ok && Array.isArray(data.packs)) {
        setSoundPacks(data.packs as SoundPack[]);
      }
    } catch {
      // ignore — built-in styles still work
    }
  }, [connectionId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshSoundPacks();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshSoundPacks]);

  const flashRankChanges = useCallback((oldList: VicidialLiveAgent[], newList: VicidialLiveAgent[]) => {
    const oldSorted = sortBySales(oldList);
    const newSorted = sortBySales(newList);
    const oldRankMap = new Map(oldSorted.map((a, i) => [a.agent_id, i + 1]));
    const deltas: Record<string, number> = {};
    let changed = false;
    newSorted.forEach((a, i) => {
      const prev = oldRankMap.get(a.agent_id);
      const next = i + 1;
      if (prev !== undefined && prev !== next) {
        deltas[a.agent_id] = prev - next;
        changed = true;
      }
    });
    if (changed) {
      setRankDeltas(deltas);
      if (rankDeltaTimerRef.current) clearTimeout(rankDeltaTimerRef.current);
      rankDeltaTimerRef.current = setTimeout(() => {
        setRankDeltas({});
      }, 6500);
    }
    prevRanksRef.current = new Map(newSorted.map((a, i) => [a.agent_id, i + 1]));
  }, []);

  const flashSaleHighlight = useCallback((agentId: string) => {
    setLastSaleAgentId(agentId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setLastSaleAgentId((curr) => (curr === agentId ? null : curr));
    }, 5200);
  }, []);

  const pushEvents = useCallback((items: LiveEvent[]) => {
    setLiveEvents((prev) => [...items, ...prev].slice(0, 14));
  }, []);

  const fireMilestone = useCallback((m: MilestoneEvent) => {
    setActiveMilestone(m);
    if (milestoneTimerRef.current) clearTimeout(milestoneTimerRef.current);
    milestoneTimerRef.current = setTimeout(() => {
      setActiveMilestone(null);
    }, 4200);
  }, []);

  const dismissMilestone = useCallback(() => {
    if (milestoneTimerRef.current) clearTimeout(milestoneTimerRef.current);
    setActiveMilestone(null);
  }, []);

  /** Detects floor milestones (25/50/75/100% of target) and #1 leader changes. */
  const evaluateMilestones = useCallback(
    (opts: {
      connId: string | null;
      sales: number;
      target: number;
      leaderId: string | null;
      leaderName: string | null;
    }) => {
      const prev = milestoneRef.current;
      const target = Math.max(1, opts.target);
      const nowIso = new Date().toISOString();

      // Connection or target changed → re-baseline silently (no announcements)
      if (prev.connId !== opts.connId || prev.target !== target) {
        milestoneRef.current = {
          connId: opts.connId,
          sales: opts.sales,
          target,
          leaderId: opts.leaderId,
        };
        return;
      }

      const prevPct = (prev.sales / target) * 100;
      const nextPct = (opts.sales / target) * 100;

      const thresholds: Array<{
        pct: number;
        kind: MilestoneEvent["kind"];
        title: string;
        subtitle: string;
      }> = [
        { pct: 25, kind: "target25", title: "QUARTER MARK!", subtitle: "25% of the daily sales target is done" },
        { pct: 50, kind: "target50", title: "HALF CENTURY!", subtitle: "50% of the daily target chased down" },
        { pct: 75, kind: "target75", title: "THREE-QUARTER MARK!", subtitle: "75% of the daily target complete" },
        { pct: 100, kind: "target100", title: "CENTURY! TARGET HIT", subtitle: "The floor has chased down the daily goal" },
      ];

      for (const t of thresholds) {
        if (prevPct < t.pct && nextPct >= t.pct) {
          fireMilestone({
            id: `ms-${t.kind}-${Date.now()}`,
            kind: t.kind,
            title: t.title,
            subtitle: `${opts.sales} of ${target} sales · ${t.subtitle}`,
            value: opts.sales,
            timestamp: nowIso,
          });
          pushEvents([
            {
              id: `ev-${t.kind}-${Date.now()}`,
              kind: "milestone",
              title: t.title,
              detail: `${opts.sales}/${target} sales on the floor`,
              timestamp: nowIso,
            },
          ]);
          break;
        }
      }

      if (prev.leaderId && opts.leaderId && prev.leaderId !== opts.leaderId && opts.leaderName) {
        fireMilestone({
          id: `ms-leader-${Date.now()}`,
          kind: "leader",
          title: `${opts.leaderName} TAKES #1`,
          subtitle: "New leader on the sales leaderboard",
          value: opts.sales,
          agentName: opts.leaderName,
          timestamp: nowIso,
        });
        pushEvents([
          {
            id: `ev-leader-${Date.now()}`,
            kind: "leader",
            title: `${opts.leaderName} is the new #1`,
            detail: "Leaderboard lead change",
            timestamp: nowIso,
          },
        ]);
      }

      milestoneRef.current = {
        connId: opts.connId,
        sales: opts.sales,
        target,
        leaderId: opts.leaderId,
      };
    },
    [fireMilestone, pushEvents]
  );

  const fetchSnapshot = useCallback(
    async (forceRefresh = false) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      try {
        const params = new URLSearchParams();
        if (connectionId) params.set("connectionId", connectionId);
        if (forceRefresh) params.set("refresh", "1");
        const qs = params.toString();
        const url = qs ? `${endpoint}?${qs}` : endpoint;

        const res = await fetch(url, { cache: "no-store" });
        const data = (await res.json()) as WallboardPayload;
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }

        const nextConnId = data.connection?.id ?? null;
        const incomingAgents = data.vicidial_live_agents ?? [];
        const incomingStats = data.vicidial_campaign_stats ?? EMPTY_STATS;

        // Detect real SALE increments only after baseline is established for the same connection
        if (prevPollConnIdRef.current !== null && prevPollConnIdRef.current === nextConnId) {
          const prevCombined = resolveDirectory(
            applyOverlay(rawAgentsRef.current, rawStatsRef.current, overlayRef.current).agents,
            teamsRef.current,
            agentOverridesRef.current
          );
          const nextCombined = resolveDirectory(
            applyOverlay(incomingAgents, incomingStats, overlayRef.current).agents,
            teamsRef.current,
            agentOverridesRef.current
          );

          const prevRankMap = new Map(sortBySales(prevCombined).map((a, i) => [a.agent_id, i + 1]));
          const nextRankMap = new Map(sortBySales(nextCombined).map((a, i) => [a.agent_id, i + 1]));
          const nextCombinedStats = applyOverlay(
            incomingAgents,
            incomingStats,
            overlayRef.current
          ).stats;
          const events: DealClosedEvent[] = [];

          for (const agent of incomingAgents) {
            const prevSales = prevPollSalesRef.current.get(agent.agent_id);
            if (prevSales !== undefined && agent.sales_today > prevSales) {
              const delta = agent.sales_today - prevSales;
              const effectiveAgent =
                nextCombined.find((a) => a.agent_id === agent.agent_id) ?? agent;
              events.push(
                buildDealEvent({
                  id: `live-${agent.agent_id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  agent: effectiveAgent,
                  delta,
                  prevRank: prevRankMap.get(agent.agent_id) ?? null,
                  newRank: nextRankMap.get(agent.agent_id) ?? 1,
                  combinedAgents: nextCombined,
                  stats: nextCombinedStats,
                  timestamp: data.timestamp,
                  simulated: false,
                })
              );
            }
          }

          if (events.length > 0) {
            flashRankChanges(prevCombined, nextCombined);
            flashSaleHighlight(events[events.length - 1].agent_id);
            setCelebrationQueue((q) => [...q, ...events].slice(-4));
            pushEvents(
              events.map((ev) => ({
                id: `ev-${ev.id}`,
                kind: "sale" as const,
                title: `${ev.full_name} closed ${ev.delta > 1 ? `${ev.delta} sales` : "a sale"}`,
                detail: `${ev.campaign_id} · Team ${ev.team} · now #${ev.new_rank}`,
                timestamp: ev.timestamp,
              }))
            );
          }
        } else {
          // Switching connection or first mount: reset local sim overlay & seed baseline
          setOverlay(EMPTY_OVERLAY);
          setRankDeltas({});
          setLiveEvents([]);
          setActiveMilestone(null);
          prevRanksRef.current = new Map(
            sortBySales(incomingAgents).map((a, i) => [a.agent_id, i + 1])
          );
        }

        // Milestone + leader-change detection on the combined (live + simulator) view
        const combinedAfter = applyOverlay(incomingAgents, incomingStats, overlayRef.current);
        const leaderAfter = sortBySales(combinedAfter.agents)[0];
        evaluateMilestones({
          connId: nextConnId,
          sales: combinedAfter.stats.total_sales,
          target: combinedAfter.stats.daily_target,
          leaderId: leaderAfter?.agent_id ?? null,
          leaderName: leaderAfter?.full_name ?? null,
        });

        prevPollConnIdRef.current = nextConnId;
        prevPollSalesRef.current = new Map(incomingAgents.map((a) => [a.agent_id, a.sales_today]));

        setRawAgents(incomingAgents);
        setRawStats(incomingStats);
        setConnection(data.connection);
        setSource(data.source);
        if (typeof data.config?.show_simulator === "boolean") {
          setShowSimulatorConfig(data.config.show_simulator);
        }
        if (
          data.config?.celebration_mode === "takeover" ||
          data.config?.celebration_mode === "lower-third" ||
          data.config?.celebration_mode === "spotlight"
        ) {
          setCelebrationModeState(data.config.celebration_mode);
        }
        const cfgStyle = data.config?.entrance_style;
        if (typeof cfgStyle === "string" && cfgStyle.length > 0 && cfgStyle.length <= 80) {
          setEntranceStyleState(cfgStyle as EntranceStyleChoice);
        }
        setLastUpdated(data.timestamp);
        setError(null);
        setSyncState("synced");
        setPollCount((c) => c + 1);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to sync VICIdial wallboard.");
        setSyncState("error");
      } finally {
        setLoading(false);
        inFlightRef.current = false;
      }
    },
    [endpoint, connectionId, flashRankChanges, flashSaleHighlight, pushEvents, evaluateMilestones]
  );

  // Initial fetch & configurable polling interval (default 3000ms)
  useEffect(() => {
    if (!enabled) return;
    const initTimer = setTimeout(() => {
      void fetchSnapshot(false);
    }, 0);

    if (paused || pollIntervalMs <= 0) {
      return () => clearTimeout(initTimer);
    }

    const interval = setInterval(() => {
      // Skip background tab polling to stay polite to ViciDial & browser CPU
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void fetchSnapshot(false);
    }, pollIntervalMs);

    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [enabled, paused, pollIntervalMs, fetchSnapshot]);

  // FIFO celebration queue processor (holds each announcement for celebrationMs, default 5000ms)
  useEffect(() => {
    if (activeCelebration || celebrationQueue.length === 0) return;
    const promoteTimer = setTimeout(() => {
      // Shorten hold time when a backlog exists so the wallboard never stalls on a busy floor
      setCelebrationDurationMs(
        celebrationQueue.length > 1 ? Math.min(celebrationMs, 3000) : celebrationMs
      );
      // Resolve entrance style + sound pack + script for this sale (agent → team → global)
      const ev = celebrationQueue[0];
      const choice = resolveAnnouncement({
        agentId: ev.agent_id,
        teamKey: ev.team_key || "",
        globalSetting: entranceStyleRef.current,
        teams: teamsRef.current,
        agentOverrides: agentOverridesRef.current,
        packs: soundPacksRef.current,
        rotationIndex: styleRotationRef.current,
      });

      styleRotationRef.current += 1;
      setActiveCelebrationStyle(choice.style);
      setActiveCelebrationPack(choice.pack);
      setActiveCelebration(ev);
      setCelebrationQueue((q) => q.slice(1));
    }, 80);
    return () => clearTimeout(promoteTimer);
  }, [activeCelebration, celebrationQueue, celebrationMs]);

  useEffect(() => {
    if (!activeCelebration) return;
    const dismissTimer = setTimeout(() => {
      setActiveCelebration(null);
    }, celebrationDurationMs);
    return () => clearTimeout(dismissTimer);
  }, [activeCelebration, celebrationDurationMs]);

  // Broadcast audio sting when a new sale announcement goes live
  // (the spotlight takeover plays its own fanfare + musical bed + voice, so skip the sting there)
  useEffect(() => {
    if (!activeCelebration || !soundEnabledRef.current) return;
    if (celebrationModeRef.current === "spotlight") return;
    playSaleSting();
  }, [activeCelebration]);

  // Milestone / leader-change chime
  useEffect(() => {
    if (activeMilestone && soundEnabledRef.current) {
      playSaleSting();
    }
  }, [activeMilestone]);

  const dismissCelebration = useCallback(() => {
    setActiveCelebration(null);
  }, []);

  // Derive combined live + simulator overlay view
  const { agents: combinedAgents, stats: campaignStats, hasSim } = useMemo(
    () => applyOverlay(rawAgents, rawStats, overlay),
    [rawAgents, rawStats, overlay]
  );

  // Ranked leaderboard (sorted by closed sales desc, calls desc, talk time desc)
  const rankedAgents: RankedLiveAgent[] = useMemo(() => {
    const resolved = resolveDirectory(combinedAgents, directoryTeams, directoryAgents);
    const sorted = sortBySales(resolved);
    return sorted.map((agent, idx) => ({
      ...agent,
      rank: idx + 1,
      rankDelta: rankDeltas[agent.agent_id] ?? 0,
    }));
  }, [combinedAgents, rankDeltas, directoryTeams, directoryAgents]);

  const topCloser = rankedAgents[0] ?? null;

  // --- Built-in Simulator Actions (for Test Floor Events toolbar) ---
  const simulateSale = useCallback(
    (agentId: string, count = 1) => {
      const currentCombined = resolveDirectory(
        applyOverlay(rawAgentsRef.current, rawStatsRef.current, overlayRef.current).agents,
        teamsRef.current,
        agentOverridesRef.current
      );
      const target = currentCombined.find((a) => a.agent_id === agentId);
      if (!target) return;

      const prevRankMap = new Map(sortBySales(currentCombined).map((a, i) => [a.agent_id, i + 1]));
      const nextOverlay: SimOverlay = {
        ...overlayRef.current,
        salesDelta: {
          ...overlayRef.current.salesDelta,
          [agentId]: (overlayRef.current.salesDelta[agentId] ?? 0) + count,
        },
        callsDelta: {
          ...overlayRef.current.callsDelta,
          [agentId]: (overlayRef.current.callsDelta[agentId] ?? 0) + count,
        },
        statusOverride: {
          ...overlayRef.current.statusOverride,
          [agentId]: { status: "DISPO" },
        },
      };

      const nextApplied = applyOverlay(rawAgentsRef.current, rawStatsRef.current, nextOverlay);
      const nextCombined = resolveDirectory(
        nextApplied.agents,
        teamsRef.current,
        agentOverridesRef.current
      );
      const nextRankMap = new Map(sortBySales(nextCombined).map((a, i) => [a.agent_id, i + 1]));

      overlayRef.current = nextOverlay;
      setOverlay(nextOverlay);
      flashRankChanges(currentCombined, nextCombined);
      flashSaleHighlight(agentId);

      const updatedAgent =
        nextCombined.find((a) => a.agent_id === agentId) ?? { ...target, sales_today: target.sales_today + count };

      const event = buildDealEvent({
        id: `sim-${agentId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        agent: updatedAgent,
        delta: count,
        prevRank: prevRankMap.get(agentId) ?? null,
        newRank: nextRankMap.get(agentId) ?? 1,
        combinedAgents: nextCombined,
        stats: nextApplied.stats,
        timestamp: new Date().toISOString(),
        simulated: true,
      });
      setCelebrationQueue((q) => [...q, event].slice(-4));
      pushEvents([
        {
          id: `ev-${event.id}`,
          kind: "sale",
          title: `${updatedAgent.full_name} closed ${count > 1 ? `${count} sales` : "a sale"}`,
          detail: `${updatedAgent.campaign_id} · Team ${event.team} · now #${event.new_rank}`,
          timestamp: event.timestamp,
        },
      ]);

      const nextLeader = sortBySales(nextCombined)[0];
      evaluateMilestones({
        connId: prevPollConnIdRef.current,
        sales: nextApplied.stats.total_sales,
        target: nextApplied.stats.daily_target,
        leaderId: nextLeader?.agent_id ?? null,
        leaderName: nextLeader?.full_name ?? null,
      });
    },
    [flashRankChanges, flashSaleHighlight, pushEvents, evaluateMilestones]
  );

  /** Fire a full broadcast announcement without changing any agent stats (for UI previews). */
  const previewCelebration = useCallback((agentId?: string) => {
    const applied = applyOverlay(rawAgentsRef.current, rawStatsRef.current, overlayRef.current);
    const resolved = resolveDirectory(
      applied.agents,
      teamsRef.current,
      agentOverridesRef.current
    );
    const sorted = sortBySales(resolved);
    if (sorted.length === 0) return;
    const agent = agentId
      ? applied.agents.find((a) => a.agent_id === agentId) ?? sorted[0]
      : sorted[0];
    const newRank = sorted.findIndex((a) => a.agent_id === agent.agent_id) + 1;

    const event = buildDealEvent({
      id: `preview-${agent.agent_id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      agent,
      delta: 1,
      prevRank: null,
      newRank: newRank || 1,
      combinedAgents: applied.agents,
      stats: applied.stats,
      timestamp: new Date().toISOString(),
      simulated: true,
    });
    setCelebrationQueue((q) => [...q, event].slice(-4));
  }, []);

  const simulateOvertakeLeader = useCallback(() => {
    const sorted = sortBySales(
      applyOverlay(rawAgentsRef.current, rawStatsRef.current, overlayRef.current).agents
    );
    if (sorted.length < 2) return;
    const leader = sorted[0];
    const challenger = sorted[1];
    const needed = Math.max(1, leader.sales_today - challenger.sales_today + 1);
    simulateSale(challenger.agent_id, needed);
  }, [simulateSale]);

  const randomizeStatuses = useCallback(() => {
    const list = rawAgentsRef.current;
    if (list.length === 0) return;
    const overrides: Record<string, { status: AgentLiveStatus; pause_code?: string }> = {};
    for (const a of list) {
      const nextStatus = SIM_STATUS_POOL[Math.floor(Math.random() * SIM_STATUS_POOL.length)];
      overrides[a.agent_id] = {
        status: nextStatus,
        pause_code:
          nextStatus === "PAUSED"
            ? SIM_PAUSE_CODES[Math.floor(Math.random() * SIM_PAUSE_CODES.length)]
            : undefined,
      };
    }
    setOverlay((prev) => ({
      ...prev,
      statusOverride: overrides,
      extraWaiting: Math.floor(Math.random() * 6) - 1,
    }));
  }, []);

  const simulateDialBurst = useCallback((count = 14) => {
    const list = rawAgentsRef.current;
    setOverlay((prev) => {
      const callsDelta = { ...prev.callsDelta };
      if (list.length > 0) {
        for (let i = 0; i < Math.min(4, list.length); i++) {
          const pick = list[Math.floor(Math.random() * list.length)];
          callsDelta[pick.agent_id] = (callsDelta[pick.agent_id] ?? 0) + Math.ceil(count / 4);
        }
      }
      return {
        ...prev,
        callsDelta,
        extraDialed: prev.extraDialed + Math.floor(count / 2),
        extraWaiting: Math.max(-2, Math.min(12, prev.extraWaiting + (Math.random() > 0.45 ? 1 : -1))),
      };
    });
  }, []);

  const toggleDropSpike = useCallback(() => {
    setOverlay((prev) => ({ ...prev, spikeDropRate: !prev.spikeDropRate }));
  }, []);

  const resetSimulation = useCallback(() => {
    overlayRef.current = EMPTY_OVERLAY;
    setOverlay(EMPTY_OVERLAY);
    setRankDeltas({});
    setLastSaleAgentId(null);
    setCelebrationQueue([]);
    setActiveCelebration(null);
  }, []);

  const resolvedConnectionId = connectionId ?? connection?.id ?? null;

  // Persist Daily Sales Target to PostgreSQL via PATCH /api/vicidial/live-wallboard
  const updateDailyTarget = useCallback(
    async (dailyTarget: number) => {
      const clamped = Math.max(1, Math.min(100000, Math.round(dailyTarget)));
      setRawStats((prev) => ({ ...prev, daily_target: clamped }));
      try {
        await fetch(endpoint, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            connectionId: resolvedConnectionId,
            daily_target: clamped,
          }),
        });
      } catch {
        // Optimistic value remains; next poll reconciles
      }
    },
    [endpoint, resolvedConnectionId]
  );

  const updateSimulatorVisibility = useCallback(
    async (visible: boolean) => {
      setShowSimulatorConfig(visible);
      try {
        await fetch(endpoint, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            connectionId: resolvedConnectionId,
            show_simulator: visible,
          }),
        });
      } catch {
        // ignored
      }
    },
    [endpoint, resolvedConnectionId]
  );

  // Persist celebration presentation mode (spotlight / takeover / lower-third)
  const setCelebrationMode = useCallback(
    (mode: CelebrationMode) => {
      setCelebrationModeState(mode);
      void fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: resolvedConnectionId,
          celebration_mode: mode,
        }),
      }).catch(() => {});
    },
    [endpoint, resolvedConnectionId]
  );

  // Persist entrance style ("auto" rotates every sale; a built-in style; or `pack:<soundId>`)
  const setEntranceStyle = useCallback(
    (style: EntranceStyleChoice) => {
      setEntranceStyleState(style);
      void fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          connectionId: resolvedConnectionId,
          entrance_style: style,
        }),
      }).catch(() => {});
    },
    [endpoint, resolvedConnectionId]
  );

  return {
    agents: rankedAgents,
    campaignStats,
    topCloser,
    connection,
    source,
    loading,
    error,
    syncState,
    lastUpdated,
    pollCount,
    pollIntervalMs,
    setPollIntervalMs,
    paused,
    setPaused,
    hasSimulation: hasSim,
    spikeDropRate: overlay.spikeDropRate,
    lastSaleAgentId,
    activeCelebration,
    activeMilestone,
    dismissMilestone,
    liveEvents,
    celebrationQueueCount: celebrationQueue.length,
    celebrationMs,
    celebrationDurationMs,
    celebrationMode,
    setCelebrationMode,
    entranceStyle,
    setEntranceStyle,
    activeCelebrationStyle,
    activeCelebrationPack,
    soundPacks,
    refreshSoundPacks,
    teams: directoryTeams,
    agentOverrides: directoryAgents,
    refreshDirectory,
    soundEnabled,
    setSoundEnabled,
    dismissCelebration,
    showSimulatorConfig,
    refreshNow: () => fetchSnapshot(true),
    simulateSale,
    simulateOvertakeLeader,
    previewCelebration,
    randomizeStatuses,
    simulateDialBurst,
    toggleDropSpike,
    resetSimulation,
    updateDailyTarget,
    updateSimulatorVisibility,
  };
}

export type VicidialStatsState = ReturnType<typeof useVicidialStats>;

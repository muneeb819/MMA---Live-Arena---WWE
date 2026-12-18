import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  connectionCapabilities,
  syncSnapshots,
  vicidialConnections,
  type VicidialConnectionRow,
} from "@/db/schema";
import { getTodayIso, isValidUuid } from "@/lib/utils";
import { callConnectionApi, getSnapshot } from "@/lib/vicidial/client";
import {
  parseAgentStatsExport,
  parseCallStatusStats,
  parseCampaignsList,
  parseInGroupStatus,
  parseLoggedInAgents,
} from "@/lib/vicidial/parser";
import type {
  AgentStatRow,
  CallStatusStatRow,
  CampaignInfo,
  InGroupStatus,
  LoggedInAgent,
} from "@/lib/vicidial/types";
import type {
  AgentLiveStatus,
  CampaignBreakdownItem,
  VicidialCampaignStats,
  VicidialLiveAgent,
  WallboardConfig,
} from "@/components/wallboard/types";

export const dynamic = "force-dynamic";

// TTLs in ms so 3-second wallboard polling stays fast without overloading live ViciDial servers
const REALTIME_TTL_MS = 2800;
const STATS_TTL_MS = 15000;
const CONFIG_KEY = "wallboard_config";

function normalizeStatus(raw: string): AgentLiveStatus {
  const upper = (raw || "READY").trim().toUpperCase();
  if (upper === "INCALL" || upper === "IN_CALL") return "INCALL";
  if (upper === "CLOSER") return "CLOSER";
  if (upper === "DISPO") return "DISPO";
  if (upper === "PAUSED" || upper === "PAUSE" || upper === "MQUEUE") return "PAUSED";
  return "READY";
}

function cleanExtension(raw: string, fallbackUser: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return fallbackUser;
  return trimmed.replace(/^(SIP|IAX2?|PJSIP|LOCAL)\//i, "");
}

function isFresh(fetchedAtIso: string | undefined, ttlMs: number): boolean {
  if (!fetchedAtIso) return false;
  const ts = new Date(fetchedAtIso).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts < ttlMs;
}

async function upsertSnap(
  connectionId: string,
  dataKey: string,
  queryParams: string,
  payload: unknown,
  recordCount: number
) {
  const now = new Date();
  await db
    .insert(syncSnapshots)
    .values({
      connectionId,
      dataKey,
      queryParams,
      payloadJson: payload as Record<string, unknown>,
      recordCount,
      fetchedAt: now,
    })
    .onConflictDoUpdate({
      target: [syncSnapshots.connectionId, syncSnapshots.dataKey, syncSnapshots.queryParams],
      set: {
        payloadJson: payload as Record<string, unknown>,
        recordCount,
        fetchedAt: now,
      },
    });
}

async function resolveConnection(connectionIdParam: string | null): Promise<VicidialConnectionRow | null> {
  if (connectionIdParam && isValidUuid(connectionIdParam)) {
    const [found] = await db
      .select()
      .from(vicidialConnections)
      .where(eq(vicidialConnections.id, connectionIdParam));
    if (found) return found;
  }
  const [active] = await db
    .select()
    .from(vicidialConnections)
    .orderBy(desc(vicidialConnections.isActive), desc(vicidialConnections.createdAt))
    .limit(1);
  return active ?? null;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const connectionIdParam = url.searchParams.get("connectionId");
    const forceRefresh =
      url.searchParams.get("refresh") === "1" || url.searchParams.get("refresh") === "true";

    const conn = await resolveConnection(connectionIdParam);
    if (!conn) {
      return NextResponse.json({
        ok: true,
        timestamp: new Date().toISOString(),
        source: "live",
        connection: null,
        vicidial_live_agents: [],
        vicidial_campaign_stats: {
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
        } satisfies VicidialCampaignStats,
        config: {
          daily_target: null,
          show_simulator: true,
          celebration_mode: "spotlight",
          entrance_style: "auto",
        } satisfies WallboardConfig,
      });
    }

    const today = getTodayIso();
    const rangeKey = `${today}..${today}`;

    const [
      capRows,
      agentsSnap,
      inGroupsSnap,
      agentStatsSnap,
      callStatsSnap,
      campaignsSnap,
      configSnap,
    ] = await Promise.all([
      db
        .select()
        .from(connectionCapabilities)
        .where(eq(connectionCapabilities.connectionId, conn.id)),
      getSnapshot<LoggedInAgent[]>(conn.id, "logged_in_agents", ""),
      getSnapshot<InGroupStatus[]>(conn.id, "in_group_status", ""),
      getSnapshot<AgentStatRow[]>(conn.id, "agent_stats_export", rangeKey),
      getSnapshot<CallStatusStatRow[]>(conn.id, "call_status_stats", rangeKey),
      getSnapshot<CampaignInfo[]>(conn.id, "campaigns_list", ""),
      getSnapshot<WallboardConfig>(conn.id, CONFIG_KEY, ""),
    ]);

    const capMap = new Map(capRows.map((c) => [c.functionName, c.status]));
    const canCall = (fn: string) => {
      if (capRows.length === 0) return true;
      const st = capMap.get(fn);
      return st === "allowed" || st === "param_required";
    };

    let liveRaw: LoggedInAgent[] = agentsSnap?.data ?? [];
    let inGroups: InGroupStatus[] = inGroupsSnap?.data ?? [];
    let agentStats: AgentStatRow[] = agentStatsSnap?.data ?? [];
    let callStats: CallStatusStatRow[] = callStatsSnap?.data ?? [];
    let campaigns: CampaignInfo[] = campaignsSnap?.data ?? [];

    const tasks: Array<Promise<void>> = [];

    if (canCall("logged_in_agents") && (forceRefresh || !isFresh(agentsSnap?.fetchedAt, REALTIME_TTL_MS))) {
      tasks.push(
        callConnectionApi(
          conn,
          "logged_in_agents",
          { stage: "pipe", header: "YES" },
          { source: "dashboard", log: false, timeoutMs: 7000 }
        ).then(async (res) => {
          if (res.classified.kind === "ok" || res.classified.kind === "empty") {
            liveRaw = parseLoggedInAgents(res.body);
            await upsertSnap(conn.id, "logged_in_agents", "", liveRaw, liveRaw.length);
          }
        })
      );
    }

    if (canCall("in_group_status") && (forceRefresh || !isFresh(inGroupsSnap?.fetchedAt, REALTIME_TTL_MS))) {
      tasks.push(
        callConnectionApi(
          conn,
          "in_group_status",
          { stage: "pipe", header: "YES" },
          { source: "dashboard", log: false, timeoutMs: 7000 }
        ).then(async (res) => {
          if (res.classified.kind === "ok" || res.classified.kind === "empty") {
            inGroups = parseInGroupStatus(res.body);
            await upsertSnap(conn.id, "in_group_status", "", inGroups, inGroups.length);
          }
        })
      );
    }

    if (canCall("agent_stats_export") && (forceRefresh || !isFresh(agentStatsSnap?.fetchedAt, STATS_TTL_MS))) {
      tasks.push(
        callConnectionApi(
          conn,
          "agent_stats_export",
          {
            datetime_start: `${today} 00:00:00`,
            datetime_end: `${today} 23:59:59`,
            time_format: "S",
            stage: "pipe",
            header: "YES",
          },
          { source: "dashboard", log: false, timeoutMs: 9000 }
        ).then(async (res) => {
          if (res.classified.kind === "ok" || res.classified.kind === "empty") {
            agentStats = parseAgentStatsExport(res.body);
            await upsertSnap(conn.id, "agent_stats_export", rangeKey, agentStats, agentStats.length);
          }
        })
      );
    }

    if (canCall("call_status_stats") && (forceRefresh || !isFresh(callStatsSnap?.fetchedAt, STATS_TTL_MS))) {
      tasks.push(
        callConnectionApi(
          conn,
          "call_status_stats",
          { campaigns: "---ALL---", query_date: today },
          { source: "dashboard", log: false, timeoutMs: 9000 }
        ).then(async (res) => {
          if (res.classified.kind === "ok" || res.classified.kind === "empty") {
            callStats = parseCallStatusStats(res.body);
            await upsertSnap(conn.id, "call_status_stats", rangeKey, callStats, callStats.length);
          }
        })
      );
    }

    if (canCall("campaigns_list") && (forceRefresh || campaigns.length === 0)) {
      tasks.push(
        callConnectionApi(
          conn,
          "campaigns_list",
          { stage: "pipe", header: "YES" },
          { source: "dashboard", log: false, timeoutMs: 8000 }
        ).then(async (res) => {
          if (res.classified.kind === "ok" || res.classified.kind === "empty") {
            campaigns = parseCampaignsList(res.body);
            await upsertSnap(conn.id, "campaigns_list", "", campaigns, campaigns.length);
          }
        })
      );
    }

    if (tasks.length > 0) {
      await Promise.allSettled(tasks);
    }

    // Index historical daily agent stats by user ID for joining sales_today & talk_time_sec
    const statsByUser = new Map<string, AgentStatRow>(
      agentStats.map((row) => [row.user.trim().toLowerCase(), row])
    );

    const liveAgents: VicidialLiveAgent[] = liveRaw.map((a) => {
      const stat = statsByUser.get(a.user.trim().toLowerCase());
      const callsToday = Math.max(a.callsToday, stat?.calls ?? 0);
      // Prefer explicit SALE count when present, otherwise aggregate conversions (SALE/APPT/XFER)
      const explicitSales = stat?.statuses?.SALE;
      const salesToday =
        typeof explicitSales === "number" ? explicitSales : (stat?.sales ?? 0);
      const talkTimeSec = stat?.talkSec ?? 0;
      const status = normalizeStatus(a.status);
      return {
        agent_id: a.user,
        full_name: a.fullName || stat?.fullName || a.user,
        extension: cleanExtension(a.phoneLogin, a.user),
        status,
        campaign_id: a.campaignId || "—",
        calls_today: callsToday,
        sales_today: salesToday,
        talk_time_sec: talkTimeSec,
        pause_code: a.subStatus || undefined,
        status_sec: a.statusSec ?? 0,
        user_group: a.userGroup || stat?.userGroup || "AGENTS",
        caller_id: a.callerId || undefined,
        conversion_rate: callsToday > 0 ? Number(((salesToday / callsToday) * 100).toFixed(1)) : 0,
      };
    });

    // Aggregate status counts
    let incallCount = 0;
    let readyCount = 0;
    let dispoCount = 0;
    let pausedCount = 0;
    let totalSalesFromAgents = 0;
    let totalTalkSec = 0;
    let totalAgentCalls = 0;

    const activeAgentsByCamp = new Map<string, number>();
    const salesByCamp = new Map<string, number>();

    for (const a of liveAgents) {
      if (a.status === "INCALL" || a.status === "CLOSER") incallCount++;
      else if (a.status === "READY") readyCount++;
      else if (a.status === "DISPO") dispoCount++;
      else if (a.status === "PAUSED") pausedCount++;

      totalSalesFromAgents += a.sales_today;
      totalTalkSec += a.talk_time_sec;
      totalAgentCalls += a.calls_today;

      activeAgentsByCamp.set(a.campaign_id, (activeAgentsByCamp.get(a.campaign_id) ?? 0) + 1);
      salesByCamp.set(a.campaign_id, (salesByCamp.get(a.campaign_id) ?? 0) + a.sales_today);
    }

    // Aggregate campaign-level call stats & drop percentage
    const totalDialedFromStats = callStats.reduce((s, r) => s + r.totalCalls, 0);
    const totalDropsFromStats = callStats.reduce((s, r) => s + r.drops, 0);
    const totalDialedCalls =
      totalDialedFromStats > 0 ? totalDialedFromStats : totalAgentCalls;

    const dropPercentage =
      totalDialedCalls > 0
        ? Number(((totalDropsFromStats / totalDialedCalls) * 100).toFixed(1))
        : 0;

    const callsWaiting = inGroups.reduce((s, g) => s + g.callsWaiting, 0);

    const savedConfig: WallboardConfig = configSnap?.data ?? {
      daily_target: null,
      show_simulator: true,
    };

    // Smart adaptive default daily target so first-time progress bar shows ~75-82%
    const totalSales = totalSalesFromAgents;
    const defaultTarget =
      totalSales > 0 ? Math.max(50, Math.ceil((totalSales * 1.24) / 10) * 10) : 100;
    const dailyTarget =
      savedConfig.daily_target && savedConfig.daily_target > 0
        ? savedConfig.daily_target
        : defaultTarget;

    const conversionRate =
      totalAgentCalls > 0 ? Number(((totalSales / totalAgentCalls) * 100).toFixed(1)) : 0;
    const avgTalkSec = totalAgentCalls > 0 ? Math.round(totalTalkSec / totalAgentCalls) : 0;

    // Campaign breakdown list
    const campNameMap = new Map(campaigns.map((c) => [c.campaignId, c.campaignName]));
    const inGroupWaitById = new Map(inGroups.map((g) => [g.groupId, g.callsWaiting]));
    const breakdown: CampaignBreakdownItem[] = callStats.map((st) => ({
      campaign_id: st.entityId,
      campaign_name: campNameMap.get(st.entityId) ?? st.entityId,
      calls_today: st.totalCalls,
      sales_today: salesByCamp.get(st.entityId) ?? st.statuses?.SALE ?? st.sales,
      drop_percentage: Number(st.dropRate.toFixed(1)),
      calls_waiting: inGroupWaitById.get(st.entityId) ?? 0,
      agents_active: activeAgentsByCamp.get(st.entityId) ?? 0,
    }));

    const campaignStats: VicidialCampaignStats = {
      logged_in_agents: liveAgents.length,
      incall_count: incallCount,
      ready_count: readyCount,
      dispo_count: dispoCount,
      paused_count: pausedCount,
      total_dialed_calls: totalDialedCalls,
      calls_waiting: callsWaiting,
      drop_percentage: dropPercentage,
      total_sales: totalSales,
      daily_target: dailyTarget,
      conversion_rate: conversionRate,
      avg_talk_sec: avgTalkSec,
      campaigns: breakdown,
    };

    return NextResponse.json({
      ok: true,
      timestamp: new Date().toISOString(),
      source: conn.mode === "sandbox" ? "sandbox" : "live",
      connection: {
        id: conn.id,
        name: conn.name,
        base_url: conn.baseUrl,
        status: conn.status,
        mode: conn.mode === "sandbox" ? "sandbox" : "live",
        vici_version: conn.viciVersion,
      },
      vicidial_live_agents: liveAgents,
      vicidial_campaign_stats: campaignStats,
      config: {
        daily_target: dailyTarget,
        show_simulator: savedConfig.show_simulator ?? true,
        celebration_mode: savedConfig.celebration_mode ?? "spotlight",
        entrance_style: savedConfig.entrance_style ?? "auto",
      },
    });
  } catch (err) {
    console.error("[GET /api/vicidial/live-wallboard]", err);
    return NextResponse.json(
      { ok: false, error: "Failed to fetch live wallboard telemetry." },
      { status: 500 }
    );
  }
}

const patchConfigSchema = z.object({
  connectionId: z.string().uuid().optional().nullable(),
  daily_target: z.number().int().min(1).max(100000).optional(),
  show_simulator: z.boolean().optional(),
  celebration_mode: z.enum(["spotlight", "takeover", "lower-third"]).optional(),
  entrance_style: z
    .string()
    .trim()
    .max(80)
    .refine(
      (v) =>
        v === "auto" ||
        ["wwe", "stadium", "neon", "royal", "wave"].includes(v) ||
        /^pack:[a-zA-Z0-9_-]{2,60}$/.test(v),
      "Invalid entrance style"
    )
    .optional(),
});

export async function PATCH(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = patchConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid wallboard config." },
        { status: 400 }
      );
    }

    const conn = await resolveConnection(parsed.data.connectionId ?? null);
    if (!conn) {
      return NextResponse.json({ ok: false, error: "No active ViciDial connection." }, { status: 404 });
    }

    const existing = await db
      .select()
      .from(syncSnapshots)
      .where(
        and(
          eq(syncSnapshots.connectionId, conn.id),
          eq(syncSnapshots.dataKey, CONFIG_KEY),
          eq(syncSnapshots.queryParams, "")
        )
      )
      .then((rows) => rows[0]);

    const prev: WallboardConfig = (existing?.payloadJson as WallboardConfig | undefined) ?? {
      daily_target: null,
      show_simulator: true,
      celebration_mode: "spotlight",
    };

    const next: WallboardConfig = {
      daily_target:
        parsed.data.daily_target !== undefined ? parsed.data.daily_target : prev.daily_target,
      show_simulator:
        parsed.data.show_simulator !== undefined ? parsed.data.show_simulator : prev.show_simulator,
      celebration_mode:
        parsed.data.celebration_mode !== undefined
          ? parsed.data.celebration_mode
          : (prev.celebration_mode ?? "spotlight"),
      entrance_style: (parsed.data.entrance_style !== undefined
        ? parsed.data.entrance_style
        : (prev.entrance_style ?? "auto")) as WallboardConfig["entrance_style"],
    };

    await upsertSnap(conn.id, CONFIG_KEY, "", next, 1);

    return NextResponse.json({ ok: true, config: next });
  } catch (err) {
    console.error("[PATCH /api/vicidial/live-wallboard]", err);
    return NextResponse.json(
      { ok: false, error: "Failed to update wallboard settings." },
      { status: 500 }
    );
  }
}

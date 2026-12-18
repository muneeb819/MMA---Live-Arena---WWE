import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  apiAccessLogs,
  connectionCapabilities,
  syncSnapshots,
  vicidialConnections,
  type ConnectionCapabilityRow,
  type VicidialConnectionRow,
} from "@/db/schema";
import { decryptSecret, sanitizeSecretFromText } from "@/lib/crypto";
import { getTodayIso } from "@/lib/utils";
import { buildCatalog, CATALOG_BY_NAME } from "./catalog";
import {
  classifyStatusCode,
  classifyViciResponse,
  getStatusLabel,
  parseAgentStatsExport,
  parseCallDispoReport,
  parseCallStatusStats,
  parseCampaignsList,
  parseInGroupStatus,
  parseLoggedInAgents,
  parsePipeDelimited,
  parseVersionResponse,
} from "./parser";
import { simulateVicidialResponse } from "./sandbox";
import type {
  AgentStatRow,
  CallStatusStatRow,
  CampaignInfo,
  CapabilityItem,
  CapabilityStatus,
  ConnectionSummary,
  DispositionRow,
  GenericTablePayload,
  HourlyBucket,
  InGroupStatus,
  LoggedInAgent,
  OverviewPayload,
} from "./types";

export interface RawCallResult {
  httpStatus: number;
  body: string;
  latencyMs: number;
  classified: ReturnType<typeof classifyViciResponse>;
  networkError?: string;
}

export async function invokeRawVicidial(opts: {
  baseUrl: string;
  apiPath: string;
  username: string;
  password: string;
  sourceTag: string;
  mode: string;
  functionName: string;
  params?: Record<string, string>;
  timeoutMs?: number;
}): Promise<RawCallResult> {
  const {
    baseUrl,
    apiPath,
    username,
    password,
    sourceTag,
    mode,
    functionName,
    params = {},
    timeoutMs = 12000,
  } = opts;

  if (mode === "sandbox") {
    const sim = simulateVicidialResponse(functionName, params, username);
    return {
      httpStatus: sim.httpStatus,
      body: sim.body,
      latencyMs: sim.latencyMs,
      classified: classifyViciResponse(sim.body, sim.httpStatus),
    };
  }

  const endpoint = `${baseUrl.replace(/\/+$/, "")}${apiPath.startsWith("/") ? apiPath : `/${apiPath}`}`;
  const form = new URLSearchParams();
  form.set("source", sourceTag || "ViciPulse");
  form.set("user", username);
  form.set("pass", password);
  form.set("function", functionName);

  for (const [key, val] of Object.entries(params)) {
    if (!key || val === undefined || val === null || val === "" || key.startsWith("_")) continue;
    // Never let callers override auth credentials via extra params
    if (["user", "pass", "function", "source"].includes(key.toLowerCase())) continue;
    form.set(key, String(val));
  }

  const started = Date.now();
  try {
    // Use POST application/x-www-form-urlencoded so credentials never appear in upstream access logs
    let response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "text/plain, */*",
        "User-Agent": "ViciPulse/1.0",
      },
      body: form.toString(),
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });

    // Some hardened proxies only forward GET to non_agent_api.php
    if (response.status === 405) {
      response = await fetch(`${endpoint}?${form.toString()}`, {
        method: "GET",
        headers: {
          Accept: "text/plain, */*",
          "User-Agent": "ViciPulse/1.0",
        },
        cache: "no-store",
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs),
      });
    }

    const rawBody = await response.text();
    const safeBody = sanitizeSecretFromText(rawBody, password);
    const latencyMs = Date.now() - started;

    return {
      httpStatus: response.status,
      body: safeBody,
      latencyMs,
      classified: classifyViciResponse(safeBody, response.status),
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const rawMsg = err instanceof Error ? err.message : "Network request failed";
    const safeMsg = sanitizeSecretFromText(rawMsg, password);
    const friendly =
      rawMsg.toLowerCase().includes("timeout") || rawMsg.toLowerCase().includes("abort")
        ? `Connection timed out after ${Math.round(timeoutMs / 1000)}s reaching ${baseUrl}.`
        : `Unable to reach ${baseUrl}: ${safeMsg}`;
    return {
      httpStatus: 0,
      body: `ERROR: NETWORK ${friendly}`,
      latencyMs,
      classified: {
        kind: "error",
        capabilityStatus: "error",
        message: friendly,
      },
      networkError: friendly,
    };
  }
}

export async function callConnectionApi(
  connection: VicidialConnectionRow,
  functionName: string,
  params: Record<string, string> = {},
  options?: {
    source?: "dashboard" | "sync" | "probe" | "proxy_api" | "external_v1";
    log?: boolean;
    timeoutMs?: number;
  }
): Promise<RawCallResult> {
  const password =
    connection.mode === "sandbox" ? "" : decryptSecret(connection.passwordEncrypted);

  const result = await invokeRawVicidial({
    baseUrl: connection.baseUrl,
    apiPath: connection.apiPath,
    username: connection.username,
    password,
    sourceTag: connection.sourceTag,
    mode: connection.mode,
    functionName,
    params,
    timeoutMs: options?.timeoutMs ?? 12000,
  });

  if (options?.log !== false) {
    const outcome =
      result.classified.kind === "ok" ||
      result.classified.kind === "empty" ||
      result.classified.kind === "param_required"
        ? "ok"
        : result.classified.kind === "denied" || result.classified.kind === "auth_error"
          ? "denied"
          : "error";
    try {
      await db.insert(apiAccessLogs).values({
        connectionId: connection.id,
        functionName,
        source: options?.source ?? "dashboard",
        httpStatus: result.httpStatus,
        outcome,
        latencyMs: result.latencyMs,
        message: result.classified.message.slice(0, 320),
      });
    } catch {
      // Never block an API call on audit log insert failure
    }
  }

  return result;
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIdx = 0;

  async function runWorker() {
    while (nextIdx < items.length) {
      const idx = nextIdx++;
      results[idx] = await worker(items[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

export async function upsertCapability(
  connectionId: string,
  spec: { functionName: string; category: string; label: string; description: string },
  result: RawCallResult
) {
  const now = new Date();
  const rawPreview = result.body.slice(0, 480);
  await db
    .insert(connectionCapabilities)
    .values({
      connectionId,
      functionName: spec.functionName,
      category: spec.category,
      label: spec.label,
      description: spec.description,
      status: result.classified.capabilityStatus,
      rawResponse: rawPreview,
      httpStatus: result.httpStatus,
      latencyMs: result.latencyMs,
      checkedAt: now,
    })
    .onConflictDoUpdate({
      target: [connectionCapabilities.connectionId, connectionCapabilities.functionName],
      set: {
        category: spec.category,
        label: spec.label,
        description: spec.description,
        status: result.classified.capabilityStatus,
        rawResponse: rawPreview,
        httpStatus: result.httpStatus,
        latencyMs: result.latencyMs,
        checkedAt: now,
      },
    });
}

export async function probeConnection(connectionId: string): Promise<{
  connection: VicidialConnectionRow;
  capabilities: ConnectionCapabilityRow[];
  summary: { allowed: number; denied: number; paramRequired: number; error: number; total: number };
}> {
  const [conn] = await db
    .select()
    .from(vicidialConnections)
    .where(eq(vicidialConnections.id, connectionId));
  if (!conn) {
    throw new Error("Connection not found");
  }

  const catalog = buildCatalog(getTodayIso());
  const versionSpec = catalog.find((s) => s.functionName === "version")!;
  const versionRes = await callConnectionApi(conn, "version", {}, { source: "probe", timeoutMs: 10000 });
  const now = new Date();

  if (versionRes.networkError || versionRes.httpStatus === 0 || versionRes.httpStatus === 404 || versionRes.httpStatus >= 500) {
    await upsertCapability(conn.id, versionSpec, versionRes);
    const [updated] = await db
      .update(vicidialConnections)
      .set({
        status: "unreachable",
        statusMessage: versionRes.classified.message,
        lastProbedAt: now,
        updatedAt: now,
      })
      .where(eq(vicidialConnections.id, conn.id))
      .returning();
    const caps = await db
      .select()
      .from(connectionCapabilities)
      .where(eq(connectionCapabilities.connectionId, conn.id));
    return { connection: updated, capabilities: caps, summary: summarizeCapabilities(caps) };
  }

  if (versionRes.classified.kind === "auth_error") {
    await upsertCapability(conn.id, versionSpec, versionRes);
    const [updated] = await db
      .update(vicidialConnections)
      .set({
        status: "auth_error",
        statusMessage: versionRes.classified.message,
        lastProbedAt: now,
        updatedAt: now,
      })
      .where(eq(vicidialConnections.id, conn.id))
      .returning();
    const caps = await db
      .select()
      .from(connectionCapabilities)
      .where(eq(connectionCapabilities.connectionId, conn.id));
    return { connection: updated, capabilities: caps, summary: summarizeCapabilities(caps) };
  }

  const parsedVer = parseVersionResponse(versionRes.body);
  await upsertCapability(conn.id, versionSpec, versionRes);

  // Probe campaigns_list first so we can pass a real campaign_id to hopper_list
  let firstCampaignId = "";
  const campSpec = catalog.find((s) => s.functionName === "campaigns_list");
  if (campSpec) {
    const campRes = await callConnectionApi(conn, "campaigns_list", campSpec.probeParams, {
      source: "probe",
      timeoutMs: 10000,
    });
    await upsertCapability(conn.id, campSpec, campRes);
    if (campRes.classified.kind === "ok") {
      const camps = parseCampaignsList(campRes.body);
      firstCampaignId = camps.find((c) => c.active)?.campaignId ?? camps[0]?.campaignId ?? "";
    }
  }

  const remaining = catalog.filter(
    (s) => s.functionName !== "version" && s.functionName !== "campaigns_list"
  );

  let authErrorCount = 0;
  await runWithConcurrency(remaining, 5, async (spec) => {
    const probeParams: Record<string, string> = {};
    for (const [k, v] of Object.entries(spec.probeParams)) {
      if (v === "___FIRST_CAMPAIGN___") {
        probeParams[k] = firstCampaignId || "___PROBE___";
      } else {
        probeParams[k] = v;
      }
    }
    const res = await callConnectionApi(conn, spec.functionName, probeParams, {
      source: "probe",
      log: false, // Keep probe noise low; we write a single summary log below
      timeoutMs: 10000,
    });
    if (res.classified.kind === "auth_error") {
      authErrorCount++;
    }
    await upsertCapability(conn.id, spec, res);
  });

  const caps = await db
    .select()
    .from(connectionCapabilities)
    .where(eq(connectionCapabilities.connectionId, conn.id));
  const summary = summarizeCapabilities(caps);

  const isGlobalAuthFailure =
    authErrorCount >= remaining.length - 1 && summary.allowed <= 1;

  const [updated] = await db
    .update(vicidialConnections)
    .set({
      status: isGlobalAuthFailure ? "auth_error" : "connected",
      statusMessage: isGlobalAuthFailure
        ? "Credentials rejected by ViciDial. Verify user/pass and confirm api_only_user / API access is enabled."
        : `Connected · ${summary.allowed} allowed, ${summary.paramRequired} lookup-ready, ${summary.denied} restricted.`,
      viciVersion: parsedVer.version ?? conn.viciVersion,
      viciBuild: parsedVer.build ?? conn.viciBuild,
      serverTimezone: parsedVer.tzNow ?? parsedVer.tz ?? conn.serverTimezone,
      lastProbedAt: now,
      updatedAt: now,
    })
    .where(eq(vicidialConnections.id, conn.id))
    .returning();

  await db.insert(apiAccessLogs).values({
    connectionId: conn.id,
    functionName: "discover_capabilities",
    source: "probe",
    httpStatus: 200,
    outcome: isGlobalAuthFailure ? "denied" : "ok",
    latencyMs: versionRes.latencyMs,
    message: `Probed ${summary.total} functions: ${summary.allowed} allowed, ${summary.paramRequired} param-required, ${summary.denied} denied.`,
  });

  return { connection: updated, capabilities: caps, summary };
}

export function summarizeCapabilities(caps: ConnectionCapabilityRow[]) {
  let allowed = 0;
  let denied = 0;
  let paramRequired = 0;
  let error = 0;
  for (const c of caps) {
    if (c.status === "allowed") allowed++;
    else if (c.status === "denied") denied++;
    else if (c.status === "param_required") paramRequired++;
    else error++;
  }
  return { allowed, denied, paramRequired, error, total: caps.length };
}

async function saveSnapshot(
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

export async function getSnapshot<T>(
  connectionId: string,
  dataKey: string,
  queryParams = ""
): Promise<{ data: T; fetchedAt: string; recordCount: number } | null> {
  const [row] = await db
    .select()
    .from(syncSnapshots)
    .where(
      and(
        eq(syncSnapshots.connectionId, connectionId),
        eq(syncSnapshots.dataKey, dataKey),
        eq(syncSnapshots.queryParams, queryParams)
      )
    );
  if (!row) return null;
  return {
    data: row.payloadJson as T,
    fetchedAt: row.fetchedAt.toISOString(),
    recordCount: row.recordCount,
  };
}

export async function syncConnection(
  connectionId: string,
  options?: { startDate?: string; endDate?: string; campaign?: string }
): Promise<{ syncedKeys: string[]; failedKeys: string[]; lastSyncedAt: string }> {
  const [conn] = await db
    .select()
    .from(vicidialConnections)
    .where(eq(vicidialConnections.id, connectionId));
  if (!conn) throw new Error("Connection not found");

  let caps = await db
    .select()
    .from(connectionCapabilities)
    .where(eq(connectionCapabilities.connectionId, conn.id));

  if (caps.length === 0) {
    const probed = await probeConnection(conn.id);
    caps = probed.capabilities;
    if (probed.connection.status !== "connected") {
      return { syncedKeys: [], failedKeys: ["version"], lastSyncedAt: new Date().toISOString() };
    }
  }

  const capStatusMap = new Map<string, CapabilityStatus>(
    caps.map((c) => [c.functionName, c.status as CapabilityStatus])
  );
  const canCall = (fn: string) => {
    const st = capStatusMap.get(fn);
    return st === "allowed" || st === "param_required";
  };

  const today = getTodayIso();
  const startDate = options?.startDate || today;
  const endDate = options?.endDate || startDate;
  const rangeKey = `${startDate}..${endDate}`;

  const syncedKeys: string[] = [];
  const failedKeys: string[] = [];

  // 1. Campaigns first (needed for hopper_list)
  let campaigns: CampaignInfo[] = [];
  if (canCall("campaigns_list")) {
    const res = await callConnectionApi(conn, "campaigns_list", { stage: "pipe", header: "YES" }, { source: "sync", log: false });
    if (res.classified.kind === "ok" || res.classified.kind === "empty") {
      campaigns = parseCampaignsList(res.body);
      await saveSnapshot(conn.id, "campaigns_list", "", campaigns, campaigns.length);
      syncedKeys.push("campaigns_list");
    } else {
      failedKeys.push("campaigns_list");
    }
  }

  // 2. Parallel sync of all other allowed datasets
  const tasks: Array<{ key: string; run: () => Promise<void> }> = [
    {
      key: "logged_in_agents",
      run: async () => {
        const res = await callConnectionApi(conn, "logged_in_agents", { stage: "pipe", header: "YES" }, { source: "sync", log: false });
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parseLoggedInAgents(res.body);
          await saveSnapshot(conn.id, "logged_in_agents", "", parsed, parsed.length);
          syncedKeys.push("logged_in_agents");
        } else failedKeys.push("logged_in_agents");
      },
    },
    {
      key: "in_group_status",
      run: async () => {
        const res = await callConnectionApi(conn, "in_group_status", { stage: "pipe", header: "YES" }, { source: "sync", log: false });
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parseInGroupStatus(res.body);
          await saveSnapshot(conn.id, "in_group_status", "", parsed, parsed.length);
          syncedKeys.push("in_group_status");
        } else failedKeys.push("in_group_status");
      },
    },
    {
      key: "calls_in_queue_count",
      run: async () => {
        const res = await callConnectionApi(conn, "calls_in_queue_count", { value: "DISPLAY" }, { source: "sync", log: false });
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parsePipeDelimited(res.body);
          await saveSnapshot(conn.id, "calls_in_queue_count", "", parsed, parsed.rows.length);
          syncedKeys.push("calls_in_queue_count");
        } else failedKeys.push("calls_in_queue_count");
      },
    },
    {
      key: "call_status_stats",
      run: async () => {
        const res = await callConnectionApi(
          conn,
          "call_status_stats",
          { campaigns: "---ALL---", query_date: startDate },
          { source: "sync", log: false }
        );
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parseCallStatusStats(res.body);
          await saveSnapshot(conn.id, "call_status_stats", rangeKey, parsed, parsed.length);
          syncedKeys.push("call_status_stats");
        } else failedKeys.push("call_status_stats");
      },
    },
    {
      key: "call_dispo_report",
      run: async () => {
        const res = await callConnectionApi(
          conn,
          "call_dispo_report",
          { campaigns: "---ALL---", query_date: startDate, end_date: endDate, stage: "pipe", header: "YES" },
          { source: "sync", log: false }
        );
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parseCallDispoReport(res.body);
          await saveSnapshot(conn.id, "call_dispo_report", rangeKey, parsed, parsed.length);
          syncedKeys.push("call_dispo_report");
        } else failedKeys.push("call_dispo_report");
      },
    },
    {
      key: "agent_stats_export",
      run: async () => {
        const res = await callConnectionApi(
          conn,
          "agent_stats_export",
          {
            datetime_start: `${startDate} 00:00:00`,
            datetime_end: `${endDate} 23:59:59`,
            time_format: "S",
            stage: "pipe",
            header: "YES",
          },
          { source: "sync", log: false }
        );
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parseAgentStatsExport(res.body);
          await saveSnapshot(conn.id, "agent_stats_export", rangeKey, parsed, parsed.length);
          syncedKeys.push("agent_stats_export");
        } else failedKeys.push("agent_stats_export");
      },
    },
    {
      key: "user_group_status",
      run: async () => {
        const res = await callConnectionApi(
          conn,
          "user_group_status",
          { user_groups: "---ALL---", stage: "pipe", header: "YES" },
          { source: "sync", log: false }
        );
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parsePipeDelimited(res.body);
          await saveSnapshot(conn.id, "user_group_status", "", parsed, parsed.rows.length);
          syncedKeys.push("user_group_status");
        } else failedKeys.push("user_group_status");
      },
    },
    {
      key: "did_log_export",
      run: async () => {
        const res = await callConnectionApi(
          conn,
          "did_log_export",
          { date: startDate, stage: "pipe", header: "YES" },
          { source: "sync", log: false }
        );
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parsePipeDelimited(res.body);
          await saveSnapshot(conn.id, "did_log_export", rangeKey, parsed, parsed.rows.length);
          syncedKeys.push("did_log_export");
        } else failedKeys.push("did_log_export");
      },
    },
    {
      key: "did_info",
      run: async () => {
        const res = await callConnectionApi(conn, "did_info", { did_pattern: "ALL", stage: "pipe", header: "YES" }, { source: "sync", log: false });
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parsePipeDelimited(res.body);
          await saveSnapshot(conn.id, "did_info", "", parsed, parsed.rows.length);
          syncedKeys.push("did_info");
        } else failedKeys.push("did_info");
      },
    },
    {
      key: "list_info",
      run: async () => {
        const res = await callConnectionApi(
          conn,
          "list_info",
          { list_id: "101", leads_counts: "Y", dialable_count: "Y", header: "YES" },
          { source: "sync", log: false }
        );
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parsePipeDelimited(res.body);
          await saveSnapshot(conn.id, "list_info", "", parsed, parsed.rows.length);
          syncedKeys.push("list_info");
        } else failedKeys.push("list_info");
      },
    },
    {
      key: "phones_status",
      run: async () => {
        const res = await callConnectionApi(conn, "phones_status", { stage: "pipe", header: "YES" }, { source: "sync", log: false });
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parsePipeDelimited(res.body);
          await saveSnapshot(conn.id, "phones_status", "", parsed, parsed.rows.length);
          syncedKeys.push("phones_status");
        } else failedKeys.push("phones_status");
      },
    },
    {
      key: "webserver",
      run: async () => {
        const res = await callConnectionApi(conn, "webserver", {}, { source: "sync", log: false });
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parsePipeDelimited(res.body);
          await saveSnapshot(conn.id, "webserver", "", parsed, parsed.rows.length);
          syncedKeys.push("webserver");
        } else failedKeys.push("webserver");
      },
    },
    {
      key: "hopper_list",
      run: async () => {
        const firstActive = campaigns.find((c) => c.active)?.campaignId ?? campaigns[0]?.campaignId ?? "";
        if (!firstActive) return;
        const res = await callConnectionApi(
          conn,
          "hopper_list",
          { campaign_id: firstActive, stage: "pipe", header: "YES" },
          { source: "sync", log: false }
        );
        if (res.classified.kind === "ok" || res.classified.kind === "empty") {
          const parsed = parsePipeDelimited(res.body);
          await saveSnapshot(conn.id, "hopper_list", "", { campaignId: firstActive, ...parsed }, parsed.rows.length);
          syncedKeys.push("hopper_list");
        } else failedKeys.push("hopper_list");
      },
    },
  ];

  const runnable = tasks.filter((t) => canCall(t.key));
  await runWithConcurrency(runnable, 5, (t) => t.run());

  const now = new Date();
  await db
    .update(vicidialConnections)
    .set({
      lastSyncedAt: now,
      status: syncedKeys.length > 0 ? "connected" : conn.status,
      updatedAt: now,
    })
    .where(eq(vicidialConnections.id, conn.id));

  await db.insert(apiAccessLogs).values({
    connectionId: conn.id,
    functionName: "sync_all_allowed",
    source: "sync",
    httpStatus: 200,
    outcome: syncedKeys.length > 0 ? "ok" : "error",
    latencyMs: 0,
    message: `Synced ${syncedKeys.length} datasets (${rangeKey})${failedKeys.length ? ` · ${failedKeys.length} skipped/failed` : ""}.`,
  });

  return { syncedKeys, failedKeys, lastSyncedAt: now.toISOString() };
}

export async function buildOverviewAnalytics(
  connectionId: string,
  options?: { startDate?: string; endDate?: string; campaign?: string; refresh?: boolean }
): Promise<{
  overview: OverviewPayload;
  agentsLive: LoggedInAgent[];
  agentStats: AgentStatRow[];
  callStats: CallStatusStatRow[];
  campaigns: CampaignInfo[];
  inGroups: InGroupStatus[];
  dispositions: DispositionRow[];
  didLogs: GenericTablePayload;
  userGroups: GenericTablePayload;
  hopper: GenericTablePayload & { campaignId?: string };
  webserver: GenericTablePayload;
  capabilities: CapabilityItem[];
}> {
  const today = getTodayIso();
  const startDate = options?.startDate || today;
  const endDate = options?.endDate || startDate;
  const campaignFilter = (options?.campaign || "ALL").trim() || "ALL";
  const rangeKey = `${startDate}..${endDate}`;

  if (options?.refresh) {
    await syncConnection(connectionId, { startDate, endDate, campaign: campaignFilter });
  } else {
    const existingStats = await getSnapshot(connectionId, "call_status_stats", rangeKey);
    const existingAgents = await getSnapshot(connectionId, "agent_stats_export", rangeKey);
    if (!existingStats && !existingAgents) {
      await syncConnection(connectionId, { startDate, endDate, campaign: campaignFilter });
    }
  }

  const [
    capRows,
    campaignsSnap,
    agentsLiveSnap,
    inGroupsSnap,
    callStatsSnap,
    dispoSnap,
    agentStatsSnap,
    didLogsSnap,
    userGroupsSnap,
    hopperSnap,
    webserverSnap,
    queueSnap,
  ] = await Promise.all([
    db.select().from(connectionCapabilities).where(eq(connectionCapabilities.connectionId, connectionId)),
    getSnapshot<CampaignInfo[]>(connectionId, "campaigns_list", ""),
    getSnapshot<LoggedInAgent[]>(connectionId, "logged_in_agents", ""),
    getSnapshot<InGroupStatus[]>(connectionId, "in_group_status", ""),
    getSnapshot<CallStatusStatRow[]>(connectionId, "call_status_stats", rangeKey),
    getSnapshot<DispositionRow[]>(connectionId, "call_dispo_report", rangeKey),
    getSnapshot<AgentStatRow[]>(connectionId, "agent_stats_export", rangeKey),
    getSnapshot<GenericTablePayload>(connectionId, "did_log_export", rangeKey),
    getSnapshot<GenericTablePayload>(connectionId, "user_group_status", ""),
    getSnapshot<GenericTablePayload & { campaignId?: string }>(connectionId, "hopper_list", ""),
    getSnapshot<GenericTablePayload>(connectionId, "webserver", ""),
    getSnapshot<GenericTablePayload>(connectionId, "calls_in_queue_count", ""),
  ]);

  const campaigns = campaignsSnap?.data ?? [];
  const agentsLiveAll = agentsLiveSnap?.data ?? [];
  const inGroups = inGroupsSnap?.data ?? [];
  const callStatsAll = callStatsSnap?.data ?? [];
  const agentStats = agentStatsSnap?.data ?? [];
  const didLogs = didLogsSnap?.data ?? { headers: [], rows: [] };
  const userGroups = userGroupsSnap?.data ?? { headers: [], rows: [] };
  const hopper = hopperSnap?.data ?? { headers: [], rows: [] };
  const webserver = webserverSnap?.data ?? { headers: [], rows: [] };

  const availableCampaigns = Array.from(
    new Set([
      ...campaigns.map((c) => c.campaignId),
      ...callStatsAll.map((s) => s.entityId),
    ])
  ).sort();

  const callStats =
    campaignFilter !== "ALL"
      ? callStatsAll.filter((s) => s.entityId === campaignFilter)
      : callStatsAll;

  const agentsLive =
    campaignFilter !== "ALL"
      ? agentsLiveAll.filter((a) => a.campaignId === campaignFilter)
      : agentsLiveAll;

  // Aggregate hourly volume across 00..23
  const hourlyMap = new Map<string, number>();
  const statusTotals = new Map<string, number>();
  let totalCalls = 0;
  let answeredCalls = 0;
  let salesCount = 0;
  let dropCount = 0;

  for (const row of callStats) {
    totalCalls += row.totalCalls;
    answeredCalls += row.answered;
    salesCount += row.sales;
    dropCount += row.drops;
    for (const [h, cnt] of Object.entries(row.hourly ?? {})) {
      const hk = h.padStart(2, "0");
      hourlyMap.set(hk, (hourlyMap.get(hk) ?? 0) + cnt);
    }
    for (const [st, cnt] of Object.entries(row.statuses ?? {})) {
      statusTotals.set(st, (statusTotals.get(st) ?? 0) + cnt);
    }
  }

  // Fallback to agent stats if call_status_stats was denied/empty
  if (totalCalls === 0 && agentStats.length > 0) {
    totalCalls = agentStats.reduce((s, a) => s + a.calls, 0);
    salesCount = agentStats.reduce((s, a) => s + a.sales, 0);
    answeredCalls = Math.round(totalCalls * 0.56);
    dropCount = agentStats.reduce((s, a) => s + (a.statuses.DROP ?? 0), 0);
  }

  const answerRatio = totalCalls > 0 ? answeredCalls / totalCalls : 0;
  const salesRatio = totalCalls > 0 ? salesCount / totalCalls : 0;
  const dropRatio = totalCalls > 0 ? dropCount / totalCalls : 0;

  const hourlyVolume: HourlyBucket[] = Array.from({ length: 24 }, (_, h) => {
    const hourKey = String(h).padStart(2, "0");
    const total = hourlyMap.get(hourKey) ?? 0;
    return {
      hour: `${hourKey}:00`,
      hourKey,
      total,
      answered: Math.round(total * answerRatio),
      sales: Math.round(total * salesRatio),
      dropped: Math.round(total * dropRatio),
    };
  });

  // Dispositions: prefer call_dispo_report when viewing ALL, otherwise derive from filtered callStats
  let dispositions: DispositionRow[] = [];
  if (campaignFilter === "ALL" && dispoSnap?.data && dispoSnap.data.length > 0) {
    dispositions = dispoSnap.data;
  } else if (statusTotals.size > 0) {
    const sum = Array.from(statusTotals.values()).reduce((a, b) => a + b, 0);
    dispositions = Array.from(statusTotals.entries())
      .map(([status, count]) => ({
        status,
        statusName: getStatusLabel(status),
        category: classifyStatusCode(status),
        count,
        pct: sum > 0 ? (count / sum) * 100 : 0,
        talkSec: 0,
        avgSec: 0,
      }))
      .sort((a, b) => b.count - a.count);
  }

  // Talk time & handle time from agentStats
  const totalTalkSec = agentStats.reduce((s, a) => s + a.talkSec, 0);
  const totalDispoSec = agentStats.reduce((s, a) => s + a.dispoSec, 0);
  const totalAgentCalls = agentStats.reduce((s, a) => s + a.calls, 0);
  const avgTalkSec = totalAgentCalls > 0 ? Math.round(totalTalkSec / totalAgentCalls) : 0;
  const avgHandleSec =
    totalAgentCalls > 0 ? Math.round((totalTalkSec + totalDispoSec) / totalAgentCalls) : 0;

  // Live agent counts
  let incallAgents = 0;
  let readyAgents = 0;
  let pausedAgents = 0;
  let dispoAgents = 0;
  const pauseMap = new Map<string, number>();

  for (const a of agentsLive) {
    const st = a.status.toUpperCase();
    if (st === "INCALL" || st === "CLOSER") incallAgents++;
    else if (st === "READY") readyAgents++;
    else if (st === "PAUSED") {
      pausedAgents++;
      const code = a.subStatus || "UNSPECIFIED";
      pauseMap.set(code, (pauseMap.get(code) ?? 0) + 1);
    } else if (st === "DISPO") dispoAgents++;
    else readyAgents++;
  }

  const pauseCodeBreakdown = Array.from(pauseMap.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count);

  // Queue count
  let callsInQueue = inGroups.reduce((s, g) => s + g.callsWaiting, 0);
  if (callsInQueue === 0 && queueSnap?.data?.rows?.[0]) {
    const firstVal = Object.values(queueSnap.data.rows[0])[0];
    const parsed = Number(firstVal);
    if (Number.isFinite(parsed)) callsInQueue = parsed;
  }

  const hopperTotal = campaigns.reduce((s, c) => s + c.leadsInHopper, 0);
  const inboundCallsToday = inGroups.reduce((s, g) => s + g.callsToday, 0);

  // Campaign performance joined view
  const statsByEntity = new Map(callStatsAll.map((s) => [s.entityId, s]));
  const campInfoById = new Map(campaigns.map((c) => [c.campaignId, c]));
  const agentsByCamp = new Map<string, number>();
  for (const a of agentsLiveAll) {
    agentsByCamp.set(a.campaignId, (agentsByCamp.get(a.campaignId) ?? 0) + 1);
  }

  const entityIds = Array.from(new Set([...campaigns.map((c) => c.campaignId), ...callStatsAll.map((s) => s.entityId)]));
  const campaignPerformance = entityIds
    .filter((id) => campaignFilter === "ALL" || id === campaignFilter)
    .map((id) => {
      const info = campInfoById.get(id);
      const st = statsByEntity.get(id);
      const calls = st?.totalCalls ?? 0;
      const ans = st?.answered ?? 0;
      const sls = st?.sales ?? 0;
      const drp = st?.drops ?? 0;
      return {
        campaignId: id,
        campaignName: info?.campaignName ?? id,
        active: info?.active ?? calls > 0,
        dialMethod: info?.dialMethod ?? (st?.entityType === "ingroup" ? "INBOUND" : "—"),
        dialLevel: info?.dialLevel ?? "—",
        totalCalls: calls,
        answered: ans,
        sales: sls,
        drops: drp,
        answerRate: calls > 0 ? (ans / calls) * 100 : 0,
        dropRate: calls > 0 ? (drp / calls) * 100 : 0,
        convRate: calls > 0 ? (sls / calls) * 100 : 0,
        activeAgents: agentsByCamp.get(id) ?? 0,
        leadsInHopper: info?.leadsInHopper ?? 0,
      };
    })
    .sort((a, b) => b.totalCalls - a.totalCalls);

  const topAgents = [...agentStats]
    .sort((a, b) => b.sales - a.sales || b.calls - a.calls)
    .slice(0, 10);

  const capMap = new Map(capRows.map((c) => [c.functionName, c]));
  const snapMeta: Record<string, { fetchedAt: string | null; count: number; status: CapabilityStatus | "missing" }> = {
    campaigns_list: { fetchedAt: campaignsSnap?.fetchedAt ?? null, count: campaigns.length, status: (capMap.get("campaigns_list")?.status as CapabilityStatus) ?? "missing" },
    logged_in_agents: { fetchedAt: agentsLiveSnap?.fetchedAt ?? null, count: agentsLiveAll.length, status: (capMap.get("logged_in_agents")?.status as CapabilityStatus) ?? "missing" },
    in_group_status: { fetchedAt: inGroupsSnap?.fetchedAt ?? null, count: inGroups.length, status: (capMap.get("in_group_status")?.status as CapabilityStatus) ?? "missing" },
    call_status_stats: { fetchedAt: callStatsSnap?.fetchedAt ?? null, count: callStatsAll.length, status: (capMap.get("call_status_stats")?.status as CapabilityStatus) ?? "missing" },
    call_dispo_report: { fetchedAt: dispoSnap?.fetchedAt ?? null, count: dispoSnap?.recordCount ?? 0, status: (capMap.get("call_dispo_report")?.status as CapabilityStatus) ?? "missing" },
    agent_stats_export: { fetchedAt: agentStatsSnap?.fetchedAt ?? null, count: agentStats.length, status: (capMap.get("agent_stats_export")?.status as CapabilityStatus) ?? "missing" },
    did_log_export: { fetchedAt: didLogsSnap?.fetchedAt ?? null, count: didLogs.rows.length, status: (capMap.get("did_log_export")?.status as CapabilityStatus) ?? "missing" },
    user_group_status: { fetchedAt: userGroupsSnap?.fetchedAt ?? null, count: userGroups.rows.length, status: (capMap.get("user_group_status")?.status as CapabilityStatus) ?? "missing" },
    hopper_list: { fetchedAt: hopperSnap?.fetchedAt ?? null, count: hopper.rows.length, status: (capMap.get("hopper_list")?.status as CapabilityStatus) ?? "missing" },
    webserver: { fetchedAt: webserverSnap?.fetchedAt ?? null, count: webserver.rows.length, status: (capMap.get("webserver")?.status as CapabilityStatus) ?? "missing" },
  };

  const capabilities: CapabilityItem[] = capRows
    .map((c) => ({
      id: c.id,
      connectionId: c.connectionId,
      functionName: c.functionName,
      category: c.category as CapabilityItem["category"],
      label: c.label,
      description: c.description,
      status: c.status as CapabilityStatus,
      rawResponse: c.rawResponse,
      httpStatus: c.httpStatus,
      latencyMs: c.latencyMs,
      checkedAt: c.checkedAt.toISOString(),
    }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.label.localeCompare(b.label));

  return {
    overview: {
      startDate,
      endDate,
      campaignFilter,
      generatedAt: new Date().toISOString(),
      kpis: {
        totalCalls,
        answeredCalls,
        salesCount,
        dropCount,
        answerRate: totalCalls > 0 ? (answeredCalls / totalCalls) * 100 : 0,
        dropRate: totalCalls > 0 ? (dropCount / totalCalls) * 100 : 0,
        conversionRate: totalCalls > 0 ? (salesCount / totalCalls) * 100 : 0,
        avgTalkSec,
        avgHandleSec,
        totalTalkSec,
        activeAgents: agentsLive.length,
        incallAgents,
        readyAgents,
        pausedAgents,
        dispoAgents,
        activeCampaigns: campaigns.filter((c) => c.active).length,
        totalCampaigns: campaigns.length,
        callsInQueue,
        hopperTotal,
        inboundCallsToday,
      },
      hourlyVolume,
      dispositions,
      campaignPerformance,
      topAgents,
      inGroups,
      pauseCodeBreakdown,
      availableCampaigns,
      dataSources: snapMeta,
    },
    agentsLive: agentsLiveAll,
    agentStats,
    callStats: callStatsAll,
    campaigns,
    inGroups,
    dispositions,
    didLogs,
    userGroups,
    hopper,
    webserver,
    capabilities,
  };
}

export async function listConnectionSummaries(): Promise<ConnectionSummary[]> {
  const rows = await db
    .select()
    .from(vicidialConnections)
    .orderBy(desc(vicidialConnections.isActive), desc(vicidialConnections.createdAt));

  if (rows.length === 0) return [];

  const allCaps = await db.select().from(connectionCapabilities);
  const capsByConn = new Map<string, ConnectionCapabilityRow[]>();
  for (const c of allCaps) {
    const arr = capsByConn.get(c.connectionId) ?? [];
    arr.push(c);
    capsByConn.set(c.connectionId, arr);
  }

  return rows.map((r) => toConnectionSummary(r, capsByConn.get(r.id) ?? []));
}

export function toConnectionSummary(
  row: VicidialConnectionRow,
  caps: ConnectionCapabilityRow[]
): ConnectionSummary {
  return {
    id: row.id,
    name: row.name,
    baseUrl: row.baseUrl,
    apiPath: row.apiPath,
    username: row.username,
    sourceTag: row.sourceTag,
    mode: (row.mode === "sandbox" ? "sandbox" : "live"),
    status: row.status as ConnectionSummary["status"],
    statusMessage: row.statusMessage,
    viciVersion: row.viciVersion,
    viciBuild: row.viciBuild,
    serverTimezone: row.serverTimezone,
    isActive: row.isActive,
    autoSyncSeconds: row.autoSyncSeconds,
    lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
    lastProbedAt: row.lastProbedAt ? row.lastProbedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    capabilityCounts: summarizeCapabilities(caps),
  };
}

export function parseFunctionResponse(functionName: string, raw: string) {
  const fn = functionName.toLowerCase();
  const spec = CATALOG_BY_NAME.get(fn);
  const table = parsePipeDelimited(raw, spec?.defaultHeaders);

  let structured: unknown = table.rows;
  if (fn === "version") structured = parseVersionResponse(raw);
  else if (fn === "logged_in_agents") structured = parseLoggedInAgents(raw);
  else if (fn === "campaigns_list") structured = parseCampaignsList(raw);
  else if (fn === "in_group_status") structured = parseInGroupStatus(raw);
  else if (fn === "call_status_stats") structured = parseCallStatusStats(raw);
  else if (fn === "agent_stats_export") structured = parseAgentStatsExport(raw);
  else if (fn === "call_dispo_report") structured = parseCallDispoReport(raw);

  return {
    headers: table.headers,
    rows: table.rows,
    structured,
  };
}

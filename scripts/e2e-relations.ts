/**
 * End-to-end relation verification for the WAVE 2.0 wallboard.
 *
 * Verifies:
 *   A) Campaign → Teams → Agents  (live ViciDial payload + directory overrides)
 *   B) Agent Stats → Top Seller → Announcement (event fields, style/pack/script precedence)
 *   C) Persistence + validation of the customization APIs, then full cleanup.
 *
 * Run against a started app:  npx tsx scripts/e2e-relations.ts
 */

import {
  buildDealEvent,
  buildRelationTree,
  resolveAnnouncement,
  resolveDirectory,
  sortBySales,
} from "../src/lib/wallboard-relations";
import type {
  AgentOverride,
  SoundPack,
  TeamOverride,
  VicidialCampaignStats,
  VicidialLiveAgent,
} from "../src/components/wallboard/types";

const BASE = process.env.E2E_BASE_URL || "http://127.0.0.1:3000";

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(label: string, condition: boolean, detail = "") {
  if (condition) {
    passed++;
    console.log(`  ✅ ${label}${detail ? ` — ${detail}` : ""}`);
  } else {
    failed++;
    failures.push(label);
    console.log(`  ❌ ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

function section(title: string) {
  console.log(`\n=== ${title} ===`);
}

async function api<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { ok: res.ok, status: res.status, data };
}

interface WallboardResponse {
  ok: boolean;
  connection: { id: string; name: string } | null;
  vicidial_live_agents: VicidialLiveAgent[];
  vicidial_campaign_stats: VicidialCampaignStats;
  config: { celebration_mode?: string; entrance_style?: string };
}

interface AnalyticsResponse {
  ok: boolean;
  agentStats: Array<{
    user: string;
    fullName: string;
    calls: number;
    sales: number;
    talkSec: number;
    statuses: Record<string, number>;
  }>;
  overview: { kpis: { totalCalls: number; salesCount: number } };
}

async function main() {
  console.log(`WAVE 2.0 — end-to-end relation test against ${BASE}`);

  // ---------------------------------------------------------------- health
  section("0. Service health");
  const health = await api<{ ok: boolean }>("/api/health");
  check("health endpoint responds", health.ok && health.data.ok === true);

  const conns = await api<{ ok: boolean; connections: Array<{ id: string; name: string; isActive: boolean }> }>(
    "/api/connections"
  );
  check("at least one ViciDial connection attached", conns.data.connections.length > 0);
  const conn = conns.data.connections.find((c) => c.isActive) ?? conns.data.connections[0];
  const connId = conn.id;
  console.log(`  → using connection: ${conn.name} (${connId})`);

  // ------------------------------------------------- A) campaign → team → agent
  section("A. Campaign → Teams → Agents");
  const wb = await api<WallboardResponse>(`/api/vicidial/live-wallboard?connectionId=${connId}`);
  check("wallboard payload ok", wb.data.ok === true);

  const rawAgents = wb.data.vicidial_live_agents;
  check("live agents present", rawAgents.length > 0, `${rawAgents.length} agents`);
  check(
    "every agent has campaign + team + stats fields",
    rawAgents.every(
      (a) =>
        Boolean(a.agent_id) &&
        Boolean(a.campaign_id) &&
        Boolean(a.user_group) &&
        typeof a.sales_today === "number" &&
        typeof a.calls_today === "number" &&
        typeof a.talk_time_sec === "number"
    )
  );

  const tree = buildRelationTree(rawAgents);
  const campaignCount = tree.length;
  const teamCount = tree.reduce((s, c) => s + c.teams.length, 0);
  const agentCount = tree.reduce((s, c) => s + c.teams.reduce((t, tm) => t + tm.agents.length, 0), 0);
  check("campaigns resolved", campaignCount > 0, `${campaignCount} campaigns`);
  check("teams resolved under campaigns", teamCount > 0, `${teamCount} campaign/team pairs`);
  check("agents resolved under teams", agentCount === rawAgents.length, `${agentCount} agents`);
  check(
    "every agent belongs to exactly one campaign+team",
    agentCount === rawAgents.length && tree.every((c) => c.teams.length > 0)
  );
  console.log("  → relation tree:");
  for (const c of tree) {
    for (const t of c.teams) {
      console.log(
        `     ${c.campaign} → ${t.team} → ${t.agents
          .map((a) => `${a.full_name} (#${a.agent_id}, ${a.sales_today} sales)`)
          .join(", ")}`
      );
    }
  }

  // -------------------------------------- B) agent stats → top seller → announcement
  section("B. Agent Stats → Top Seller → Announcement");
  const today = new Date().toISOString().slice(0, 10);
  const an = await api<AnalyticsResponse>(
    `/api/connections/${connId}/analytics?startDate=${today}&endDate=${today}`
  );
  check("analytics payload ok", an.data.ok === true);
  check("agent stats rows present", an.data.agentStats.length > 0, `${an.data.agentStats.length} rows`);

  const wallboardRanked = sortBySales(rawAgents);
  const topSeller = wallboardRanked[0];
  check("top seller identified", Boolean(topSeller), `${topSeller?.full_name} (${topSeller?.sales_today} sales)`);
  check(
    "top seller has the maximum sales_today on the floor",
    rawAgents.every((a) => a.sales_today <= topSeller.sales_today)
  );

  const statsRow = an.data.agentStats.find((s) => s.user === topSeller.agent_id);
  check("top seller exists in agent_stats_export", Boolean(statsRow));
  if (statsRow) {
    const explicitSale = statsRow.statuses?.SALE;
    if (typeof explicitSale === "number") {
      check(
        "wallboard sales_today matches agent stats SALE count",
        explicitSale === topSeller.sales_today,
        `stats=${explicitSale} wallboard=${topSeller.sales_today}`
      );
    }
    check(
      "agent stats calls are consistent with wallboard calls_today",
      statsRow.calls === topSeller.calls_today,
      `stats=${statsRow.calls} wallboard=${topSeller.calls_today}`
    );
  }

  // Announcement event for the top seller (production logic)
  const event = buildDealEvent({
    id: "e2e-event",
    agent: topSeller,
    delta: 1,
    prevRank: 2,
    newRank: 1,
    combinedAgents: rawAgents,
    stats: wb.data.vicidial_campaign_stats,
    timestamp: new Date().toISOString(),
    simulated: true,
  });
  check("announcement carries agent name", event.full_name === topSeller.full_name);
  check("announcement carries team", Boolean(event.team), event.team);
  check("announcement carries team key", Boolean(event.team_key), event.team_key);
  check("announcement carries campaign", event.campaign_id === topSeller.campaign_id, event.campaign_id);
  check("announcement carries rank + sales", event.new_rank === 1 && event.new_sales_today === topSeller.sales_today);
  check(
    "announcement team sales equals sum of that team's agents",
    event.team_sales_today ===
      rawAgents
        .filter((a) => (a.user_group || "FLOOR") === (topSeller.user_group || "FLOOR"))
        .reduce((s, a) => s + a.sales_today, 0)
  );
  check(
    "announcement floor total equals wallboard total_sales",
    event.floor_sales_today === wb.data.vicidial_campaign_stats.total_sales
  );

  // --------------------------------------------- C) customization relations
  section("C. Customization: teams, agents, styles, music & scripts");
  const teamKey = topSeller.user_group || "FLOOR";

  const createdTeam = await api<{ ok: boolean; id: string }>("/api/wallboard/directory", {
    method: "POST",
    body: JSON.stringify({
      kind: "team",
      connectionId: connId,
      teamKey,
      displayName: "E2E Sharks",
      color: "#2AA9FF",
      entranceStyle: "stadium",
      script: "Team script for {name}",
      isActive: true,
    }),
  });
  check("team override created", createdTeam.ok && Boolean(createdTeam.data.id));
  const teamId = createdTeam.data.id;

  const createdPack = await api<{ ok: boolean; pack: SoundPack }>("/api/wallboard/sound-packs", {
    method: "POST",
    body: JSON.stringify({
      connectionId: connId,
      soundId: "e2e-pack",
      name: "E2E Pack",
      displayStyle: "royal",
      musicUrl: "https://example.com/e2e-theme.mp3",
      sfxUrl: "https://example.com/e2e-pyro.mp3",
      voiceMode: "browser",
      rate: 1.1,
      pitch: 0.9,
      volume: 0.8,
      script: "Pack script for {name}",
      isActive: true,
    }),
  });
  check("sound pack created", createdPack.ok && Boolean(createdPack.data.pack?.id));
  const packId = createdPack.data.pack?.id;

  const dir = await api<{ ok: boolean; teams: TeamOverride[]; agents: AgentOverride[] }>(
    `/api/wallboard/directory?connectionId=${connId}`
  );
  const packs = await api<{ ok: boolean; packs: SoundPack[] }>(
    `/api/wallboard/sound-packs?connectionId=${connId}`
  );
  check("directory lists the new team", dir.data.teams.some((t) => t.id === teamId));
  check("sound packs list the new pack", packs.data.packs.some((p) => p.id === packId));

  // Team override must flow into resolved agents
  const resolvedTeamOnly = resolveDirectory(rawAgents, dir.data.teams, []);
  const resolvedTopTeam = resolvedTeamOnly.find((a) => a.agent_id === topSeller.agent_id);
  check("team override renames the team", resolvedTopTeam?.user_group === "E2E Sharks");
  check("team override keeps the raw team key", resolvedTopTeam?.team_key === teamKey);
  check("team colour applied", resolvedTopTeam?.team_color === "#2AA9FF");

  // Style precedence: global → team → agent
  const globalChoice = resolveAnnouncement({
    agentId: topSeller.agent_id,
    teamKey,
    globalSetting: "auto",
    teams: [],
    agentOverrides: [],
    packs: packs.data.packs,
    rotationIndex: 0,
  });
  check("global fallback resolves an entrance style", Boolean(globalChoice.style), globalChoice.style);
  check("global fallback source is 'global'", globalChoice.source === "global");

  const teamChoice = resolveAnnouncement({
    agentId: topSeller.agent_id,
    teamKey,
    globalSetting: "auto",
    teams: dir.data.teams,
    agentOverrides: [],
    packs: packs.data.packs,
    rotationIndex: 0,
  });
  check("team override wins over global", teamChoice.source === "team" && teamChoice.style === "stadium");
  check("team script override applied", teamChoice.pack?.script === "Team script for {name}");

  const createdAgent = await api<{ ok: boolean; id: string }>("/api/wallboard/directory", {
    method: "POST",
    body: JSON.stringify({
      kind: "agent",
      connectionId: connId,
      agentId: topSeller.agent_id,
      displayName: "E2E Closer",
      title: "Senior Closer",
      teamKey,
      entranceStyle: "pack:e2e-pack",
      script: "Agent script for {name}",
      isActive: true,
    }),
  });
  check("agent override created", createdAgent.ok && Boolean(createdAgent.data.id));
  const agentOverrideId = createdAgent.data.id;

  const dir2 = await api<{ ok: boolean; teams: TeamOverride[]; agents: AgentOverride[] }>(
    `/api/wallboard/directory?connectionId=${connId}`
  );
  const resolvedAll = resolveDirectory(rawAgents, dir2.data.teams, dir2.data.agents);
  const resolvedTop = resolvedAll.find((a) => a.agent_id === topSeller.agent_id);
  check("agent override renames the agent", resolvedTop?.full_name === "E2E Closer");
  check("agent title applied", resolvedTop?.agent_title === "Senior Closer");

  const agentChoice = resolveAnnouncement({
    agentId: topSeller.agent_id,
    teamKey,
    globalSetting: "auto",
    teams: dir2.data.teams,
    agentOverrides: dir2.data.agents,
    packs: packs.data.packs,
    rotationIndex: 0,
  });
  check("agent override wins over team", agentChoice.source === "agent");
  check("agent override selects the sound pack", agentChoice.pack?.soundId === "e2e-pack");
  check("pack music link preserved", agentChoice.pack?.musicUrl === "https://example.com/e2e-theme.mp3");
  check("agent script wins over team script", agentChoice.pack?.script === "Agent script for {name}");
  check("pack display style drives visuals", agentChoice.style === "royal");

  const resolvedEvent = buildDealEvent({
    id: "e2e-event-2",
    agent: resolvedTop!,
    delta: 1,
    prevRank: null,
    newRank: 1,
    combinedAgents: resolvedAll,
    stats: wb.data.vicidial_campaign_stats,
    timestamp: new Date().toISOString(),
    simulated: true,
  });
  check("announcement uses the custom agent name", resolvedEvent.full_name === "E2E Closer");
  check("announcement uses the custom team name", resolvedEvent.team === "E2E Sharks");
  check("announcement carries the agent title", resolvedEvent.agent_title === "Senior Closer");
  check("announcement carries the team colour", resolvedEvent.team_color === "#2AA9FF");

  // Validation
  const badColor = await api("/api/wallboard/directory", {
    method: "POST",
    body: JSON.stringify({ kind: "team", teamKey: "X", displayName: "Y", color: "blue" }),
  });
  check("invalid team colour rejected", badColor.status === 400);
  const badStyle = await api("/api/wallboard/directory", {
    method: "POST",
    body: JSON.stringify({ kind: "agent", agentId: "1", entranceStyle: "disco" }),
  });
  check("invalid entrance style rejected", badStyle.status === 400);

  // ------------------------------------------------------------- cleanup
  section("D. Cleanup");
  if (agentOverrideId) {
    const delAgent = await api(`/api/wallboard/directory/${agentOverrideId}?kind=agent`, { method: "DELETE" });
    check("agent override deleted", delAgent.ok);
  }
  const delTeam = await api(`/api/wallboard/directory/${teamId}?kind=team`, { method: "DELETE" });
  check("team override deleted", delTeam.ok);
  if (packId) {
    const delPack = await api(`/api/wallboard/sound-packs/${packId}`, { method: "DELETE" });
    check("sound pack deleted", delPack.ok);
  }
  const finalDir = await api<{ teams: TeamOverride[]; agents: AgentOverride[] }>("/api/wallboard/directory");
  check(
    "directory clean after test",
    !finalDir.data.teams.some((t) => t.displayName === "E2E Sharks") &&
      !finalDir.data.agents.some((a) => a.displayName === "E2E Closer")
  );

  // -------------------------------------------------------------- summary
  console.log(`\n================ SUMMARY ================`);
  console.log(`passed: ${passed}   failed: ${failed}`);
  if (failed > 0) {
    console.log("failures:");
    failures.forEach((f) => console.log(`  - ${f}`));
    process.exit(1);
  }
  console.log("ALL END-TO-END RELATION CHECKS PASSED");
}

main().catch((err) => {
  console.error("E2E run crashed:", err);
  process.exit(1);
});

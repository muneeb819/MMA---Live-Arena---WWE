// Pure relation helpers shared by the wallboard hook and the end-to-end relation tests.
// Campaign → Team → Agent resolution, agent ranking, celebration event building and
// announcement style/pack/script precedence.

import {
  ENTRANCE_STYLE_ORDER,
  type AgentOverride,
  type DealClosedEvent,
  type EntranceStyleId,
  type SoundPack,
  type TeamOverride,
  type VicidialCampaignStats,
  type VicidialLiveAgent,
} from "../components/wallboard/types";

export function sortBySales(agents: VicidialLiveAgent[]): VicidialLiveAgent[] {
  return [...agents].sort(
    (a, b) =>
      b.sales_today - a.sales_today ||
      b.calls_today - a.calls_today ||
      b.talk_time_sec - a.talk_time_sec ||
      a.full_name.localeCompare(b.full_name)
  );
}

/** Applies custom team / agent directory overrides (display names, titles, colours). */
export function resolveDirectory(
  agents: VicidialLiveAgent[],
  teams: TeamOverride[],
  agentOverrides: AgentOverride[]
): VicidialLiveAgent[] {
  if (teams.length === 0 && agentOverrides.length === 0) return agents;
  const teamMap = new Map(
    teams.filter((t) => t.isActive).map((t) => [t.teamKey.trim().toLowerCase(), t] as const)
  );
  const agentMap = new Map(
    agentOverrides
      .filter((a) => a.isActive)
      .map((a) => [a.agentId.trim().toLowerCase(), a] as const)
  );

  return agents.map((a) => {
    const ao = agentMap.get(a.agent_id.trim().toLowerCase());
    const rawTeamKey = ao?.teamKey?.trim() || a.user_group || "FLOOR";
    const to = teamMap.get(rawTeamKey.trim().toLowerCase());
    return {
      ...a,
      full_name: ao?.displayName?.trim() || a.full_name,
      user_group: to?.displayName?.trim() || rawTeamKey,
      agent_title: ao?.title?.trim() || undefined,
      team_color: to?.color || undefined,
      team_key: rawTeamKey,
    };
  });
}

/** Builds a fully-enriched broadcast celebration event (agent, team, campaign, floor context). */
export function buildDealEvent(opts: {
  id: string;
  agent: VicidialLiveAgent;
  delta: number;
  prevRank: number | null;
  newRank: number;
  combinedAgents: VicidialLiveAgent[];
  stats: VicidialCampaignStats;
  timestamp: string;
  simulated: boolean;
}): DealClosedEvent {
  const { agent, combinedAgents, stats } = opts;
  const team = agent.user_group || "FLOOR";
  const teamKey = agent.team_key || team;
  const teamSales = combinedAgents
    .filter((a) => (a.team_key || a.user_group || "FLOOR") === teamKey)
    .reduce((sum, a) => sum + a.sales_today, 0);
  const campaignSales = combinedAgents
    .filter((a) => a.campaign_id === agent.campaign_id)
    .reduce((sum, a) => sum + a.sales_today, 0);

  return {
    id: opts.id,
    agent_id: agent.agent_id,
    full_name: agent.full_name,
    extension: agent.extension,
    campaign_id: agent.campaign_id,
    team_key: teamKey,
    team,
    agent_title: agent.agent_title,
    team_color: agent.team_color,
    status: agent.status,
    delta: opts.delta,
    new_sales_today: agent.sales_today,
    previous_rank: opts.prevRank,
    new_rank: opts.newRank,
    calls_today: agent.calls_today,
    talk_time_sec: agent.talk_time_sec,
    conversion_rate:
      agent.conversion_rate ??
      (agent.calls_today > 0
        ? Number(((agent.sales_today / agent.calls_today) * 100).toFixed(1))
        : 0),
    team_sales_today: teamSales,
    campaign_sales_today: campaignSales,
    floor_sales_today: stats.total_sales,
    daily_target: stats.daily_target,
    total_agents: combinedAgents.length,
    timestamp: opts.timestamp,
    simulated: opts.simulated,
  };
}

export interface AnnouncementChoice {
  style: EntranceStyleId;
  pack: SoundPack | null;
  source: "agent" | "team" | "global";
}

/**
 * Resolves which entrance style + sound pack (+ script override) a sale announcement uses.
 * Precedence: agent override → team override → global setting.
 */
export function resolveAnnouncement(opts: {
  agentId: string;
  teamKey: string;
  globalSetting: string;
  teams: TeamOverride[];
  agentOverrides: AgentOverride[];
  packs: SoundPack[];
  rotationIndex: number;
}): AnnouncementChoice {
  const agentOverride = opts.agentOverrides.find(
    (a) => a.isActive && a.agentId.trim().toLowerCase() === opts.agentId.trim().toLowerCase()
  );
  const teamOverride = opts.teams.find(
    (t) => t.isActive && t.teamKey.trim().toLowerCase() === (opts.teamKey || "").trim().toLowerCase()
  );

  const agentChoice = agentOverride?.entranceStyle?.trim() || "";
  const teamChoice = teamOverride?.entranceStyle?.trim() || "";
  const source: AnnouncementChoice["source"] = agentChoice
    ? "agent"
    : teamChoice
      ? "team"
      : "global";
  const setting = agentChoice || teamChoice || opts.globalSetting || "auto";

  const packs = opts.packs.filter((p) => p.isActive);
  let style: EntranceStyleId = "wave";
  let pack: SoundPack | null = null;

  if (setting === "auto") {
    const rotation: Array<{ style: EntranceStyleId; pack: SoundPack | null }> = [
      ...packs.map((p) => ({ style: p.displayStyle, pack: p })),
      ...ENTRANCE_STYLE_ORDER.map((s) => ({ style: s, pack: null })),
    ];
    const picked = rotation[opts.rotationIndex % rotation.length];
    style = picked.style;
    pack = picked.pack;
  } else if (setting.startsWith("pack:")) {
    const slug = setting.slice(5);
    pack = opts.packs.find((p) => p.soundId === slug) ?? null;
    style = pack?.displayStyle ?? "wave";
  } else {
    style = setting as EntranceStyleId;
  }

  // Script override precedence: agent → team → pack/built-in
  const scriptOverride = agentOverride?.script?.trim() || teamOverride?.script?.trim() || "";
  if (scriptOverride) {
    pack = pack
      ? { ...pack, script: scriptOverride }
      : {
          id: "custom-script",
          connectionId: null,
          soundId: "custom-script",
          name: "Custom script",
          displayStyle: style,
          musicUrl: "",
          sfxUrl: "",
          voiceMode: "browser",
          apiProvider: "elevenlabs",
          apiVoiceId: "",
          voiceName: "",
          rate: 1,
          pitch: 1,
          volume: 1,
          script: scriptOverride,
          isActive: true,
          sortOrder: 0,
        };
  }

  return { style, pack, source };
}

/** Builds the campaign → team → agent relationship tree from resolved agents. */
export function buildRelationTree(agents: VicidialLiveAgent[]): Array<{
  campaign: string;
  teams: Array<{ team: string; agents: VicidialLiveAgent[] }>;
}> {
  const byCampaign = new Map<string, Map<string, VicidialLiveAgent[]>>();
  for (const a of agents) {
    const campaign = a.campaign_id || "—";
    const team = a.team_key || a.user_group || "FLOOR";
    const teams = byCampaign.get(campaign) ?? new Map<string, VicidialLiveAgent[]>();
    const list = teams.get(team) ?? [];
    list.push(a);
    teams.set(team, list);
    byCampaign.set(campaign, teams);
  }
  return Array.from(byCampaign.entries()).map(([campaign, teams]) => ({
    campaign,
    teams: Array.from(teams.entries()).map(([team, list]) => ({ team, agents: list })),
  }));
}

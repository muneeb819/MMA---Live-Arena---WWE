export type AgentLiveStatus = "INCALL" | "READY" | "DISPO" | "PAUSED" | "CLOSER";

export type WallboardMode = "ticker" | "widget" | "full";

/**
 * "spotlight"   = full-screen individual player-card announcement (voice + fanfare + musical bed)
 * "takeover"    = full-screen broadcast wicket-style celebration
 * "lower-third" = compact bottom banner
 */
export type CelebrationMode = "spotlight" | "takeover" | "lower-third";

/** Visual + musical "entrance" theme used for the individual sale spotlight */
export type EntranceStyleId = "wwe" | "stadium" | "neon" | "royal" | "wave";

/** "auto" rotates through every entrance style on each new sale */
export type EntranceStyleSetting = "auto" | EntranceStyleId;

/** A custom sound pack reference stored as `pack:<soundId>` in the wallboard config */
export type EntranceStyleChoice = EntranceStyleSetting | `pack:${string}`;

export const ENTRANCE_STYLE_ORDER: EntranceStyleId[] = [
  "wave",
  "wwe",
  "stadium",
  "neon",
  "royal",
];

export type VoiceMode = "browser" | "api" | "none";
export type TtsProvider = "elevenlabs" | "openai";

/** User-defined entrance: custom music/SFX links + voice + speaking style + script */
export interface SoundPack {
  id: string;
  connectionId: string | null;
  soundId: string;
  name: string;
  displayStyle: EntranceStyleId;
  musicUrl: string;
  sfxUrl: string;
  voiceMode: VoiceMode;
  apiProvider: TtsProvider;
  apiVoiceId: string;
  voiceName: string;
  rate: number;
  pitch: number;
  volume: number;
  script: string;
  isActive: boolean;
  sortOrder: number;
}

export interface VicidialLiveAgent {
  agent_id: string;
  full_name: string;
  extension: string;
  status: AgentLiveStatus;
  campaign_id: string;
  calls_today: number;
  sales_today: number;
  talk_time_sec: number;
  pause_code?: string;
  status_sec?: number;
  user_group?: string;
  caller_id?: string;
  conversion_rate?: number;
  /** Directory overrides (resolved by the wallboard hook) */
  agent_title?: string;
  team_color?: string;
  team_key?: string;
}

export interface CampaignBreakdownItem {
  campaign_id: string;
  campaign_name: string;
  calls_today: number;
  sales_today: number;
  drop_percentage: number;
  calls_waiting: number;
  agents_active: number;
}

export interface VicidialCampaignStats {
  logged_in_agents: number;
  incall_count: number;
  ready_count: number;
  dispo_count: number;
  paused_count: number;
  total_dialed_calls: number;
  calls_waiting: number;
  drop_percentage: number;
  total_sales: number;
  daily_target: number;
  conversion_rate: number;
  avg_talk_sec: number;
  campaigns: CampaignBreakdownItem[];
}

export interface WallboardConfig {
  daily_target: number | null;
  show_simulator: boolean;
  celebration_mode?: CelebrationMode;
  entrance_style?: EntranceStyleChoice;
}

/** Custom team (ViciDial user group / campaign) presentation + announcement overrides */
export interface TeamOverride {
  id: string;
  connectionId: string | null;
  teamKey: string;
  displayName: string;
  color: string;
  /** "" = inherit global; "auto" | built-in style | "pack:<soundId>" */
  entranceStyle: string;
  script: string;
  isActive: boolean;
}

/** Custom agent display name / title / team + announcement overrides */
export interface AgentOverride {
  id: string;
  connectionId: string | null;
  agentId: string;
  displayName: string;
  title: string;
  teamKey: string;
  entranceStyle: string;
  script: string;
  isActive: boolean;
}

export interface WallboardConnectionMeta {
  id: string;
  name: string;
  base_url: string;
  status: string;
  mode: "live" | "sandbox";
  vici_version: string | null;
}

export interface WallboardPayload {
  ok: boolean;
  timestamp: string;
  source: "live" | "sandbox";
  connection: WallboardConnectionMeta | null;
  vicidial_live_agents: VicidialLiveAgent[];
  vicidial_campaign_stats: VicidialCampaignStats;
  config: WallboardConfig;
  error?: string;
}

export interface DealClosedEvent {
  id: string;
  agent_id: string;
  full_name: string;
  extension: string;
  campaign_id: string;
  /** Raw ViciDial user group (used to look up team overrides) */
  team_key: string;
  /** Displayed team name (custom override when configured) */
  team: string;
  /** Optional agent title from the directory */
  agent_title?: string;
  /** Optional team accent colour */
  team_color?: string;
  status: AgentLiveStatus;
  delta: number;
  new_sales_today: number;
  previous_rank: number | null;
  new_rank: number;
  calls_today: number;
  talk_time_sec: number;
  conversion_rate: number;
  team_sales_today: number;
  campaign_sales_today: number;
  floor_sales_today: number;
  daily_target: number;
  total_agents: number;
  timestamp: string;
  simulated?: boolean;
}

export interface RankedLiveAgent extends VicidialLiveAgent {
  rank: number;
  rankDelta: number; // positive = moved up (e.g. +2 means 4 -> 2)
}

export type LiveEventKind = "sale" | "milestone" | "leader" | "alert" | "info";

export interface LiveEvent {
  id: string;
  kind: LiveEventKind;
  title: string;
  detail: string;
  timestamp: string;
}

export type MilestoneKind =
  | "target25"
  | "target50"
  | "target75"
  | "target100"
  | "leader";

export interface MilestoneEvent {
  id: string;
  kind: MilestoneKind;
  title: string;
  subtitle: string;
  value: number;
  agentName?: string;
  timestamp: string;
}

export function formatTalkTime(secondsInput: number): string {
  const total = Math.max(0, Math.floor(secondsInput || 0));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

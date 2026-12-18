export type ConnectionMode = "live" | "sandbox";
export type ConnectionStatus = "connected" | "auth_error" | "unreachable" | "pending";
export type CapabilityStatus =
  | "allowed"
  | "denied"
  | "param_required"
  | "unsupported"
  | "error";
export type CapabilityCategory =
  | "system"
  | "realtime"
  | "analytics"
  | "reports"
  | "configuration"
  | "data";

export interface ConnectionSummary {
  id: string;
  name: string;
  baseUrl: string;
  apiPath: string;
  username: string;
  sourceTag: string;
  mode: ConnectionMode;
  status: ConnectionStatus;
  statusMessage: string | null;
  viciVersion: string | null;
  viciBuild: string | null;
  serverTimezone: string | null;
  isActive: boolean;
  autoSyncSeconds: number;
  lastSyncedAt: string | null;
  lastProbedAt: string | null;
  createdAt: string;
  updatedAt: string;
  capabilityCounts: {
    allowed: number;
    denied: number;
    paramRequired: number;
    error: number;
    total: number;
  };
}

export interface CapabilityItem {
  id: string;
  connectionId: string;
  functionName: string;
  category: CapabilityCategory;
  label: string;
  description: string;
  status: CapabilityStatus;
  rawResponse: string | null;
  httpStatus: number | null;
  latencyMs: number | null;
  checkedAt: string;
}

export interface ParsedVersion {
  version: string | null;
  build: string | null;
  date: string | null;
  epoch: string | null;
  dst: string | null;
  tz: string | null;
  tzNow: string | null;
}

export interface LoggedInAgent {
  user: string;
  campaignId: string;
  sessionId: string;
  status: string; // INCALL, READY, PAUSED, DISPO, CLOSER, QUEUE
  leadId: string;
  callerId: string;
  callsToday: number;
  fullName: string;
  userGroup: string;
  subStatus: string; // Pause code
  statusSec: number;
  comments: string;
  closerCampaigns: string;
  phoneLogin: string;
}

export interface CampaignInfo {
  campaignId: string;
  campaignName: string;
  active: boolean;
  dialMethod: string;
  dialLevel: string;
  leadOrder: string;
  hopperLevel: number;
  leadsInHopper: number;
  activeLists: number;
  userGroup: string;
  closerGroups: string;
}

export interface InGroupStatus {
  groupId: string;
  groupName: string;
  callsWaiting: number;
  callsToday: number;
  dropsToday: number;
  dropPct: number;
  answersToday: number;
  answerPct: number;
  avgHoldSec: number;
  agentsLoggedIn: number;
  agentsWaiting: number;
}

export interface CallStatusStatRow {
  entityId: string; // campaign_id or ingroup_id
  entityType: "campaign" | "ingroup";
  totalCalls: number;
  sales: number;
  answered: number;
  drops: number;
  answerRate: number;
  dropRate: number;
  hourly: Record<string, number>; // "00".."23"
  statuses: Record<string, number>;
}

export interface AgentStatRow {
  user: string;
  fullName: string;
  userGroup: string;
  calls: number;
  talkSec: number;
  pauseSec: number;
  waitSec: number;
  dispoSec: number;
  deadSec: number;
  customerSec: number;
  totalSec: number;
  avgTalkSec: number;
  avgHandleSec: number;
  sales: number;
  convRate: number;
  statuses: Record<string, number>;
}

export interface DispositionRow {
  status: string;
  statusName: string;
  category: "sale" | "contact" | "no_contact" | "drop" | "dnc" | "callback" | "other";
  count: number;
  pct: number;
  talkSec: number;
  avgSec: number;
}

export interface HourlyBucket {
  hour: string; // "00:00"
  hourKey: string; // "00"
  total: number;
  answered: number;
  sales: number;
  dropped: number;
}

export interface OverviewPayload {
  startDate: string;
  endDate: string;
  campaignFilter: string;
  generatedAt: string;
  kpis: {
    totalCalls: number;
    answeredCalls: number;
    salesCount: number;
    dropCount: number;
    answerRate: number;
    dropRate: number;
    conversionRate: number;
    avgTalkSec: number;
    avgHandleSec: number;
    totalTalkSec: number;
    activeAgents: number;
    incallAgents: number;
    readyAgents: number;
    pausedAgents: number;
    dispoAgents: number;
    activeCampaigns: number;
    totalCampaigns: number;
    callsInQueue: number;
    hopperTotal: number;
    inboundCallsToday: number;
  };
  hourlyVolume: HourlyBucket[];
  dispositions: DispositionRow[];
  campaignPerformance: Array<{
    campaignId: string;
    campaignName: string;
    active: boolean;
    dialMethod: string;
    dialLevel: string;
    totalCalls: number;
    answered: number;
    sales: number;
    drops: number;
    answerRate: number;
    dropRate: number;
    convRate: number;
    activeAgents: number;
    leadsInHopper: number;
  }>;
  topAgents: AgentStatRow[];
  inGroups: InGroupStatus[];
  pauseCodeBreakdown: Array<{ code: string; count: number }>;
  availableCampaigns: string[];
  dataSources: Record<string, { fetchedAt: string | null; count: number; status: CapabilityStatus | "missing" }>;
}

export interface GenericTablePayload {
  headers: string[];
  rows: Record<string, string>[];
  rawPreview?: string;
}

export interface ViciFunctionParamSpec {
  name: string;
  label: string;
  placeholder: string;
  required?: boolean;
  defaultValue?: string;
  description?: string;
}

export interface ViciFunctionSpec {
  functionName: string;
  label: string;
  category: CapabilityCategory;
  description: string;
  probeParams: Record<string, string>;
  params: ViciFunctionParamSpec[];
  supportsAutoSync: boolean;
  requiresDynamicId?: boolean;
  defaultHeaders?: string[];
  docsNote?: string;
}

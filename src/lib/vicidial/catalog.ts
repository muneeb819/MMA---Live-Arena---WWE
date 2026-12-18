import type { ViciFunctionSpec } from "./types";
import { getTodayIso } from "@/lib/utils";

export function buildCatalog(todayIso = getTodayIso()): ViciFunctionSpec[] {
  return [
    // SYSTEM
    {
      functionName: "version",
      label: "API Version & Clock",
      category: "system",
      description: "Returns ViciDial API version, build number, server timestamp, epoch, and timezone offset.",
      probeParams: {},
      params: [],
      supportsAutoSync: false,
    },
    {
      functionName: "webserver",
      label: "Webserver Status",
      category: "system",
      description: "Reports active web servers, server IDs, load, and version metadata configured in ViciDial.",
      probeParams: {},
      params: [],
      supportsAutoSync: true,
    },

    // REAL-TIME
    {
      functionName: "logged_in_agents",
      label: "Logged-In Agents",
      category: "realtime",
      description: "Live list of all logged-in agents with status, campaign, pause code, session ID, calls today, and duration.",
      probeParams: { stage: "pipe", header: "YES" },
      params: [
        { name: "campaigns", label: "Campaigns", placeholder: "SALES_US-RETENTION", description: "Dash-delimited campaign IDs (blank = all)." },
        { name: "user_groups", label: "User Groups", placeholder: "AGENTS-CLOSERS", description: "Dash-delimited user groups." },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
      defaultHeaders: [
        "user", "campaign_id", "session_id", "status", "lead_id", "caller_id",
        "calls_today", "full_name", "user_group", "user_sub_status", "pause_epoch",
        "comments", "closer_campaigns", "phone_login",
      ],
    },
    {
      functionName: "agent_status",
      label: "Single Agent Status",
      category: "realtime",
      description: "Detailed real-time state for a specific agent user including live call ID, lead ID, and sub-status.",
      probeParams: { agent_user: "___PROBE___", stage: "pipe", header: "YES", include_ip: "YES" },
      params: [
        { name: "agent_user", label: "Agent User ID", placeholder: "1001", required: true },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: false,
      requiresDynamicId: true,
    },
    {
      functionName: "in_group_status",
      label: "Inbound Group Status",
      category: "realtime",
      description: "Real-time metrics for inbound queues: calls waiting, calls today, drops, answers, average hold time, and agents.",
      probeParams: { stage: "pipe", header: "YES" },
      params: [
        { name: "in_groups", label: "In-Groups", placeholder: "SUPPORT_IN-SALES_IN", description: "Dash-delimited in-group IDs (blank = all)." },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
      defaultHeaders: [
        "group_id", "group_name", "calls_waiting", "calls_today", "drops_today",
        "drop_percent", "answers_today", "answer_percent", "avg_hold_sec",
        "agents_logged_in", "agents_waiting",
      ],
    },
    {
      functionName: "calls_in_queue_count",
      label: "Calls in Queue Count",
      category: "realtime",
      description: "Live count of callers currently waiting across inbound groups or campaigns.",
      probeParams: { value: "DISPLAY" },
      params: [
        { name: "value", label: "Mode", placeholder: "DISPLAY", defaultValue: "DISPLAY" },
      ],
      supportsAutoSync: true,
    },
    {
      functionName: "phones_status",
      label: "Phones & Extensions",
      category: "realtime",
      description: "Lists phone extensions, SIP/IAX registration state, server IP, and active assigned agent.",
      probeParams: { stage: "pipe", header: "YES" },
      params: [
        { name: "server_ip", label: "Server IP", placeholder: "10.0.0.10" },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
    },

    // ANALYTICS
    {
      functionName: "call_status_stats",
      label: "Call Status Stats",
      category: "analytics",
      description: "Campaign and inbound-group call counts with hourly (00–23) distribution and per-disposition status totals.",
      probeParams: { campaigns: "---ALL---", query_date: todayIso },
      params: [
        { name: "campaigns", label: "Campaigns", placeholder: "---ALL---", defaultValue: "---ALL---", required: true },
        { name: "query_date", label: "Query Date", placeholder: todayIso, defaultValue: todayIso },
        { name: "ingroups", label: "In-Groups", placeholder: "SUPPORT_IN" },
        { name: "statuses", label: "Statuses", placeholder: "SALE-A-NA-DROP" },
      ],
      supportsAutoSync: true,
    },
    {
      functionName: "call_dispo_report",
      label: "Disposition Breakdown",
      category: "analytics",
      description: "Aggregated call disposition report with counts, percentage share, and total talk duration per status.",
      probeParams: { campaigns: "---ALL---", query_date: todayIso, end_date: todayIso, stage: "pipe", header: "YES" },
      params: [
        { name: "campaigns", label: "Campaigns", placeholder: "---ALL---", defaultValue: "---ALL---" },
        { name: "query_date", label: "Start Date", placeholder: todayIso, defaultValue: todayIso },
        { name: "end_date", label: "End Date", placeholder: todayIso, defaultValue: todayIso },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
    },
    {
      functionName: "user_group_status",
      label: "User Group Status",
      category: "analytics",
      description: "Summary of user groups showing logged-in count, in-call agents, waiting agents, paused count, and active campaigns.",
      probeParams: { user_groups: "---ALL---", stage: "pipe", header: "YES" },
      params: [
        { name: "user_groups", label: "User Groups", placeholder: "---ALL---", defaultValue: "---ALL---" },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
    },

    // REPORTS
    {
      functionName: "agent_stats_export",
      label: "Agent Performance Export",
      category: "reports",
      description: "Historical per-agent performance: calls, talk/pause/wait/dispo/dead seconds, and disposition counts.",
      probeParams: {
        datetime_start: `${todayIso} 00:00:00`,
        datetime_end: `${todayIso} 23:59:59`,
        time_format: "S",
        stage: "pipe",
        header: "YES",
      },
      params: [
        { name: "datetime_start", label: "Start Datetime", placeholder: `${todayIso} 00:00:00`, defaultValue: `${todayIso} 00:00:00`, required: true },
        { name: "datetime_end", label: "End Datetime", placeholder: `${todayIso} 23:59:59`, defaultValue: `${todayIso} 23:59:59`, required: true },
        { name: "campaign_id", label: "Campaign ID", placeholder: "SALES_US" },
        { name: "agent_user", label: "Agent User", placeholder: "1001" },
        { name: "time_format", label: "Time Format", placeholder: "S", defaultValue: "S", description: "H (hours), M (minutes), S (seconds), HF (HH:MM:SS)." },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
    },
    {
      functionName: "did_log_export",
      label: "DID Call Log Export",
      category: "reports",
      description: "Exports inbound DID routing logs with timestamps, caller ID, matched DID pattern, and routing destination.",
      probeParams: { date: todayIso, stage: "pipe", header: "YES" },
      params: [
        { name: "date", label: "Date", placeholder: todayIso, defaultValue: todayIso },
        { name: "did_pattern", label: "DID Pattern", placeholder: "18005550199" },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
    },
    {
      functionName: "recording_lookup",
      label: "Recording Lookup",
      category: "reports",
      description: "Retrieves call recording metadata, duration, and audio URLs by agent, lead ID, or date.",
      probeParams: { date: todayIso, stage: "pipe", header: "YES" },
      params: [
        { name: "date", label: "Date", placeholder: todayIso, defaultValue: todayIso },
        { name: "agent_user", label: "Agent User", placeholder: "1001" },
        { name: "lead_id", label: "Lead ID", placeholder: "482910" },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
    },

    // CONFIGURATION
    {
      functionName: "campaigns_list",
      label: "Campaigns List",
      category: "configuration",
      description: "All campaigns visible to the API user: active state, dial method, auto dial level, hopper level, and user group.",
      probeParams: { stage: "pipe", header: "YES" },
      params: [
        { name: "campaign_id", label: "Campaign ID", placeholder: "SALES_US" },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
      defaultHeaders: [
        "campaign_id", "campaign_name", "active", "dial_method", "auto_dial_level",
        "lead_order", "hopper_level", "leads_in_hopper", "active_lists", "user_group",
      ],
    },
    {
      functionName: "agent_campaigns",
      label: "Allowed Agent Campaigns",
      category: "configuration",
      description: "Lists campaigns and inbound groups an agent user is permitted to log into.",
      probeParams: { agent_user: "___PROBE___", stage: "pipe" },
      params: [
        { name: "agent_user", label: "Agent User ID", placeholder: "1001", required: true },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
      ],
      supportsAutoSync: false,
      requiresDynamicId: true,
    },
    {
      functionName: "list_info",
      label: "List Summary Info",
      category: "configuration",
      description: "Summary statistics for a dial list including total leads, dialable leads, active status, and assigned campaign.",
      probeParams: { list_id: "101", leads_counts: "Y", dialable_count: "Y", header: "YES" },
      params: [
        { name: "list_id", label: "List ID", placeholder: "101", defaultValue: "101", required: true },
        { name: "leads_counts", label: "Lead Counts", placeholder: "Y", defaultValue: "Y" },
        { name: "dialable_count", label: "Dialable Count", placeholder: "Y", defaultValue: "Y" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
    },
    {
      functionName: "did_info",
      label: "DID Configuration Info",
      category: "configuration",
      description: "Displays configured inbound DID numbers, active state, call route, and assigned in-group.",
      probeParams: { did_pattern: "ALL", stage: "pipe", header: "YES" },
      params: [
        { name: "did_pattern", label: "DID Pattern", placeholder: "18005550199", defaultValue: "ALL" },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
    },
    {
      functionName: "user_details",
      label: "User Details",
      category: "configuration",
      description: "Returns account metadata, user level, user group, active status, and API access flags for a ViciDial user.",
      probeParams: { agent_user: "___PROBE___", stage: "pipe", header: "YES" },
      params: [
        { name: "agent_user", label: "User ID", placeholder: "1001", required: true },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: false,
      requiresDynamicId: true,
    },

    // DATA
    {
      functionName: "hopper_list",
      label: "Campaign Hopper Queue",
      category: "data",
      description: "Shows queued leads currently loaded inside a campaign hopper with priority, status, phone, and GMT offset.",
      probeParams: { campaign_id: "___FIRST_CAMPAIGN___", stage: "pipe", header: "YES" },
      params: [
        { name: "campaign_id", label: "Campaign ID", placeholder: "SALES_US", required: true },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: true,
    },
    {
      functionName: "lead_all_info",
      label: "Lead Full Record Lookup",
      category: "data",
      description: "Fetches full CRM record details for a specific lead ID or phone number.",
      probeParams: { lead_id: "0", stage: "pipe", header: "YES" },
      params: [
        { name: "lead_id", label: "Lead ID", placeholder: "482910" },
        { name: "phone_number", label: "Phone Number", placeholder: "4155550142" },
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: false,
      requiresDynamicId: true,
    },
    {
      functionName: "sounds_list",
      label: "Audio Store Prompts",
      category: "data",
      description: "Lists uploaded audio prompts and IVR recordings stored on the ViciDial audio store.",
      probeParams: { stage: "pipe", header: "YES" },
      params: [
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: false,
    },
    {
      functionName: "moh_list",
      label: "Music on Hold Entries",
      category: "data",
      description: "Lists configured Music-on-Hold classes, active flags, and audio groups.",
      probeParams: { stage: "pipe", header: "YES" },
      params: [
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: false,
    },
    {
      functionName: "vm_list",
      label: "Voicemail Boxes",
      category: "data",
      description: "Lists configured voicemail mailboxes, assigned users, and message counts.",
      probeParams: { stage: "pipe", header: "YES" },
      params: [
        { name: "stage", label: "Format Stage", placeholder: "pipe", defaultValue: "pipe" },
        { name: "header", label: "Include Header", placeholder: "YES", defaultValue: "YES" },
      ],
      supportsAutoSync: false,
    },
    {
      functionName: "check_phone_number",
      label: "DNC / Phone Check",
      category: "data",
      description: "Checks whether a phone number is on DNC, FPPG, or wireless filter lists and returns timezone info.",
      probeParams: { phone_number: "0000000000" },
      params: [
        { name: "phone_number", label: "Phone Number", placeholder: "4155550142", required: true },
        { name: "campaign_id", label: "Campaign ID", placeholder: "SALES_US" },
      ],
      supportsAutoSync: false,
      requiresDynamicId: true,
    },
  ];
}

export const VICIDIAL_CATALOG: ViciFunctionSpec[] = buildCatalog();

export const CATALOG_BY_NAME = new Map<string, ViciFunctionSpec>(
  VICIDIAL_CATALOG.map((spec) => [spec.functionName, spec])
);

// Strict read-only function allowlist for safe proxy & v1 API execution
export const ALLOWED_READ_FUNCTIONS = new Set<string>([
  ...VICIDIAL_CATALOG.map((s) => s.functionName),
  "callid_info",
  "lead_field_info",
  "list_custom_fields",
  "lead_status_search",
  "did_list",
  "logged_in_agents_count",
  "agent_ingroup_info",
  "call_agent",
  "get_list_info",
  "user_status",
  "blind_monitor_check",
  "show_settings",
  "lead_callback_info",
  "callback_info",
]);

export const CATEGORY_META: Record<
  string,
  { label: string; description: string }
> = {
  system: { label: "System", description: "Version, build, clock & webserver metadata" },
  realtime: { label: "Real-Time", description: "Live floor agents, queues, phones & inbound groups" },
  analytics: { label: "Analytics", description: "Hourly call volume, statuses & disposition stats" },
  reports: { label: "Reports", description: "Agent exports, DID call logs & recordings" },
  configuration: { label: "Configuration", description: "Campaigns, lists, DIDs & user definitions" },
  data: { label: "Data & Lookup", description: "Hopper leads, CRM lookup, audio & DNC checks" },
};

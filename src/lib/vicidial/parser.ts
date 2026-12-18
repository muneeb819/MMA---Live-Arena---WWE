import type {
  AgentStatRow,
  CallStatusStatRow,
  CampaignInfo,
  CapabilityStatus,
  DispositionRow,
  InGroupStatus,
  LoggedInAgent,
  ParsedVersion,
} from "./types";

export interface ClassifiedResponse {
  kind: "ok" | "empty" | "denied" | "auth_error" | "param_required" | "unsupported" | "error";
  capabilityStatus: CapabilityStatus;
  message: string;
}

export function classifyViciResponse(rawText: string, httpStatus: number): ClassifiedResponse {
  const trimmed = rawText.trim();
  const firstLine = trimmed.split(/\r?\n/)[0]?.trim() ?? "";
  const upper = firstLine.toUpperCase();

  if (httpStatus === 401 || httpStatus === 403) {
    return {
      kind: "auth_error",
      capabilityStatus: "denied",
      message: `HTTP ${httpStatus} authentication rejected by ViciDial server.`,
    };
  }
  if (httpStatus === 404) {
    return {
      kind: "unsupported",
      capabilityStatus: "error",
      message: "HTTP 404 — non_agent_api.php endpoint not found at this path.",
    };
  }
  if (httpStatus >= 500 || httpStatus === 0) {
    return {
      kind: "error",
      capabilityStatus: "error",
      message: firstLine || `HTTP ${httpStatus} server error.`,
    };
  }
  if (!trimmed) {
    return {
      kind: "empty",
      capabilityStatus: "allowed",
      message: "Endpoint responded with empty output (0 rows).",
    };
  }

  // HTML response means wrong URL (e.g. login page or nginx error page)
  if (/^<!doctype html|^<html/i.test(trimmed)) {
    return {
      kind: "error",
      capabilityStatus: "error",
      message: "Server returned an HTML page instead of ViciDial API text. Verify the URL points to a ViciDial host.",
    };
  }

  if (upper.startsWith("ERROR:")) {
    const isLookupTargetMissing =
      upper.includes("___PROBE___") ||
      upper.startsWith("ERROR: AGENT_CAMPAIGNS USER DOES NOT EXIST") ||
      upper.startsWith("ERROR: USER_DETAILS USER DOES NOT EXIST") ||
      upper.startsWith("ERROR: AGENT_STATUS AGENT_USER") ||
      upper.startsWith("ERROR: AGENT_STATUS USER DOES NOT EXIST");

    if (isLookupTargetMissing) {
      return {
        kind: "param_required",
        capabilityStatus: "param_required",
        message: firstLine,
      };
    }

    // Global auth failure (bad user/pass or api_only_user disabled)
    if (
      upper.includes("INVALID USERNAME") ||
      upper.includes("INVALID USER") ||
      upper.includes("USER DOES NOT EXIST") ||
      upper.includes("BAD USER") ||
      upper.includes("NOT A VALID USER") ||
      upper.includes("NOT VALID USER") ||
      upper.includes("API ACCESS NOT ENABLED") ||
      upper.includes("NOT ENABLED FOR API") ||
      (upper.includes("AUTH") && upper.includes("INVALID"))
    ) {
      return {
        kind: "auth_error",
        capabilityStatus: "denied",
        message: firstLine,
      };
    }

    // Per-function permission denial
    if (
      upper.includes("DOES NOT HAVE PERMISSION") ||
      upper.includes("NOT ALLOWED") ||
      upper.includes("NO PERMISSION") ||
      upper.includes("ACCESS DENIED") ||
      upper.includes("USER LEVEL") ||
      upper.includes("INSUFFICIENT") ||
      upper.includes("API_ALLOWED_FUNCTIONS")
    ) {
      return {
        kind: "denied",
        capabilityStatus: "denied",
        message: firstLine,
      };
    }

    // Empty result returned as ERROR by ViciDial conventions
    if (
      upper.includes("NO AGENTS") ||
      upper.includes("NO RECORDS") ||
      upper.includes("NO CALLS") ||
      upper.includes("NO LOGS") ||
      upper.includes("NO LEADS IN HOPPER") ||
      upper.includes("NO RECORDINGS") ||
      upper.includes("NO RESULTS") ||
      upper.includes("NO DATA") ||
      upper.includes("NO CAMPAIGNS FOUND") ||
      upper.includes("NO IN-GROUPS") ||
      upper.includes("NO INGROUPS") ||
      upper.includes("NO PHONES") ||
      upper.includes("NO DID") ||
      upper.includes("NO SOUNDS") ||
      upper.includes("NO MOH") ||
      upper.includes("NO VOICEMAIL") ||
      upper.includes("0 RECORDS")
    ) {
      return {
        kind: "empty",
        capabilityStatus: "allowed",
        message: firstLine,
      };
    }

    // Unsupported / older ViciDial build missing function
    if (
      upper.includes("INVALID FUNCTION") ||
      upper.includes("FUNCTION NOT") ||
      upper.includes("UNKNOWN FUNCTION") ||
      upper.includes("NOT SUPPORTED")
    ) {
      return {
        kind: "unsupported",
        capabilityStatus: "unsupported",
        message: firstLine,
      };
    }

    // Missing or probe parameter — proves the user IS allowed to invoke the function!
    if (
      upper.includes("MISSING") ||
      upper.includes("REQUIRED") ||
      upper.includes("MUST SPECIFY") ||
      upper.includes("NOT FOUND") ||
      upper.includes("NOT EXIST") ||
      upper.includes("DOES NOT EXIST") ||
      upper.includes("NO LEAD_ID") ||
      upper.includes("INVALID LEAD") ||
      upper.includes("INVALID AGENT") ||
      upper.includes("AGENT_USER") ||
      upper.includes("INVALID LIST") ||
      upper.includes("INVALID CAMPAIGN") ||
      upper.includes("INVALID PHONE") ||
      upper.includes("NO CAMPAIGN")
    ) {
      return {
        kind: "param_required",
        capabilityStatus: "param_required",
        message: firstLine,
      };
    }

    return {
      kind: "error",
      capabilityStatus: "error",
      message: firstLine,
    };
  }

  return {
    kind: "ok",
    capabilityStatus: "allowed",
    message: upper.startsWith("SUCCESS:") ? firstLine : "OK",
  };
}

export function parseVersionResponse(raw: string): ParsedVersion {
  const result: ParsedVersion = {
    version: null,
    build: null,
    date: null,
    epoch: null,
    dst: null,
    tz: null,
    tzNow: null,
  };
  const line = raw.trim().split(/\r?\n/)[0] ?? "";
  const parts = line.split("|").map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const idx = part.indexOf(":");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim().toUpperCase();
    const val = part.slice(idx + 1).trim();
    if (key === "VERSION") result.version = val;
    else if (key === "BUILD") result.build = val;
    else if (key === "DATE") result.date = val;
    else if (key === "EPOCH") result.epoch = val;
    else if (key === "DST") result.dst = val;
    else if (key === "TZ") result.tz = val;
    else if (key === "TZNOW") result.tzNow = val;
  }
  return result;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  if (delimiter === ",") {
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    return cells;
  }
  const parts = line.split(delimiter).map((c) => c.trim());
  // ViciDial frequently appends a trailing delimiter
  if (parts.length > 1 && parts[parts.length - 1] === "") {
    parts.pop();
  }
  return parts;
}

function detectDelimiter(sampleLine: string): string {
  const pipes = (sampleLine.match(/\|/g) ?? []).length;
  const tabs = (sampleLine.match(/\t/g) ?? []).length;
  const commas = (sampleLine.match(/,/g) ?? []).length;
  if (pipes >= tabs && pipes >= commas && pipes > 0) return "|";
  if (tabs >= commas && tabs > 0) return "\t";
  if (commas > 0) return ",";
  return "|";
}

function normalizeHeader(h: string, idx: number): string {
  const cleaned = h
    .replace(/^["']|["']$/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || `col_${idx + 1}`;
}

export function parsePipeDelimited(
  raw: string,
  fallbackHeaders?: string[]
): { headers: string[]; rows: Record<string, string>[] } {
  const allLines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (allLines.length === 0) return { headers: [], rows: [] };

  // Strip pure ERROR lines
  if (allLines.length === 1 && allLines[0].toUpperCase().startsWith("ERROR:")) {
    return { headers: [], rows: [] };
  }

  // Handle single-line key: value | key: value format (e.g. version)
  if (
    allLines.length === 1 &&
    allLines[0].includes("|") &&
    allLines[0].split("|").filter(Boolean).every((seg) => seg.includes(":"))
  ) {
    const obj: Record<string, string> = {};
    const headers: string[] = [];
    for (const seg of allLines[0].split("|").filter(Boolean)) {
      const idx = seg.indexOf(":");
      const k = normalizeHeader(seg.slice(0, idx), headers.length);
      headers.push(k);
      obj[k] = seg.slice(idx + 1).trim();
    }
    return { headers, rows: [obj] };
  }

  // Filter leading/trailing SUCCESS/NOTICE lines when multiple data lines exist
  const lines = allLines.filter((line) => {
    const u = line.toUpperCase();
    if (allLines.length > 1 && (u.startsWith("NOTICE:") || u.startsWith("SUCCESS:"))) {
      return false;
    }
    if (u.startsWith("ERROR:")) return false;
    return true;
  });

  if (lines.length === 0) return { headers: [], rows: [] };

  // Single scalar value (e.g. calls_in_queue_count -> "4")
  if (lines.length === 1 && !/[|\t,]/.test(lines[0])) {
    return { headers: ["value"], rows: [{ value: lines[0] }] };
  }

  const delimiter = detectDelimiter(lines[0]);
  const firstCells = splitDelimitedLine(lines[0], delimiter);

  // Heuristic: does first row look like a header row?
  const looksLikeHeader =
    firstCells.length > 1 &&
    firstCells.every((c) => c === "" || /^[a-zA-Z][a-zA-Z0-9_\s\-/%#().]*$/.test(c)) &&
    firstCells.some((c) =>
      /user|id|status|campaign|name|calls|date|time|group|phone|lead|count|pct|sec|talk|active|did|server|file|list|hopper/i.test(
        c
      )
    );

  let headers: string[];
  let startIdx: number;

  if (looksLikeHeader) {
    const seen = new Map<string, number>();
    headers = firstCells.map((c, idx) => {
      const base = normalizeHeader(c, idx);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      return count === 0 ? base : `${base}_${count + 1}`;
    });
    startIdx = 1;
  } else if (fallbackHeaders && fallbackHeaders.length > 0) {
    headers = firstCells.map((_, idx) => fallbackHeaders[idx] ?? `col_${idx + 1}`);
    startIdx = 0;
  } else {
    headers = firstCells.map((_, idx) => `col_${idx + 1}`);
    startIdx = 0;
  }

  const rows: Record<string, string>[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const cells = splitDelimitedLine(lines[i], delimiter);
    if (cells.length === 0) continue;
    const row: Record<string, string> = {};
    for (let c = 0; c < Math.max(headers.length, cells.length); c++) {
      const key = headers[c] ?? `col_${c + 1}`;
      if (!headers[c]) headers.push(key);
      row[key] = cells[c] ?? "";
    }
    rows.push(row);
  }

  return { headers, rows };
}

function toNum(val: string | number | undefined | null): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (!val) return 0;
  const cleaned = String(val).replace(/[%,$\s]/g, "");
  // Handle HH:MM:SS or MM:SS duration strings
  if (/^\d+:\d{2}(:\d{2})?$/.test(cleaned)) {
    const parts = cleaned.split(":").map(Number);
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function parseLoggedInAgents(raw: string): LoggedInAgent[] {
  const { rows } = parsePipeDelimited(raw, [
    "user",
    "campaign_id",
    "session_id",
    "status",
    "lead_id",
    "caller_id",
    "calls_today",
    "full_name",
    "user_group",
    "user_sub_status",
    "status_sec",
    "comments",
    "closer_campaigns",
    "phone_login",
  ]);

  const nowEpoch = Math.floor(Date.now() / 1000);
  return rows
    .filter((r) => Boolean(r.user || r.agent_user))
    .map((r) => {
      const rawSec = r.status_sec ?? r.pause_sec ?? r.time_in_status ?? r.pause_epoch ?? r.last_state_change ?? "0";
      let statusSec = toNum(rawSec);
      // If it looks like a Unix epoch timestamp (> 1_000_000_000), convert to elapsed seconds
      if (statusSec > 1_000_000_000) {
        statusSec = Math.max(0, nowEpoch - statusSec);
      }
      return {
        user: r.user || r.agent_user || "",
        campaignId: r.campaign_id || r.campaign || "—",
        sessionId: r.session_id || r.conf_exten || "",
        status: (r.status || "READY").toUpperCase(),
        leadId: r.lead_id || "",
        callerId: r.caller_id || r.callerid || "",
        callsToday: Math.round(toNum(r.calls_today || r.calls)),
        fullName: r.full_name || r.name || r.user || "Agent",
        userGroup: r.user_group || "AGENTS",
        subStatus: (r.user_sub_status || r.sub_status || r.pause_code || "").toUpperCase(),
        statusSec: Math.round(statusSec),
        comments: r.comments || "",
        closerCampaigns: r.closer_campaigns || "",
        phoneLogin: r.phone_login || r.extension || "",
      };
    });
}

export function parseCampaignsList(raw: string): CampaignInfo[] {
  const { rows } = parsePipeDelimited(raw, [
    "campaign_id",
    "campaign_name",
    "active",
    "dial_method",
    "auto_dial_level",
    "lead_order",
    "hopper_level",
    "leads_in_hopper",
    "active_lists",
    "user_group",
  ]);
  return rows
    .filter((r) => Boolean(r.campaign_id))
    .map((r) => ({
      campaignId: r.campaign_id,
      campaignName: r.campaign_name || r.campaign_id,
      active: ["Y", "YES", "1", "TRUE", "ACTIVE"].includes((r.active || "Y").toUpperCase()),
      dialMethod: r.dial_method || "RATIO",
      dialLevel: r.auto_dial_level || r.dial_level || "1.0",
      leadOrder: r.lead_order || "DOWN",
      hopperLevel: Math.round(toNum(r.hopper_level || "100")),
      leadsInHopper: Math.round(toNum(r.leads_in_hopper || r.hopper_count || "0")),
      activeLists: Math.round(toNum(r.active_lists || r.lists_count || "0")),
      userGroup: r.user_group || "---ALL---",
      closerGroups: r.closer_campaigns || "",
    }));
}

export function parseInGroupStatus(raw: string): InGroupStatus[] {
  const { rows } = parsePipeDelimited(raw, [
    "group_id",
    "group_name",
    "calls_waiting",
    "calls_today",
    "drops_today",
    "drop_percent",
    "answers_today",
    "answer_percent",
    "avg_hold_sec",
    "agents_logged_in",
    "agents_waiting",
  ]);
  return rows
    .filter((r) => Boolean(r.group_id || r.ingroup))
    .map((r) => {
      const callsToday = Math.round(toNum(r.calls_today || r.calls));
      const dropsToday = Math.round(toNum(r.drops_today || r.drops));
      const answersToday = Math.round(toNum(r.answers_today || r.answers || Math.max(0, callsToday - dropsToday)));
      return {
        groupId: r.group_id || r.ingroup || "",
        groupName: r.group_name || r.group_id || "",
        callsWaiting: Math.round(toNum(r.calls_waiting || r.waiting)),
        callsToday,
        dropsToday,
        dropPct: callsToday > 0 ? toNum(r.drop_percent || r.drop_pct || (dropsToday / callsToday) * 100) : 0,
        answersToday,
        answerPct: callsToday > 0 ? toNum(r.answer_percent || r.answer_pct || (answersToday / callsToday) * 100) : 0,
        avgHoldSec: Math.round(toNum(r.avg_hold_sec || r.hold_sec)),
        agentsLoggedIn: Math.round(toNum(r.agents_logged_in || r.agents)),
        agentsWaiting: Math.round(toNum(r.agents_waiting || r.ready_agents)),
      };
    });
}

const SALE_CODES = new Set(["SALE", "S", "SOLD", "CLOSE", "CLOSED", "XFER", "APPT", "QUAL", "ENROLL"]);
const DROP_CODES = new Set(["DROP", "PDROP", "TIMEOT", "AFTHRS", "NANQUE", "MAXCAL"]);
const DNC_CODES = new Set(["DNC", "DNCL", "DNCC", "DO_NOT_CALL"]);
const CALLBACK_CODES = new Set(["CALLBK", "CBHOLD", "CB", "CALLBACK"]);
const NO_CONTACT_CODES = new Set(["NA", "AA", "AL", "AM", "B", "AB", "DC", "ADC", "N", "NP", "LRERR", "ERI", "PU", "SVYEXT", "VM", "LVM", "A", "BUSY", "NOANS"]);
const CONTACT_CODES = new Set(["NI", "DEC", "INT", "INFO", "COMP", "RESOLVED", "SUPP", "FOLLOW", "WRONG", "WN", "SPAN", "HANGUP", "HU", "SERV", "KEEP"]);

const STATUS_NAMES: Record<string, string> = {
  SALE: "Closed Sale",
  XFER: "Transferred",
  APPT: "Appointment Set",
  QUAL: "Qualified Lead",
  CALLBK: "Callback Scheduled",
  CBHOLD: "Callback Hold",
  NI: "Not Interested",
  INT: "Interested / Follow-Up",
  INFO: "Info Requested",
  RESOLVED: "Issue Resolved",
  COMP: "Completed",
  A: "Answering Machine",
  AA: "Machine Auto-Detected",
  AL: "Machine Left Msg",
  VM: "Voicemail",
  NA: "No Answer",
  B: "Busy Signal",
  AB: "Busy Auto",
  DC: "Disconnected",
  ADC: "Disconnected Auto",
  DROP: "Agent Not Available (Drop)",
  PDROP: "Pre-Routing Drop",
  TIMEOT: "Queue Timeout",
  DNC: "Do Not Call",
  DNCL: "DNC Local",
  WN: "Wrong Number",
  DEC: "Declined",
  N: "No Answer",
  NP: "No Pitch No Price",
  NEW: "New Lead",
  SVYHU: "Survey Hangup",
};

export function classifyStatusCode(code: string): DispositionRow["category"] {
  const u = code.toUpperCase();
  if (SALE_CODES.has(u) || u.includes("SALE") || u.includes("XFER")) return "sale";
  if (DROP_CODES.has(u) || u.includes("DROP")) return "drop";
  if (DNC_CODES.has(u) || u.includes("DNC")) return "dnc";
  if (CALLBACK_CODES.has(u) || u.includes("CALLBK") || u.includes("CB")) return "callback";
  if (NO_CONTACT_CODES.has(u)) return "no_contact";
  if (CONTACT_CODES.has(u)) return "contact";
  return "other";
}

export function getStatusLabel(code: string): string {
  return STATUS_NAMES[code.toUpperCase()] ?? code.toUpperCase();
}

export function parseCallStatusStats(raw: string): CallStatusStatRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.toUpperCase().startsWith("ERROR:"));

  const results: CallStatusStatRow[] = [];

  for (const line of lines) {
    // Format A: real ViciDial call_status_stats pipe-delimited row:
    // SALES_US|1240|00-0,01-0,...,09-140,10-185|SALE-62,NI-310,NA-420,AA-210,CALLBK-88,DROP-28,DNC-22,DC-100|
    // Or variant with key=value or colon
    const parts = splitDelimitedLine(line, "|");
    if (parts.length < 2) continue;

    // Skip header row if present
    if (/^campaign|^entity|^group_id/i.test(parts[0]) && /total|calls/i.test(parts[1] ?? "")) {
      continue;
    }

    const entityId = parts[0].trim();
    if (!entityId) continue;

    // Detect optional entity type column ("CAMPAIGN" or "INGROUP")
    let idx = 1;
    let entityType: "campaign" | "ingroup" = "campaign";
    if (parts[1] && /^(INGROUP|IN_GROUP|CAMPAIGN|INBOUND|OUTBOUND)$/i.test(parts[1])) {
      entityType = /IN/i.test(parts[1]) ? "ingroup" : "campaign";
      idx = 2;
    } else if (/(_IN$|INBOUND|SUPPORT|BILLING|QUEUE)/i.test(entityId)) {
      entityType = "ingroup";
    }

    const totalCalls = Math.round(toNum(parts[idx]));
    const hourly: Record<string, number> = {};
    const statuses: Record<string, number> = {};

    for (let p = idx + 1; p < parts.length; p++) {
      const segment = parts[p];
      if (!segment) continue;
      const tokens = segment.split(",").map((t) => t.trim()).filter(Boolean);
      for (const tok of tokens) {
        const match = tok.match(/^([A-Za-z0-9_]+)\s*[-:=]\s*(\d+)$/);
        if (!match) continue;
        const key = match[1].toUpperCase();
        const count = Number(match[2]);
        if (/^\d{1,2}$/.test(key) && Number(key) >= 0 && Number(key) <= 23) {
          const hKey = key.padStart(2, "0");
          hourly[hKey] = (hourly[hKey] ?? 0) + count;
        } else {
          statuses[key] = (statuses[key] ?? 0) + count;
        }
      }
    }

    const statusSum = Object.values(statuses).reduce((a, b) => a + b, 0);
    const effectiveTotal = totalCalls > 0 ? totalCalls : statusSum;

    let sales = 0;
    let drops = 0;
    let noContacts = 0;
    for (const [code, count] of Object.entries(statuses)) {
      const cat = classifyStatusCode(code);
      if (cat === "sale") sales += count;
      else if (cat === "drop") drops += count;
      else if (cat === "no_contact") noContacts += count;
    }
    const answered = Math.max(sales, effectiveTotal - noContacts - drops);

    results.push({
      entityId,
      entityType,
      totalCalls: effectiveTotal,
      sales,
      answered,
      drops,
      answerRate: effectiveTotal > 0 ? (answered / effectiveTotal) * 100 : 0,
      dropRate: effectiveTotal > 0 ? (drops / effectiveTotal) * 100 : 0,
      hourly,
      statuses,
    });
  }

  return results;
}

export function parseAgentStatsExport(raw: string): AgentStatRow[] {
  const { headers, rows } = parsePipeDelimited(raw, [
    "user",
    "full_name",
    "user_group",
    "calls",
    "talk",
    "pause",
    "wait",
    "dispo",
    "dead",
    "customer",
  ]);

  const knownMetaCols = new Set([
    "user", "agent_user", "full_name", "name", "user_group", "user_id",
    "calls", "total_calls", "talk", "talk_time", "talk_sec",
    "pause", "pause_time", "pause_sec", "wait", "wait_time", "wait_sec",
    "dispo", "dispo_time", "dispo_sec", "dead", "dead_time", "dead_sec",
    "customer", "customer_time", "customer_sec", "time", "total_time",
    "current_user_group", "most_recent_user_group", "campaign_id",
    "talk_avg", "pause_avg", "wait_avg", "dispo_avg", "dead_avg", "customer_avg",
    "first_login", "last_logout", "sessions", "pause_codes",
  ]);

  return rows
    .filter((r) => Boolean(r.user || r.agent_user) && !/^total$/i.test(r.user || r.full_name || ""))
    .map((r) => {
      const calls = Math.round(toNum(r.calls || r.total_calls));
      const talkSec = Math.round(toNum(r.talk || r.talk_time || r.talk_sec));
      const pauseSec = Math.round(toNum(r.pause || r.pause_time || r.pause_sec));
      const waitSec = Math.round(toNum(r.wait || r.wait_time || r.wait_sec));
      const dispoSec = Math.round(toNum(r.dispo || r.dispo_time || r.dispo_sec));
      const deadSec = Math.round(toNum(r.dead || r.dead_time || r.dead_sec));
      const customerSec = Math.round(toNum(r.customer || r.customer_time || r.customer_sec || talkSec));
      const totalSec = talkSec + pauseSec + waitSec + dispoSec;

      const statuses: Record<string, number> = {};
      let sales = 0;

      for (const h of headers) {
        if (knownMetaCols.has(h) || h.startsWith("col_")) continue;
        const val = Math.round(toNum(r[h]));
        if (val <= 0) continue;
        const code = h.toUpperCase();
        statuses[code] = val;
        if (classifyStatusCode(code) === "sale") {
          sales += val;
        }
      }

      if (sales === 0 && r.sales) {
        sales = Math.round(toNum(r.sales));
      }

      return {
        user: r.user || r.agent_user || "",
        fullName: r.full_name || r.name || r.user || "Agent",
        userGroup: r.user_group || r.current_user_group || "AGENTS",
        calls,
        talkSec,
        pauseSec,
        waitSec,
        dispoSec,
        deadSec,
        customerSec,
        totalSec,
        avgTalkSec: calls > 0 ? Math.round(talkSec / calls) : 0,
        avgHandleSec: calls > 0 ? Math.round((talkSec + dispoSec) / calls) : 0,
        sales,
        convRate: calls > 0 ? (sales / calls) * 100 : 0,
        statuses,
      };
    });
}

export function parseCallDispoReport(raw: string): DispositionRow[] {
  const { rows } = parsePipeDelimited(raw, [
    "status",
    "status_name",
    "count",
    "pct",
    "talk_sec",
    "avg_sec",
  ]);
  const parsed = rows
    .filter((r) => Boolean(r.status) && !/^total$/i.test(r.status))
    .map((r) => {
      const code = r.status.toUpperCase();
      const count = Math.round(toNum(r.count || r.calls || r.total));
      const talkSec = Math.round(toNum(r.talk_sec || r.talk_time || r.length_in_sec));
      return {
        status: code,
        statusName: r.status_name || r.description || getStatusLabel(code),
        category: classifyStatusCode(code),
        count,
        pct: toNum(r.pct || r.percent),
        talkSec,
        avgSec: count > 0 ? Math.round(toNum(r.avg_sec) || talkSec / count) : 0,
      };
    });

  const total = parsed.reduce((sum, item) => sum + item.count, 0);
  return parsed
    .map((item) => ({
      ...item,
      pct: item.pct > 0 ? item.pct : total > 0 ? (item.count / total) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? "" : String(value);
  // Neutralize CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(rows: Array<Record<string, unknown>>, orderedHeaders?: string[]): string {
  if (rows.length === 0) return "";
  const headerSet = new Set<string>(orderedHeaders ?? []);
  if (!orderedHeaders || orderedHeaders.length === 0) {
    for (const row of rows) {
      for (const k of Object.keys(row)) headerSet.add(k);
    }
  }
  const headers = Array.from(headerSet);
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h])).join(","));
  }
  return lines.join("\r\n");
}

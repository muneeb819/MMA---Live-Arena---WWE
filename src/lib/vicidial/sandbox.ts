// Realistic ViciDial 2.14-891a non_agent_api.php wire-format simulator.
// Used ONLY for connections explicitly configured with mode === 'sandbox'.

function seedHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getDateMultiplier(dateStr?: string, endStr?: string): number {
  if (!dateStr) return 1;
  const cleanStart = dateStr.split(/[+ T]/)[0];
  const cleanEnd = endStr ? endStr.split(/[+ T]/)[0] : cleanStart;
  const start = new Date(`${cleanStart}T00:00:00Z`);
  const end = new Date(`${cleanEnd}T00:00:00Z`);
  if (Number.isNaN(start.getTime())) return 1;
  const diffDays = Number.isNaN(end.getTime())
    ? 1
    : Math.max(1, Math.min(31, Math.round((end.getTime() - start.getTime()) / 86400000) + 1));
  const variance = 0.86 + ((seedHash(cleanStart) % 28) / 100);
  return diffDays === 1 ? variance : diffDays * variance * 0.94;
}

function getLiveTick(): number {
  return Math.floor(Date.now() / 15000);
}

const DENIED_IN_SANDBOX = new Set(["recording_lookup", "moh_list"]);

export function simulateVicidialResponse(
  functionName: string,
  params: Record<string, string>,
  username: string
): { httpStatus: number; body: string; latencyMs: number } {
  const fn = functionName.trim().toLowerCase();
  const latencyMs = 14 + (seedHash(`${fn}:${getLiveTick()}`) % 34);
  const now = new Date();
  const isoDate = now.toISOString().slice(0, 10);
  const isoTime = now.toISOString().slice(11, 19);
  const epoch = Math.floor(now.getTime() / 1000);
  const tick = getLiveTick();

  // Simulate authentic ViciDial per-function RBAC denial on 2 functions
  if (DENIED_IN_SANDBOX.has(fn) && username !== "superadmin") {
    return {
      httpStatus: 200,
      body: `ERROR: auth USER DOES NOT HAVE PERMISSION TO USE THIS FUNCTION|${username}|${fn}|`,
      latencyMs,
    };
  }

  switch (fn) {
    case "version":
      return {
        httpStatus: 200,
        body: `VERSION: 2.14-891a|BUILD: 250218-1642|DATE: ${isoDate} ${isoTime}|EPOCH: ${epoch}|DST: 1|TZ: -5|TZNOW: -4|`,
        latencyMs,
      };

    case "webserver":
      return {
        httpStatus: 200,
        body: [
          "server_id|server_description|server_ip|active|asterisk_version|max_vicidial_trunks|active_channels|sysload|channels_total",
          `VICI-WEB-01|Primary Web & API Gateway|198.51.100.10|Y|18.21.0|0|0|0.42|0`,
          `VICI-AST-01|US-East Dialer Node 1|198.51.100.11|Y|18.21.0|240|${64 + (tick % 19)}|1.18|${132 + (tick % 31)}`,
          `VICI-AST-02|US-East Dialer Node 2|198.51.100.12|Y|18.21.0|240|${58 + (tick % 15)}|0.96|${118 + (tick % 24)}`,
          `VICI-DB-01|Primary MariaDB Cluster|198.51.100.14|Y|18.21.0|0|0|0.74|0`,
        ].join("\n"),
        latencyMs,
      };

    case "campaigns_list": {
      const rows = [
        "campaign_id|campaign_name|active|dial_method|auto_dial_level|lead_order|hopper_level|leads_in_hopper|active_lists|user_group",
        `SALES_US|Enterprise Outbound Sales US|Y|ADAPT_TAPERED|3.2|DOWN COUNT|500|${412 + (tick % 38)}|6|SALES_TEAM`,
        `SOLAR_QA|Solar Qualification Desk|Y|RATIO|2.8|DOWN LAST NAME|400|${328 + (tick % 29)}|4|SALES_TEAM`,
        `RETENTION|Customer Retention & Renewal|Y|INBOUND_MAN|1.5|DOWN|250|${194 + (tick % 21)}|3|RETENTION`,
        `HEALTH_IN|Inbound Member Support|Y|INBOUND_MAN|1.0|DOWN|100|${46 + (tick % 12)}|2|SUPPORT`,
        `WINBACK_Q2|Lapsed Account Winback|Y|RATIO|2.4|RANDOM|300|${218 + (tick % 17)}|5|SALES_TEAM`,
        `B2B_EMEA|EMEA Outbound SaaS|N|ADAPT_AVERAGE|2.0|DOWN|200|14|2|EMEA_OPS`,
      ];
      return { httpStatus: 200, body: rows.join("\n"), latencyMs };
    }

    case "logged_in_agents": {
      const statuses = ["INCALL", "INCALL", "INCALL", "INCALL", "INCALL", "INCALL", "INCALL", "READY", "READY", "READY", "READY", "PAUSED", "PAUSED", "PAUSED", "DISPO", "DISPO", "CLOSER", "CLOSER"];
      const agents = [
        { user: "1001", name: "Elena Rostova", camp: "SALES_US", grp: "SALES_TEAM", baseCalls: 94, ext: "SIP/8001", lead: "482910", cid: "4155550142", pause: "" },
        { user: "1002", name: "Marcus Vance", camp: "SALES_US", grp: "SALES_TEAM", baseCalls: 88, ext: "SIP/8002", lead: "482918", cid: "3125550198", pause: "" },
        { user: "1003", name: "Priya Nair", camp: "SOLAR_QA", grp: "SALES_TEAM", baseCalls: 112, ext: "SIP/8003", lead: "483004", cid: "5125550164", pause: "" },
        { user: "1004", name: "Daniel Okafor", camp: "RETENTION", grp: "RETENTION", baseCalls: 67, ext: "SIP/8004", lead: "483021", cid: "6465550127", pause: "" },
        { user: "1005", name: "Hannah Lindqvist", camp: "HEALTH_IN", grp: "SUPPORT", baseCalls: 79, ext: "SIP/8005", lead: "483055", cid: "2065550183", pause: "" },
        { user: "1006", name: "Mateo Alvarez", camp: "SALES_US", grp: "SALES_TEAM", baseCalls: 83, ext: "SIP/8006", lead: "483079", cid: "3055550119", pause: "" },
        { user: "1007", name: "Chloe Beaumont", camp: "WINBACK_Q2", grp: "SALES_TEAM", baseCalls: 76, ext: "SIP/8007", lead: "483092", cid: "6175550175", pause: "" },
        { user: "1008", name: "Liam Gallagher", camp: "SOLAR_QA", grp: "SALES_TEAM", baseCalls: 91, ext: "SIP/8008", lead: "", cid: "", pause: "" },
        { user: "1009", name: "Sophia Chen", camp: "HEALTH_IN", grp: "SUPPORT", baseCalls: 84, ext: "SIP/8009", lead: "", cid: "", pause: "" },
        { user: "1010", name: "Noah Patel", camp: "RETENTION", grp: "RETENTION", baseCalls: 62, ext: "SIP/8010", lead: "", cid: "", pause: "" },
        { user: "1011", name: "Amara Mensah", camp: "WINBACK_Q2", grp: "SALES_TEAM", baseCalls: 71, ext: "SIP/8011", lead: "", cid: "", pause: "" },
        { user: "1012", name: "Lucas Meyer", camp: "SALES_US", grp: "SALES_TEAM", baseCalls: 69, ext: "SIP/8012", lead: "", cid: "", pause: "LUNCH" },
        { user: "1013", name: "Zara Al-Mansoor", camp: "SOLAR_QA", grp: "SALES_TEAM", baseCalls: 74, ext: "SIP/8013", lead: "", cid: "", pause: "BREAK" },
        { user: "1014", name: "Ethan Brooks", camp: "WINBACK_Q2", grp: "SALES_TEAM", baseCalls: 53, ext: "SIP/8014", lead: "", cid: "", pause: "COACH" },
        { user: "1015", name: "Isabella Rossi", camp: "SALES_US", grp: "SALES_TEAM", baseCalls: 97, ext: "SIP/8015", lead: "483114", cid: "4045550156", pause: "" },
        { user: "1016", name: "Kenji Takahashi", camp: "RETENTION", grp: "RETENTION", baseCalls: 65, ext: "SIP/8016", lead: "483129", cid: "4155550191", pause: "" },
        { user: "1017", name: "Olivia Bennett", camp: "HEALTH_IN", grp: "SUPPORT", baseCalls: 89, ext: "SIP/8017", lead: "483145", cid: "7205550134", pause: "" },
        { user: "1018", name: "Victor Silva", camp: "SOLAR_QA", grp: "SALES_TEAM", baseCalls: 103, ext: "SIP/8018", lead: "483160", cid: "4805550148", pause: "" },
      ];
      const header = "user|campaign_id|session_id|status|lead_id|caller_id|calls_today|full_name|user_group|user_sub_status|status_sec|comments|closer_campaigns|phone_login";
      const lines = agents.map((a, i) => {
        const st = statuses[(i + (tick % 3 === 0 ? 1 : 0)) % statuses.length];
        const statusSec = 18 + ((seedHash(`${a.user}:${st}`) + tick * 15) % (st === "PAUSED" ? 1140 : st === "INCALL" ? 410 : st === "DISPO" ? 95 : 180));
        const subStatus = st === "PAUSED" ? (a.pause || ["BREAK", "LUNCH", "COACH", "TRAIN"][i % 4]) : "";
        const calls = a.baseCalls + (tick % 5);
        const lead = st === "INCALL" || st === "DISPO" || st === "CLOSER" ? (a.lead || String(483200 + i)) : "";
        const cid = st === "INCALL" || st === "DISPO" || st === "CLOSER" ? (a.cid || `21255501${10 + i}`) : "";
        return `${a.user}|${a.camp}|86000${51 + i}|${st}|${lead}|${cid}|${calls}|${a.name}|${a.grp}|${subStatus}|${statusSec}|${st === "INCALL" ? "AUTO" : ""}|SUPPORT_IN SALES_IN|${a.ext}`;
      });
      return { httpStatus: 200, body: [header, ...lines].join("\n"), latencyMs };
    }

    case "agent_status": {
      const target = (params.agent_user || "").trim();
      if (!target || target === "___PROBE___") {
        return {
          httpStatus: 200,
          body: "ERROR: agent_status AGENT_USER NOT FOUND OR MISSING|___PROBE___|",
          latencyMs,
        };
      }
      return {
        httpStatus: 200,
        body: [
          "status|call_id|lead_id|campaign_id|calls_today|full_name|user_group|user_level|pause_code|real_time_session|ip_address|status_sec",
          `INCALL|M5141122330000482910|482910|SALES_US|94|Agent ${target}|SALES_TEAM|1||8600051|198.51.100.11|${142 + (tick % 60)}`,
        ].join("\n"),
        latencyMs,
      };
    }

    case "in_group_status": {
      const lines = [
        "group_id|group_name|calls_waiting|calls_today|drops_today|drop_percent|answers_today|answer_percent|avg_hold_sec|agents_logged_in|agents_waiting",
        `SUPPORT_IN|Member Support Tier 1|${2 + (tick % 4)}|428|9|2.1|419|97.9|24|6|2`,
        `SALES_IN|Inbound Sales Desk|${1 + (tick % 3)}|312|5|1.6|307|98.4|16|5|2`,
        `RETENTION_IN|Retention & Billing Queue|${tick % 2}|186|4|2.2|182|97.8|31|4|1`,
        `VIP_ESCALATION|VIP Escalation Line|0|74|0|0.0|74|100.0|9|3|1`,
      ];
      return { httpStatus: 200, body: lines.join("\n"), latencyMs };
    }

    case "calls_in_queue_count": {
      const total = 3 + (tick % 8);
      return {
        httpStatus: 200,
        body: `in_queue_total|support_in|sales_in|retention_in|vip_escalation\n${total}|${2 + (tick % 4)}|${1 + (tick % 3)}|${tick % 2}|0`,
        latencyMs,
      };
    }

    case "call_status_stats": {
      const mult = getDateMultiplier(params.query_date);
      const scale = (n: number) => Math.max(1, Math.round(n * mult));
      const hourCurve = [0, 0, 0, 0, 0, 0, 2, 5, 11, 14, 15, 13, 10, 12, 14, 15, 13, 9, 6, 3, 1, 0, 0, 0];
      const curveSum = hourCurve.reduce((a, b) => a + b, 0);

      const defs = [
        { id: "SALES_US", type: "CAMPAIGN", total: scale(1840), ratios: { SALE: 0.068, APPT: 0.042, XFER: 0.028, CALLBK: 0.075, NI: 0.22, INT: 0.045, AA: 0.16, NA: 0.21, B: 0.032, DC: 0.048, DROP: 0.022, DNC: 0.015, WN: 0.035 } },
        { id: "SOLAR_QA", type: "CAMPAIGN", total: scale(1460), ratios: { SALE: 0.052, APPT: 0.064, XFER: 0.031, CALLBK: 0.082, NI: 0.20, INT: 0.052, AA: 0.18, NA: 0.20, B: 0.028, DC: 0.042, DROP: 0.024, DNC: 0.018, WN: 0.027 } },
        { id: "RETENTION", type: "CAMPAIGN", total: scale(690), ratios: { SALE: 0.145, RESOLVED: 0.24, CALLBK: 0.09, NI: 0.14, INT: 0.06, AA: 0.09, NA: 0.12, B: 0.025, DC: 0.03, DROP: 0.018, DNC: 0.012, WN: 0.03 } },
        { id: "HEALTH_IN", type: "INGROUP", total: scale(540), ratios: { RESOLVED: 0.54, COMP: 0.19, XFER: 0.09, CALLBK: 0.06, INFO: 0.07, DROP: 0.021, NI: 0.029 } },
        { id: "WINBACK_Q2", type: "CAMPAIGN", total: scale(920), ratios: { SALE: 0.039, APPT: 0.035, CALLBK: 0.078, NI: 0.24, INT: 0.042, AA: 0.19, NA: 0.22, B: 0.036, DC: 0.055, DROP: 0.025, DNC: 0.02, WN: 0.02 } },
      ];

      const lines = defs.map((d) => {
        const hourly = hourCurve
          .map((w, h) => {
            const jitter = 0.9 + ((seedHash(`${d.id}:${h}:${params.query_date ?? ""}`) % 21) / 100);
            const val = w === 0 ? 0 : Math.round((d.total * (w / curveSum)) * jitter);
            return `${String(h).padStart(2, "0")}-${val}`;
          })
          .join(",");
        const statuses = Object.entries(d.ratios)
          .map(([code, r]) => `${code}-${Math.round(d.total * r)}`)
          .join(",");
        return `${d.id}|${d.type}|${d.total}|${hourly}|${statuses}|`;
      });

      return { httpStatus: 200, body: lines.join("\n"), latencyMs };
    }

    case "call_dispo_report": {
      const mult = getDateMultiplier(params.query_date, params.end_date);
      const scale = (n: number) => Math.max(1, Math.round(n * mult));
      const rows = [
        ["NA", "No Answer", scale(1042), 0],
        ["NI", "Not Interested", scale(986), scale(64090)],
        ["AA", "Machine Auto-Detected", scale(798), scale(11970)],
        ["SALE", "Closed Sale", scale(362), scale(141180)],
        ["RESOLVED", "Issue Resolved", scale(457), scale(123390)],
        ["CALLBK", "Callback Scheduled", scale(418), scale(52250)],
        ["APPT", "Appointment Set", scale(203), scale(58870)],
        ["INT", "Interested / Follow-Up", scale(239), scale(40630)],
        ["DC", "Disconnected", scale(224), 0],
        ["XFER", "Transferred", scale(145), scale(29000)],
        ["B", "Busy Signal", scale(150), 0],
        ["WN", "Wrong Number", scale(144), scale(5760)],
        ["DROP", "Agent Not Available (Drop)", scale(122), scale(488)],
        ["COMP", "Completed", scale(103), scale(22660)],
        ["DNC", "Do Not Call", scale(80), scale(3600)],
        ["INFO", "Info Requested", scale(38), scale(7220)],
      ] as const;
      const grand = rows.reduce((s, r) => s + r[2], 0);
      const header = "status|status_name|count|pct|talk_sec|avg_sec";
      const bodyRows = rows.map(
        ([st, name, cnt, talk]) =>
          `${st}|${name}|${cnt}|${((cnt / grand) * 100).toFixed(1)}|${talk}|${cnt > 0 ? Math.round(talk / cnt) : 0}`
      );
      return { httpStatus: 200, body: [header, ...bodyRows].join("\n"), latencyMs };
    }

    case "agent_stats_export": {
      const mult = getDateMultiplier(params.datetime_start, params.datetime_end);
      const s = (n: number) => Math.max(0, Math.round(n * mult));
      const header = "user|full_name|user_group|calls|talk|pause|wait|dispo|dead|customer|SALE|APPT|XFER|CALLBK|NI|RESOLVED|NA|AA|DROP|DNC";
      const data = [
        ["1001", "Elena Rostova", "SALES_TEAM", 214, 18420, 2940, 3810, 2140, 620, 17800, 24, 14, 7, 19, 48, 0, 52, 34, 4, 2],
        ["1015", "Isabella Rossi", "SALES_TEAM", 206, 17650, 3120, 3940, 1980, 540, 17110, 22, 13, 6, 17, 45, 0, 50, 33, 3, 2],
        ["1003", "Priya Nair", "SALES_TEAM", 228, 16980, 2760, 4120, 2310, 710, 16270, 19, 18, 8, 22, 51, 0, 56, 39, 5, 3],
        ["1018", "Victor Silva", "SALES_TEAM", 198, 16240, 3410, 3680, 1890, 590, 15650, 18, 12, 5, 16, 44, 0, 48, 36, 4, 2],
        ["1002", "Marcus Vance", "SALES_TEAM", 184, 15120, 3680, 4050, 1740, 660, 14460, 16, 11, 5, 15, 42, 0, 45, 31, 4, 3],
        ["1004", "Daniel Okafor", "RETENTION", 132, 19450, 2480, 3120, 2640, 410, 19040, 21, 6, 4, 14, 19, 38, 16, 11, 2, 1],
        ["1017", "Olivia Bennett", "SUPPORT", 168, 18120, 2210, 3640, 2510, 380, 17740, 8, 4, 16, 11, 9, 98, 12, 7, 3, 0],
        ["1005", "Hannah Lindqvist", "SUPPORT", 159, 17490, 2540, 3890, 2380, 420, 17070, 6, 3, 14, 10, 8, 94, 14, 8, 2, 0],
        ["1006", "Mateo Alvarez", "SALES_TEAM", 176, 14380, 3890, 4280, 1820, 730, 13650, 14, 10, 4, 14, 39, 0, 47, 32, 5, 2],
        ["1008", "Liam Gallagher", "SALES_TEAM", 191, 14920, 3520, 3960, 1940, 680, 14240, 13, 12, 6, 18, 43, 0, 49, 34, 4, 2],
        ["1009", "Sophia Chen", "SUPPORT", 152, 16840, 2390, 4110, 2190, 350, 16490, 5, 3, 13, 9, 7, 89, 15, 9, 2, 0],
        ["1010", "Noah Patel", "RETENTION", 124, 17620, 2890, 3520, 2410, 460, 17160, 17, 5, 3, 12, 18, 34, 19, 12, 3, 1],
        ["1016", "Kenji Takahashi", "RETENTION", 118, 16910, 3140, 3780, 2260, 490, 16420, 15, 4, 3, 11, 17, 32, 18, 14, 2, 2],
        ["1007", "Chloe Beaumont", "SALES_TEAM", 164, 13240, 4120, 4490, 1680, 610, 12630, 11, 8, 4, 13, 40, 0, 43, 29, 4, 3],
        ["1011", "Amara Mensah", "SALES_TEAM", 158, 12890, 3980, 4620, 1720, 640, 12250, 10, 9, 3, 12, 38, 0, 41, 31, 5, 2],
        ["1012", "Lucas Meyer", "SALES_TEAM", 149, 11960, 4680, 4210, 1590, 580, 11380, 9, 7, 3, 11, 36, 0, 40, 28, 4, 2],
        ["1013", "Zara Al-Mansoor", "SALES_TEAM", 162, 13410, 4290, 3980, 1750, 530, 12880, 12, 10, 4, 14, 37, 0, 42, 29, 4, 2],
        ["1014", "Ethan Brooks", "SALES_TEAM", 136, 10840, 5120, 4560, 1490, 690, 10150, 8, 6, 2, 10, 34, 0, 36, 26, 3, 2],
      ] as const;

      const lines = data.map((r) => [
        r[0], r[1], r[2],
        ...r.slice(3).map((n) => s(n as number)),
      ].join("|"));
      return { httpStatus: 200, body: [header, ...lines].join("\n"), latencyMs };
    }

    case "user_group_status":
      return {
        httpStatus: 200,
        body: [
          "user_group|group_name|logged_in|incall|waiting|paused|dispo|active_campaigns",
          "SALES_TEAM|Outbound Sales & Winback|11|5|3|2|1|SALES_US, SOLAR_QA, WINBACK_Q2",
          "RETENTION|Customer Retention Desk|3|1|1|0|1|RETENTION",
          "SUPPORT|Inbound Member Support|4|2|1|1|0|HEALTH_IN",
          "EMEA_OPS|EMEA Operations|0|0|0|0|0|—",
        ].join("\n"),
        latencyMs,
      };

    case "hopper_list": {
      const camp = params.campaign_id && params.campaign_id !== "___FIRST_CAMPAIGN___"
        ? params.campaign_id
        : "SALES_US";
      const rows = [
        "priority|lead_id|list_id|gmt_offset|state|status|phone_number|alt_dial|source|vendor_lead_code|user",
        `99|484102|101|-5.00|NY|CALLBK|2125550141|NONE|C|CRM-88412|1001`,
        `50|484109|101|-5.00|FL|NEW|3055550188|NONE|S|CRM-88419|`,
        `50|484114|102|-6.00|TX|NEW|5125550132|NONE|S|CRM-88424|`,
        `25|484118|102|-6.00|IL|NA|3125550174|NONE|S|CRM-88428|`,
        `25|484123|103|-7.00|CO|NEW|3035550195|NONE|S|CRM-88433|`,
        `10|484129|103|-8.00|CA|AA|4155550166|NONE|S|CRM-88439|`,
        `10|484135|101|-5.00|MA|NA|6175550120|NONE|S|CRM-88445|`,
        `0|484141|104|-8.00|WA|NEW|2065550157|NONE|S|CRM-88451|`,
        `0|484148|104|-5.00|GA|B|4045550183|NONE|S|CRM-88458|`,
        `0|484152|102|-6.00|MN|NEW|6125550114|NONE|S|CRM-88462|`,
      ];
      return { httpStatus: 200, body: `SUCCESS: hopper_list ${camp}\n${rows.join("\n")}`, latencyMs };
    }

    case "list_info": {
      const listId = params.list_id || "101";
      const all = [
        ["101", "Q2 Enterprise Inbound Leads", "SALES_US", "Y", "4820", "1640", "2026-05-01 08:15:00"],
        ["102", "Mid-Market SaaS Prospects", "SALES_US", "Y", "6240", "2910", "2026-05-01 07:40:00"],
        ["103", "Solar Residential West", "SOLAR_QA", "Y", "3910", "1480", "2026-04-30 19:22:00"],
        ["104", "Annual Renewal Cohort", "RETENTION", "Y", "1840", "620", "2026-05-01 09:00:00"],
        ["105", "Lapsed Accounts 90D", "WINBACK_Q2", "Y", "5120", "3210", "2026-04-29 14:10:00"],
      ];
      const matched = all.filter((r) => listId === "ALL" || r[0] === listId);
      const header = "list_id|list_name|campaign_id|active|leads_count|dialable_count|list_lastcalldate";
      if (matched.length === 0) {
        return { httpStatus: 200, body: `ERROR: list_info LIST DOES NOT EXIST|${listId}|`, latencyMs };
      }
      return {
        httpStatus: 200,
        body: [header, ...(listId === "101" && !params._single ? all : matched).map((r) => r.join("|"))].join("\n"),
        latencyMs,
      };
    }

    case "did_info":
      return {
        httpStatus: 200,
        body: [
          "did_id|did_pattern|did_description|did_active|did_route|group_id|user_group",
          "10|18005550199|Main Toll-Free Support|Y|IN_GROUP|SUPPORT_IN|---ALL---",
          "11|18005550144|Inbound Sales Hotline|Y|IN_GROUP|SALES_IN|SALES_TEAM",
          "12|18885550177|Billing & Retention Line|Y|IN_GROUP|RETENTION_IN|RETENTION",
          "13|18885550111|VIP Partner Direct|Y|IN_GROUP|VIP_ESCALATION|SUPPORT",
          "14|14155550100|San Francisco Local DID|Y|IN_GROUP|SALES_IN|SALES_TEAM",
        ].join("\n"),
        latencyMs,
      };

    case "did_log_export": {
      const dt = params.date || isoDate;
      return {
        httpStatus: 200,
        body: [
          "call_date|caller_id_number|did_pattern|did_route|group_id|extension|server_ip|uniqueid",
          `${dt} 14:42:18|4155550142|18005550199|IN_GROUP|SUPPORT_IN|99909*10|198.51.100.11|1746110538.412`,
          `${dt} 14:39:04|6465550188|18005550144|IN_GROUP|SALES_IN|99909*11|198.51.100.11|1746110344.409`,
          `${dt} 14:35:51|3125550163|18885550177|IN_GROUP|RETENTION_IN|99909*12|198.51.100.12|1746110151.398`,
          `${dt} 14:31:12|2065550129|18005550199|IN_GROUP|SUPPORT_IN|99909*10|198.51.100.11|1746109872.391`,
          `${dt} 14:26:47|5125550174|18005550144|IN_GROUP|SALES_IN|99909*11|198.51.100.12|1746109607.384`,
          `${dt} 14:22:09|3055550192|18885550111|IN_GROUP|VIP_ESCALATION|99909*13|198.51.100.11|1746109329.377`,
          `${dt} 14:18:33|6175550155|14155550100|IN_GROUP|SALES_IN|99909*14|198.51.100.12|1746109113.368`,
          `${dt} 14:14:02|4045550118|18005550199|IN_GROUP|SUPPORT_IN|99909*10|198.51.100.11|1746108842.361`,
          `${dt} 14:09:44|7205550146|18885550177|IN_GROUP|RETENTION_IN|99909*12|198.51.100.11|1746108584.352`,
          `${dt} 14:04:19|4805550181|18005550144|IN_GROUP|SALES_IN|99909*11|198.51.100.12|1746108259.345`,
        ].join("\n"),
        latencyMs,
      };
    }

    case "phones_status":
      return {
        httpStatus: 200,
        body: [
          "extension|protocol|server_ip|status|active_agent|conf_exten|registration",
          "8001|SIP|198.51.100.11|INUSE|1001|8600051|REGISTERED",
          "8002|SIP|198.51.100.11|INUSE|1002|8600052|REGISTERED",
          "8003|SIP|198.51.100.11|INUSE|1003|8600053|REGISTERED",
          "8004|SIP|198.51.100.11|INUSE|1004|8600054|REGISTERED",
          "8005|SIP|198.51.100.12|INUSE|1005|8600055|REGISTERED",
          "8006|SIP|198.51.100.12|INUSE|1006|8600056|REGISTERED",
          "8007|SIP|198.51.100.12|INUSE|1007|8600057|REGISTERED",
          "8008|SIP|198.51.100.11|READY|1008|8600058|REGISTERED",
          "8009|SIP|198.51.100.12|READY|1009|8600059|REGISTERED",
          "8010|SIP|198.51.100.11|READY|1010|8600060|REGISTERED",
          "8011|SIP|198.51.100.12|READY|1011|8600061|REGISTERED",
          "8012|SIP|198.51.100.11|PAUSED|1012|8600062|REGISTERED",
        ].join("\n"),
        latencyMs,
      };

    case "agent_campaigns": {
      const target = (params.agent_user || "").trim();
      if (!target || target === "___PROBE___") {
        return { httpStatus: 200, body: "ERROR: agent_campaigns USER DOES NOT EXIST|___PROBE___|", latencyMs };
      }
      return {
        httpStatus: 200,
        body: `user|allowed_campaigns|allowed_ingroups\n${target}|SALES_US SOLAR_QA WINBACK_Q2|SUPPORT_IN SALES_IN`,
        latencyMs,
      };
    }

    case "user_details": {
      const target = (params.agent_user || "").trim();
      if (!target || target === "___PROBE___") {
        return { httpStatus: 200, body: "ERROR: user_details USER DOES NOT EXIST|___PROBE___|", latencyMs };
      }
      return {
        httpStatus: 200,
        body: [
          "user|full_name|user_level|user_group|active|phone_login|api_only_user|closer_default_blended|email",
          `${target}|Elena Rostova|4|SALES_TEAM|Y|8001|0|1|elena.rostova@example.com`,
        ].join("\n"),
        latencyMs,
      };
    }

    case "lead_all_info": {
      const id = (params.lead_id || "").trim();
      const phone = (params.phone_number || "").trim();
      if ((!id || id === "0") && !phone) {
        return { httpStatus: 200, body: "ERROR: lead_all_info INVALID LEAD_ID OR MISSING PHONE_NUMBER|0|", latencyMs };
      }
      return {
        httpStatus: 200,
        body: [
          "lead_id|list_id|status|phone_number|first_name|last_name|city|state|postal_code|email|called_count|user|last_local_call_time|comments",
          `${id || "482910"}|101|CALLBK|${phone || "4155550142"}|Jordan|Mercer|San Francisco|CA|94107|j.mercer@example.com|2|1001|${isoDate} 13:14:22|Requested proposal follow-up at 3pm PT`,
        ].join("\n"),
        latencyMs,
      };
    }

    case "sounds_list":
      return {
        httpStatus: 200,
        body: [
          "filename|format|size_kb|description|active",
          "welcome_support_en|wav|312|Main Support IVR Greeting|Y",
          "recording_disclosure|wav|184|Quality Assurance Disclosure|Y",
          "after_hours_closed|wav|268|After Hours Voicemail Prompt|Y",
          "queue_hold_update|wav|142|Estimated Wait Time Message|Y",
        ].join("\n"),
        latencyMs,
      };

    case "vm_list":
      return {
        httpStatus: 200,
        body: [
          "voicemail_id|fullname|email|messages_new|messages_old|active",
          "5001|Support After-Hours|support@example.com|3|14|Y",
          "5002|Sales Inquiries|sales@example.com|1|8|Y",
          "5003|Billing Desk|billing@example.com|0|5|Y",
        ].join("\n"),
        latencyMs,
      };

    case "check_phone_number": {
      const phone = (params.phone_number || "").replace(/\D/g, "");
      if (!phone || phone === "0000000000") {
        return { httpStatus: 200, body: "ERROR: check_phone_number INVALID PHONE_NUMBER", latencyMs };
      }
      const isDnc = phone.endsWith("9999");
      return {
        httpStatus: 200,
        body: `phone_number|status|dnc_match|timezone|area_code\n${phone}|${isDnc ? "DNC_BLOCKED" : "OK"}|${isDnc ? "Y" : "N"}|-5.00|${phone.slice(0, 3)}`,
        latencyMs,
      };
    }

    default:
      return {
        httpStatus: 200,
        body: `ERROR: ${fn} INVALID FUNCTION`,
        latencyMs,
      };
  }
}

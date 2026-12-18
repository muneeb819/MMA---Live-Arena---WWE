import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { vicidialConnections } from "@/db/schema";
import { getTodayIso, isValidUuid } from "@/lib/utils";
import { buildOverviewAnalytics } from "@/lib/vicidial/client";
import { toCsv } from "@/lib/vicidial/parser";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  const [conn] = await db
    .select({ id: vicidialConnections.id, name: vicidialConnections.name })
    .from(vicidialConnections)
    .where(eq(vicidialConnections.id, id));
  if (!conn) {
    return NextResponse.json({ ok: false, error: "Connection not found." }, { status: 404 });
  }

  const url = new URL(request.url);
  const dataset = url.searchParams.get("dataset") || "agent_stats_export";
  const format = url.searchParams.get("format") === "json" ? "json" : "csv";
  const startDate = url.searchParams.get("startDate") || getTodayIso();
  const endDate = url.searchParams.get("endDate") || startDate;

  const data = await buildOverviewAnalytics(id, { startDate, endDate });

  let rows: Array<Record<string, unknown>> = [];
  switch (dataset) {
    case "agent_stats_export":
      rows = data.agentStats.map((a) => ({
        user: a.user,
        full_name: a.fullName,
        user_group: a.userGroup,
        calls: a.calls,
        sales: a.sales,
        conv_rate_pct: a.convRate.toFixed(2),
        talk_sec: a.talkSec,
        avg_talk_sec: a.avgTalkSec,
        avg_handle_sec: a.avgHandleSec,
        pause_sec: a.pauseSec,
        wait_sec: a.waitSec,
        dispo_sec: a.dispoSec,
        dead_sec: a.deadSec,
      }));
      break;
    case "call_dispo_report":
      rows = data.dispositions.map((d) => ({
        status: d.status,
        status_name: d.statusName,
        category: d.category,
        count: d.count,
        percent: d.pct.toFixed(2),
        talk_sec: d.talkSec,
        avg_sec: d.avgSec,
      }));
      break;
    case "call_status_stats":
      rows = data.overview.campaignPerformance.map((c) => ({
        campaign_id: c.campaignId,
        campaign_name: c.campaignName,
        active: c.active ? "Y" : "N",
        dial_method: c.dialMethod,
        dial_level: c.dialLevel,
        total_calls: c.totalCalls,
        answered: c.answered,
        sales: c.sales,
        drops: c.drops,
        answer_rate_pct: c.answerRate.toFixed(2),
        drop_rate_pct: c.dropRate.toFixed(2),
        conv_rate_pct: c.convRate.toFixed(2),
        active_agents: c.activeAgents,
        leads_in_hopper: c.leadsInHopper,
      }));
      break;
    case "logged_in_agents":
      rows = data.agentsLive.map((a) => ({ ...a }));
      break;
    case "in_group_status":
      rows = data.inGroups.map((g) => ({ ...g }));
      break;
    case "did_log_export":
      rows = data.didLogs.rows;
      break;
    case "campaigns_list":
      rows = data.campaigns.map((c) => ({ ...c }));
      break;
    case "hopper_list":
      rows = data.hopper.rows;
      break;
    default:
      return NextResponse.json({ ok: false, error: "Unsupported export dataset." }, { status: 400 });
  }

  const slug = conn.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const filename = `${slug}-${dataset}-${startDate}.${format}`;

  if (format === "json") {
    return new NextResponse(JSON.stringify({ dataset, startDate, endDate, count: rows.length, rows }, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  const csv = toCsv(rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

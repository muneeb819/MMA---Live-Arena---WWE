import { NextResponse } from "next/server";
import { authenticateV1Request } from "@/lib/v1-auth";
import { getTodayIso } from "@/lib/utils";
import { buildOverviewAnalytics } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateV1Request(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const type = url.searchParams.get("type") || "dispositions";
  const startDate = url.searchParams.get("startDate") || getTodayIso();
  const endDate = url.searchParams.get("endDate") || startDate;
  const refresh = url.searchParams.get("refresh") === "1";

  const data = await buildOverviewAnalytics(auth.connection.id, { startDate, endDate, refresh });

  switch (type) {
    case "dispositions":
      return NextResponse.json({ ok: true, type, startDate, endDate, count: data.dispositions.length, rows: data.dispositions });
    case "agent_stats":
      return NextResponse.json({ ok: true, type, startDate, endDate, count: data.agentStats.length, rows: data.agentStats });
    case "call_status":
      return NextResponse.json({ ok: true, type, startDate, endDate, count: data.callStats.length, rows: data.callStats });
    case "did_log":
      return NextResponse.json({ ok: true, type, startDate, endDate, count: data.didLogs.rows.length, rows: data.didLogs.rows });
    default:
      return NextResponse.json(
        { ok: false, error: "Unsupported report type. Use dispositions, agent_stats, call_status, or did_log." },
        { status: 400 }
      );
  }
}

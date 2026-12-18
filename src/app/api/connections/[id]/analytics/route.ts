import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { vicidialConnections } from "@/db/schema";
import { getTodayIso, isValidUuid } from "@/lib/utils";
import { buildOverviewAnalytics } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  const [conn] = await db
    .select({ id: vicidialConnections.id, lastSyncedAt: vicidialConnections.lastSyncedAt })
    .from(vicidialConnections)
    .where(eq(vicidialConnections.id, id));
  if (!conn) {
    return NextResponse.json({ ok: false, error: "Connection not found." }, { status: 404 });
  }

  const url = new URL(request.url);
  const startRaw = url.searchParams.get("startDate") || getTodayIso();
  const endRaw = url.searchParams.get("endDate") || startRaw;
  const campaign = url.searchParams.get("campaign") || "ALL";
  const refresh = url.searchParams.get("refresh") === "1" || url.searchParams.get("refresh") === "true";

  const startDate = DATE_RE.test(startRaw) ? startRaw : getTodayIso();
  const endDate = DATE_RE.test(endRaw) ? endRaw : startDate;

  try {
    const payload = await buildOverviewAnalytics(id, {
      startDate,
      endDate,
      campaign,
      refresh,
    });
    return NextResponse.json({ ok: true, ...payload });
  } catch (err) {
    console.error("[GET /api/connections/[id]/analytics]", err);
    return NextResponse.json(
      { ok: false, error: "Failed to compile analytics payload." },
      { status: 500 }
    );
  }
}

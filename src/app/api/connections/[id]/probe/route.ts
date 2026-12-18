import { NextResponse } from "next/server";
import { isValidUuid } from "@/lib/utils";
import { probeConnection, syncConnection, toConnectionSummary } from "@/lib/vicidial/client";
import { db } from "@/db";
import { vicidialConnections } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const syncAfter = body?.syncAfter === true;

    const probed = await probeConnection(id);
    let conn = probed.connection;

    if (syncAfter && conn.status === "connected") {
      await syncConnection(id);
      const [refreshed] = await db
        .select()
        .from(vicidialConnections)
        .where(eq(vicidialConnections.id, id));
      if (refreshed) conn = refreshed;
    }

    return NextResponse.json({
      ok: true,
      connection: toConnectionSummary(conn, probed.capabilities),
      capabilities: probed.capabilities.map((c) => ({
        ...c,
        checkedAt: c.checkedAt.toISOString(),
      })),
      summary: probed.summary,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Probe failed";
    return NextResponse.json({ ok: false, error: msg }, { status: msg === "Connection not found" ? 404 : 500 });
  }
}

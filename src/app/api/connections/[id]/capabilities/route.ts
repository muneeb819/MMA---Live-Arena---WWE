import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { connectionCapabilities, vicidialConnections } from "@/db/schema";
import { isValidUuid } from "@/lib/utils";
import { summarizeCapabilities } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  const [conn] = await db
    .select({ id: vicidialConnections.id })
    .from(vicidialConnections)
    .where(eq(vicidialConnections.id, id));
  if (!conn) {
    return NextResponse.json({ ok: false, error: "Connection not found." }, { status: 404 });
  }

  const caps = await db
    .select()
    .from(connectionCapabilities)
    .where(eq(connectionCapabilities.connectionId, id));

  return NextResponse.json({
    ok: true,
    summary: summarizeCapabilities(caps),
    capabilities: caps
      .map((c) => ({ ...c, checkedAt: c.checkedAt.toISOString() }))
      .sort((a, b) => a.category.localeCompare(b.category) || a.label.localeCompare(b.label)),
  });
}

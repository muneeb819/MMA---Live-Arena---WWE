import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { connectionCapabilities, vicidialConnections } from "@/db/schema";
import { isValidUuid } from "@/lib/utils";
import { toConnectionSummary } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  const [exists] = await db
    .select()
    .from(vicidialConnections)
    .where(eq(vicidialConnections.id, id));
  if (!exists) {
    return NextResponse.json({ ok: false, error: "Connection not found." }, { status: 404 });
  }

  await db.update(vicidialConnections).set({ isActive: false });
  const [activated] = await db
    .update(vicidialConnections)
    .set({ isActive: true, updatedAt: new Date() })
    .where(eq(vicidialConnections.id, id))
    .returning();

  const caps = await db
    .select()
    .from(connectionCapabilities)
    .where(eq(connectionCapabilities.connectionId, id));

  return NextResponse.json({
    ok: true,
    connection: toConnectionSummary(activated, caps),
  });
}

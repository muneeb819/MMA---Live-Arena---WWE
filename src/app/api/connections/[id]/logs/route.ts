import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { apiAccessLogs } from "@/db/schema";
import { isValidUuid } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  const url = new URL(request.url);
  const limitRaw = Number(url.searchParams.get("limit") || "40");
  const limit = Math.max(1, Math.min(200, Number.isFinite(limitRaw) ? limitRaw : 40));

  const logs = await db
    .select()
    .from(apiAccessLogs)
    .where(eq(apiAccessLogs.connectionId, id))
    .orderBy(desc(apiAccessLogs.createdAt))
    .limit(limit);

  return NextResponse.json({
    ok: true,
    logs: logs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  });
}

import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { connectionCapabilities } from "@/db/schema";
import { authenticateV1Request } from "@/lib/v1-auth";
import { summarizeCapabilities } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateV1Request(request);
  if (!auth.ok) return auth.response;

  const caps = await db
    .select()
    .from(connectionCapabilities)
    .where(eq(connectionCapabilities.connectionId, auth.connection.id));

  return NextResponse.json({
    ok: true,
    connectionId: auth.connection.id,
    summary: summarizeCapabilities(caps),
    capabilities: caps.map((c) => ({
      functionName: c.functionName,
      label: c.label,
      category: c.category,
      status: c.status,
      httpStatus: c.httpStatus,
      latencyMs: c.latencyMs,
      checkedAt: c.checkedAt.toISOString(),
    })),
  });
}

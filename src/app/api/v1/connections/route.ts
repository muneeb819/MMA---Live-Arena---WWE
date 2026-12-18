import { NextResponse } from "next/server";
import { authenticateV1Request } from "@/lib/v1-auth";
import { listConnectionSummaries } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateV1Request(request);
  if (!auth.ok) return auth.response;

  const all = await listConnectionSummaries();
  const filtered = auth.scopedConnectionId
    ? all.filter((c) => c.id === auth.scopedConnectionId)
    : all;

  return NextResponse.json({
    ok: true,
    count: filtered.length,
    connections: filtered,
  });
}

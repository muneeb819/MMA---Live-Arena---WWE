import { NextResponse } from "next/server";
import { authenticateV1Request } from "@/lib/v1-auth";
import { buildOverviewAnalytics } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateV1Request(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const refresh = url.searchParams.get("refresh") === "1";
  const data = await buildOverviewAnalytics(auth.connection.id, { refresh });

  return NextResponse.json({
    ok: true,
    count: data.inGroups.length,
    inGroups: data.inGroups,
  });
}

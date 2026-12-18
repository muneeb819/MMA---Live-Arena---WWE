import { NextResponse } from "next/server";
import { authenticateV1Request } from "@/lib/v1-auth";
import { getTodayIso } from "@/lib/utils";
import { buildOverviewAnalytics } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateV1Request(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const startDate = url.searchParams.get("startDate") || getTodayIso();
  const endDate = url.searchParams.get("endDate") || startDate;
  const campaign = url.searchParams.get("campaign") || "ALL";
  const refresh = url.searchParams.get("refresh") === "1" || url.searchParams.get("refresh") === "true";

  const data = await buildOverviewAnalytics(auth.connection.id, {
    startDate,
    endDate,
    campaign,
    refresh,
  });

  return NextResponse.json({
    ok: true,
    connection: {
      id: auth.connection.id,
      name: auth.connection.name,
      mode: auth.connection.mode,
      viciVersion: auth.connection.viciVersion,
    },
    overview: data.overview,
  });
}

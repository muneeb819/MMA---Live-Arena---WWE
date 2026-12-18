import { NextResponse } from "next/server";
import { authenticateV1Request } from "@/lib/v1-auth";
import { callConnectionApi, getSnapshot } from "@/lib/vicidial/client";
import { parseLoggedInAgents } from "@/lib/vicidial/parser";
import type { LoggedInAgent } from "@/lib/vicidial/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateV1Request(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const refresh = url.searchParams.get("refresh") === "1" || url.searchParams.get("refresh") === "true";

  if (refresh) {
    const res = await callConnectionApi(
      auth.connection,
      "logged_in_agents",
      { stage: "pipe", header: "YES" },
      { source: "external_v1" }
    );
    if (res.classified.kind !== "ok" && res.classified.kind !== "empty") {
      return NextResponse.json(
        { ok: false, error: res.classified.message, status: res.classified.capabilityStatus },
        { status: res.classified.kind === "denied" ? 403 : 502 }
      );
    }
    const agents = parseLoggedInAgents(res.body);
    return NextResponse.json({ ok: true, live: true, count: agents.length, agents });
  }

  const snap = await getSnapshot<LoggedInAgent[]>(auth.connection.id, "logged_in_agents", "");
  const agents = snap?.data ?? [];
  return NextResponse.json({
    ok: true,
    live: false,
    fetchedAt: snap?.fetchedAt ?? null,
    count: agents.length,
    agents,
  });
}

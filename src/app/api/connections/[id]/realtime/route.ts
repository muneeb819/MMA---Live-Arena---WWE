import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { connectionCapabilities, syncSnapshots, vicidialConnections } from "@/db/schema";
import { isValidUuid } from "@/lib/utils";
import { callConnectionApi, getSnapshot } from "@/lib/vicidial/client";
import {
  parseInGroupStatus,
  parseLoggedInAgents,
  parsePipeDelimited,
} from "@/lib/vicidial/parser";
import type { GenericTablePayload, InGroupStatus, LoggedInAgent } from "@/lib/vicidial/types";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  const [conn] = await db
    .select()
    .from(vicidialConnections)
    .where(eq(vicidialConnections.id, id));
  if (!conn) {
    return NextResponse.json({ ok: false, error: "Connection not found." }, { status: 404 });
  }

  const url = new URL(request.url);
  const refresh = url.searchParams.get("refresh") === "1" || url.searchParams.get("refresh") === "true";

  const caps = await db
    .select()
    .from(connectionCapabilities)
    .where(eq(connectionCapabilities.connectionId, id));
  const capMap = new Map(caps.map((c) => [c.functionName, c.status]));

  const canCall = (fn: string) => capMap.get(fn) === "allowed" || capMap.get(fn) === "param_required";

  let agents: LoggedInAgent[] = [];
  let inGroups: InGroupStatus[] = [];
  let phones: GenericTablePayload = { headers: [], rows: [] };
  let webserver: GenericTablePayload = { headers: [], rows: [] };
  let fetchedAt = new Date().toISOString();

  if (refresh) {
    const now = new Date();
    const upsert = async (key: string, payload: unknown, count: number) => {
      await db
        .insert(syncSnapshots)
        .values({
          connectionId: id,
          dataKey: key,
          queryParams: "",
          payloadJson: payload as Record<string, unknown>,
          recordCount: count,
          fetchedAt: now,
        })
        .onConflictDoUpdate({
          target: [syncSnapshots.connectionId, syncSnapshots.dataKey, syncSnapshots.queryParams],
          set: { payloadJson: payload as Record<string, unknown>, recordCount: count, fetchedAt: now },
        });
    };

    await Promise.all([
      canCall("logged_in_agents")
        ? callConnectionApi(conn, "logged_in_agents", { stage: "pipe", header: "YES" }, { source: "dashboard", log: false }).then(async (r) => {
            if (r.classified.kind === "ok" || r.classified.kind === "empty") {
              agents = parseLoggedInAgents(r.body);
              await upsert("logged_in_agents", agents, agents.length);
            }
          })
        : Promise.resolve(),
      canCall("in_group_status")
        ? callConnectionApi(conn, "in_group_status", { stage: "pipe", header: "YES" }, { source: "dashboard", log: false }).then(async (r) => {
            if (r.classified.kind === "ok" || r.classified.kind === "empty") {
              inGroups = parseInGroupStatus(r.body);
              await upsert("in_group_status", inGroups, inGroups.length);
            }
          })
        : Promise.resolve(),
      canCall("phones_status")
        ? callConnectionApi(conn, "phones_status", { stage: "pipe", header: "YES" }, { source: "dashboard", log: false }).then(async (r) => {
            if (r.classified.kind === "ok" || r.classified.kind === "empty") {
              phones = parsePipeDelimited(r.body);
              await upsert("phones_status", phones, phones.rows.length);
            }
          })
        : Promise.resolve(),
      canCall("webserver")
        ? callConnectionApi(conn, "webserver", {}, { source: "dashboard", log: false }).then(async (r) => {
            if (r.classified.kind === "ok" || r.classified.kind === "empty") {
              webserver = parsePipeDelimited(r.body);
              await upsert("webserver", webserver, webserver.rows.length);
            }
          })
        : Promise.resolve(),
    ]);
    fetchedAt = now.toISOString();
  } else {
    const [aSnap, gSnap, pSnap, wSnap] = await Promise.all([
      getSnapshot<LoggedInAgent[]>(id, "logged_in_agents", ""),
      getSnapshot<InGroupStatus[]>(id, "in_group_status", ""),
      getSnapshot<GenericTablePayload>(id, "phones_status", ""),
      getSnapshot<GenericTablePayload>(id, "webserver", ""),
    ]);
    agents = aSnap?.data ?? [];
    inGroups = gSnap?.data ?? [];
    phones = pSnap?.data ?? { headers: [], rows: [] };
    webserver = wSnap?.data ?? { headers: [], rows: [] };
    fetchedAt = aSnap?.fetchedAt ?? conn.lastSyncedAt?.toISOString() ?? fetchedAt;
  }

  return NextResponse.json({
    ok: true,
    fetchedAt,
    agents,
    inGroups,
    phones,
    webserver,
    permissions: {
      logged_in_agents: capMap.get("logged_in_agents") ?? "missing",
      in_group_status: capMap.get("in_group_status") ?? "missing",
      phones_status: capMap.get("phones_status") ?? "missing",
      webserver: capMap.get("webserver") ?? "missing",
    },
  });
}

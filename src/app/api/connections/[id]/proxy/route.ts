import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { vicidialConnections } from "@/db/schema";
import { isValidUuid } from "@/lib/utils";
import { ALLOWED_READ_FUNCTIONS } from "@/lib/vicidial/catalog";
import { callConnectionApi, parseFunctionResponse } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

const proxySchema = z.object({
  functionName: z.string().trim().min(1).max(80).regex(/^[a-zA-Z0-9_]+$/),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional().default({}),
});

export async function POST(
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

  const body = await request.json().catch(() => null);
  const parsed = proxySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid function name or parameters." },
      { status: 400 }
    );
  }

  const fn = parsed.data.functionName.toLowerCase();
  if (!ALLOWED_READ_FUNCTIONS.has(fn)) {
    return NextResponse.json(
      {
        ok: false,
        error: `Function "${fn}" is blocked by ViciPulse read-only safety policy. Only analytics, reporting, status, and lookup non_agent_api functions are permitted.`,
      },
      { status: 403 }
    );
  }

  const stringParams: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed.data.params)) {
    if (!/^[a-zA-Z0-9_]+$/.test(k)) continue;
    stringParams[k] = String(v);
  }

  const res = await callConnectionApi(conn, fn, stringParams, {
    source: "proxy_api",
    timeoutMs: 15000,
  });

  const parsedPayload =
    res.classified.kind === "ok" || res.classified.kind === "empty"
      ? parseFunctionResponse(fn, res.body)
      : { headers: [], rows: [], structured: null };

  return NextResponse.json({
    ok: res.classified.kind === "ok" || res.classified.kind === "empty",
    functionName: fn,
    classification: res.classified.kind,
    capabilityStatus: res.classified.capabilityStatus,
    message: res.classified.message,
    httpStatus: res.httpStatus,
    latencyMs: res.latencyMs,
    rowCount: parsedPayload.rows.length,
    headers: parsedPayload.headers,
    rows: parsedPayload.rows,
    structured: parsedPayload.structured,
    raw: res.body,
  });
}

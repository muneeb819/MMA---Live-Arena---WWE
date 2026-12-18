import { NextResponse } from "next/server";
import { authenticateV1Request } from "@/lib/v1-auth";
import { ALLOWED_READ_FUNCTIONS } from "@/lib/vicidial/catalog";
import { callConnectionApi, parseFunctionResponse } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await authenticateV1Request(request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const fn = (url.searchParams.get("function") || "").trim().toLowerCase();
  if (!fn || !/^[a-z0-9_]+$/.test(fn)) {
    return NextResponse.json(
      { ok: false, error: "Query parameter `function` is required (e.g. ?function=campaigns_list)." },
      { status: 400 }
    );
  }
  if (!ALLOWED_READ_FUNCTIONS.has(fn)) {
    return NextResponse.json(
      { ok: false, error: `Function "${fn}" is blocked by ViciPulse read-only safety policy.` },
      { status: 403 }
    );
  }

  const params: Record<string, string> = {};
  for (const [k, v] of url.searchParams.entries()) {
    if (["function", "connectionid", "user", "pass", "source"].includes(k.toLowerCase())) continue;
    if (!/^[a-zA-Z0-9_]+$/.test(k)) continue;
    params[k] = v;
  }

  const res = await callConnectionApi(auth.connection, fn, params, {
    source: "external_v1",
    timeoutMs: 15000,
  });

  const parsed =
    res.classified.kind === "ok" || res.classified.kind === "empty"
      ? parseFunctionResponse(fn, res.body)
      : { headers: [], rows: [], structured: null };

  return NextResponse.json(
    {
      ok: res.classified.kind === "ok" || res.classified.kind === "empty",
      functionName: fn,
      classification: res.classified.kind,
      message: res.classified.message,
      httpStatus: res.httpStatus,
      latencyMs: res.latencyMs,
      rowCount: parsed.rows.length,
      data: parsed.structured,
      rows: parsed.rows,
      raw: res.body,
    },
    {
      status:
        res.classified.kind === "denied" || res.classified.kind === "auth_error"
          ? 403
          : res.httpStatus === 0
            ? 502
            : 200,
    }
  );
}

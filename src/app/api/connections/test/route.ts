import { NextResponse } from "next/server";
import { z } from "zod";
import { normalizeAndValidateVicidialUrl } from "@/lib/url-validator";
import { invokeRawVicidial } from "@/lib/vicidial/client";
import { parseVersionResponse } from "@/lib/vicidial/parser";

export const dynamic = "force-dynamic";

const testSchema = z.object({
  baseUrl: z.string().trim().min(3),
  username: z.string().trim().min(1),
  password: z.string().min(1),
  sourceTag: z.string().trim().max(40).optional().default("ViciPulse"),
  mode: z.enum(["live", "sandbox"]).optional().default("live"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = testSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid test payload." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    let normalized;
    try {
      normalized = normalizeAndValidateVicidialUrl(input.baseUrl, {
        isSandbox: input.mode === "sandbox",
      });
    } catch (err) {
      return NextResponse.json(
        { ok: false, error: err instanceof Error ? err.message : "Invalid URL." },
        { status: 400 }
      );
    }

    const versionRes = await invokeRawVicidial({
      baseUrl: normalized.baseUrl,
      apiPath: normalized.apiPath,
      username: input.username,
      password: input.password,
      sourceTag: input.sourceTag || "ViciPulse",
      mode: input.mode,
      functionName: "version",
      timeoutMs: 10000,
    });

    if (
      versionRes.networkError ||
      versionRes.httpStatus === 0 ||
      versionRes.httpStatus === 404 ||
      versionRes.httpStatus >= 500 ||
      versionRes.classified.kind === "error" ||
      versionRes.classified.kind === "auth_error"
    ) {
      return NextResponse.json({
        ok: false,
        status: versionRes.classified.kind === "auth_error" ? "auth_error" : "unreachable",
        httpStatus: versionRes.httpStatus,
        latencyMs: versionRes.latencyMs,
        endpoint: normalized.fullEndpoint,
        message: versionRes.classified.message,
      });
    }

    // Verify credentials against a function that checks auth (since some ViciDial builds leave `version` public)
    const authProbe = await invokeRawVicidial({
      baseUrl: normalized.baseUrl,
      apiPath: normalized.apiPath,
      username: input.username,
      password: input.password,
      sourceTag: input.sourceTag || "ViciPulse",
      mode: input.mode,
      functionName: "campaigns_list",
      params: { stage: "pipe", header: "YES" },
      timeoutMs: 10000,
    });

    const versionInfo = parseVersionResponse(versionRes.body);
    if (authProbe.classified.kind === "auth_error") {
      return NextResponse.json({
        ok: false,
        status: "auth_error",
        httpStatus: authProbe.httpStatus,
        latencyMs: authProbe.latencyMs,
        endpoint: normalized.fullEndpoint,
        version: versionInfo,
        message: authProbe.classified.message,
      });
    }

    return NextResponse.json({
      ok: true,
      status: "connected",
      httpStatus: versionRes.httpStatus,
      latencyMs: versionRes.latencyMs,
      endpoint: normalized.fullEndpoint,
      version: versionInfo,
      message:
        authProbe.classified.kind === "denied"
          ? "Server reached & user authenticated (note: campaigns_list is restricted; full discovery will detect all allowed endpoints)."
          : "Server reached, credentials accepted, and Non-Agent API is responding.",
    });
  } catch (err) {
    console.error("[POST /api/connections/test]", err);
    return NextResponse.json(
      { ok: false, error: "Unexpected error while testing ViciDial connection." },
      { status: 500 }
    );
  }
}

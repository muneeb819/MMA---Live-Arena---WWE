import { NextResponse } from "next/server";
import { z } from "zod";
import { isValidUuid } from "@/lib/utils";
import { syncConnection } from "@/lib/vicidial/client";

export const dynamic = "force-dynamic";

const syncSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  campaign: z.string().max(60).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid connection ID." }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = syncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid sync date range." }, { status: 400 });
  }

  try {
    const result = await syncConnection(id, parsed.data);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Sync failed";
    return NextResponse.json({ ok: false, error: msg }, { status: msg === "Connection not found" ? 404 : 500 });
  }
}

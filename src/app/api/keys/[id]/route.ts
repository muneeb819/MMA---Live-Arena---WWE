import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { gatewayApiKeys } from "@/db/schema";
import { isValidUuid } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid key ID." }, { status: 400 });
  }

  const [deleted] = await db
    .delete(gatewayApiKeys)
    .where(eq(gatewayApiKeys.id, id))
    .returning();

  if (!deleted) {
    return NextResponse.json({ ok: false, error: "API key not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, deletedId: id });
}

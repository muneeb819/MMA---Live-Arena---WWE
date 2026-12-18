import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { wallboardSoundPacks } from "@/db/schema";
import { isValidUuid } from "@/lib/utils";

export const dynamic = "force-dynamic";

const urlField = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Must be a direct http(s) audio link");

const patchSchema = z.object({
  soundId: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-zA-Z0-9_-]+$/, "Sound ID may only contain letters, numbers, - and _")
    .optional(),
  name: z.string().trim().min(2).max(80).optional(),
  displayStyle: z.enum(["wwe", "stadium", "neon", "royal", "wave"]).optional(),
  musicUrl: urlField.optional(),
  sfxUrl: urlField.optional(),
  voiceMode: z.enum(["browser", "api", "none"]).optional(),
  apiProvider: z.enum(["elevenlabs", "openai"]).optional(),
  apiVoiceId: z.string().trim().max(120).optional(),
  voiceName: z.string().trim().max(160).optional(),
  rate: z.number().min(0.5).max(2).optional(),
  pitch: z.number().min(0).max(2).optional(),
  volume: z.number().min(0).max(1).optional(),
  script: z.string().trim().max(600).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid pack ID." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid update." },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(wallboardSoundPacks)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(wallboardSoundPacks.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ ok: false, error: "Sound pack not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, id: updated.id });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ ok: false, error: "Invalid pack ID." }, { status: 400 });
  }

  const [deleted] = await db
    .delete(wallboardSoundPacks)
    .where(eq(wallboardSoundPacks.id, id))
    .returning();

  if (!deleted) {
    return NextResponse.json({ ok: false, error: "Sound pack not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, deletedId: id });
}

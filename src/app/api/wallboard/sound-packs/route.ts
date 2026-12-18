import { NextResponse } from "next/server";
import { z } from "zod";
import { asc, desc, eq, or, isNull } from "drizzle-orm";
import { db } from "@/db";
import { vicidialConnections, wallboardSoundPacks } from "@/db/schema";
import { isValidUuid } from "@/lib/utils";
import type { SoundPack } from "@/components/wallboard/types";

export const dynamic = "force-dynamic";

const urlField = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Must be a direct http(s) audio link");

const soundPackSchema = z.object({
  connectionId: z.string().uuid().nullable().optional(),
  soundId: z
    .string()
    .trim()
    .min(2, "Sound ID must be at least 2 characters")
    .max(60)
    .regex(/^[a-zA-Z0-9_-]+$/, "Sound ID may only contain letters, numbers, - and _"),
  name: z.string().trim().min(2, "Name is required").max(80),
  displayStyle: z.enum(["wwe", "stadium", "neon", "royal", "wave"]).default("wwe"),
  musicUrl: urlField.default(""),
  sfxUrl: urlField.default(""),
  voiceMode: z.enum(["browser", "api", "none"]).default("browser"),
  apiProvider: z.enum(["elevenlabs", "openai"]).default("elevenlabs"),
  apiVoiceId: z.string().trim().max(120).default(""),
  voiceName: z.string().trim().max(160).default(""),
  rate: z.number().min(0.5).max(2).default(1),
  pitch: z.number().min(0).max(2).default(1),
  volume: z.number().min(0).max(1).default(1),
  script: z.string().trim().max(600).default(""),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

function toClient(row: typeof wallboardSoundPacks.$inferSelect): SoundPack {
  return {
    id: row.id,
    connectionId: row.connectionId,
    soundId: row.soundId,
    name: row.name,
    displayStyle: (["wwe", "stadium", "neon", "royal", "wave"].includes(row.displayStyle)
      ? row.displayStyle
      : "wwe") as SoundPack["displayStyle"],
    musicUrl: row.musicUrl,
    sfxUrl: row.sfxUrl,
    voiceMode: (["browser", "api", "none"].includes(row.voiceMode)
      ? row.voiceMode
      : "browser") as SoundPack["voiceMode"],
    apiProvider: (["elevenlabs", "openai"].includes(row.apiProvider)
      ? row.apiProvider
      : "elevenlabs") as SoundPack["apiProvider"],
    apiVoiceId: row.apiVoiceId,
    voiceName: row.voiceName,
    rate: row.rate,
    pitch: row.pitch,
    volume: row.volume,
    script: row.script,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
  };
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const connectionId = url.searchParams.get("connectionId");

    let rows;
    if (connectionId && isValidUuid(connectionId)) {
      rows = await db
        .select()
        .from(wallboardSoundPacks)
        .where(
          or(
            eq(wallboardSoundPacks.connectionId, connectionId),
            isNull(wallboardSoundPacks.connectionId)
          )
        )
        .orderBy(asc(wallboardSoundPacks.sortOrder), desc(wallboardSoundPacks.createdAt));
    } else {
      rows = await db
        .select()
        .from(wallboardSoundPacks)
        .orderBy(asc(wallboardSoundPacks.sortOrder), desc(wallboardSoundPacks.createdAt));
    }

    return NextResponse.json({
      ok: true,
      packs: rows.map(toClient),
      providers: {
        elevenlabs: Boolean(process.env.ELEVENLABS_API_KEY),
        openai: Boolean(process.env.OPENAI_API_KEY),
      },
    });
  } catch (err) {
    console.error("[GET /api/wallboard/sound-packs]", err);
    return NextResponse.json({ ok: false, error: "Failed to load sound packs." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = soundPackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid sound pack." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.connectionId) {
      const [conn] = await db
        .select({ id: vicidialConnections.id })
        .from(vicidialConnections)
        .where(eq(vicidialConnections.id, input.connectionId));
      if (!conn) {
        return NextResponse.json({ ok: false, error: "Connection not found." }, { status: 404 });
      }
    }

    const [created] = await db
      .insert(wallboardSoundPacks)
      .values({
        connectionId: input.connectionId ?? null,
        soundId: input.soundId,
        name: input.name,
        displayStyle: input.displayStyle,
        musicUrl: input.musicUrl,
        sfxUrl: input.sfxUrl,
        voiceMode: input.voiceMode,
        apiProvider: input.apiProvider,
        apiVoiceId: input.apiVoiceId,
        voiceName: input.voiceName,
        rate: input.rate,
        pitch: input.pitch,
        volume: input.volume,
        script: input.script,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      })
      .returning();

    return NextResponse.json({ ok: true, pack: toClient(created) }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/wallboard/sound-packs]", err);
    return NextResponse.json({ ok: false, error: "Failed to create sound pack." }, { status: 500 });
  }
}

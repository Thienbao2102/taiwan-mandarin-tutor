import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, getAuthenticatedUserId } from "@/lib/supabase/server";

/**
 * GET /api/sync/state
 * Loads the authenticated learner's profile, memories, flashcards, and recent sessions from Supabase.
 */
export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }

  try {
    const [profileRes, memoriesRes, flashcardsRes, sessionsRes] = await Promise.all([
      supabase
        .from("learner_profiles")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("learner_memories")
        .select("id, memory_type, content, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("flashcards")
        .select("*")
        .eq("user_id", userId)
        .order("next_review_at", { ascending: true })
        .limit(100),
      supabase
        .from("chat_sessions")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(12),
    ]);

    return NextResponse.json({
      authenticated: true,
      userId,
      schemaReady: !profileRes.error,
      schemaError: profileRes.error?.message ?? null,
      profile: profileRes.data ?? null,
      memories: memoriesRes.data ?? [],
      flashcards: flashcardsRes.data ?? [],
      sessions: sessionsRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json({
      authenticated: true,
      userId,
      schemaReady: false,
      schemaError: err instanceof Error ? err.message : "Database unavailable",
    });
  }
}

const SyncActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("upsert_profile"),
    profile: z.object({
      displayName: z.string(),
      tocflLevel: z.enum(["beginner", "intermediate", "advanced"]),
      phoneticMode: z.enum(["pinyin", "zhuyin", "none"]),
      voiceAccent: z.enum(["zh-TW", "zh-CN"]),
      voiceSpeed: z.number(),
      autoTranslate: z.boolean(),
      dailyGoalMinutes: z.number(),
      streakDays: z.number(),
      xpPoints: z.number(),
    }),
  }),
  z.object({
    action: z.literal("upsert_flashcard"),
    card: z.object({
      hanzi: z.string().min(1),
      pinyin: z.string(),
      zhuyin: z.string().default(""),
      meaningVi: z.string(),
      exampleSentence: z.string().optional(),
      easeFactor: z.number().default(2.5),
      intervalDays: z.number().int().default(0),
      repetitions: z.number().int().default(0),
      nextReviewAt: z.string(),
    }),
  }),
  z.object({
    action: z.literal("add_memory"),
    memoryType: z.enum(["fact", "weakness", "preference", "session_summary"]),
    content: z.string().min(1).max(1000),
  }),
  z.object({
    action: z.literal("save_session_summary"),
    scenarioId: z.string(),
    title: z.string(),
    tocflLevel: z.enum(["beginner", "intermediate", "advanced"]),
    summaryVi: z.string(),
    summaryTraditional: z.string(),
    nextSessionHook: z.string(),
    missionsCompleted: z.array(z.string()),
    turnCount: z.number().int(),
  }),
]);

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ synced: false, reason: "unauthenticated" }, { status: 200 });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ synced: false, reason: "not_configured" }, { status: 200 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = SyncActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid sync payload" }, { status: 400 });
  }

  const payload = parsed.data;

  try {
    if (payload.action === "upsert_profile") {
      const p = payload.profile;
      const { error } = await supabase.from("learner_profiles").upsert(
        {
          user_id: userId,
          display_name: p.displayName,
          tocfl_level: p.tocflLevel,
          phonetic_mode: p.phoneticMode,
          voice_accent: p.voiceAccent,
          voice_speed: p.voiceSpeed,
          auto_translate: p.autoTranslate,
          daily_goal_minutes: p.dailyGoalMinutes,
          streak_days: p.streakDays,
          xp_points: p.xpPoints,
        },
        { onConflict: "user_id" }
      );
      if (error) return NextResponse.json({ synced: false, error: error.message });
      return NextResponse.json({ synced: true });
    }

    if (payload.action === "upsert_flashcard") {
      const c = payload.card;
      const { error } = await supabase.from("flashcards").upsert(
        {
          user_id: userId,
          hanzi: c.hanzi,
          pinyin: c.pinyin,
          zhuyin: c.zhuyin,
          meaning_vi: c.meaningVi,
          example_sentence: c.exampleSentence ?? null,
          ease_factor: c.easeFactor,
          interval_days: c.intervalDays,
          repetitions: c.repetitions,
          next_review_at: c.nextReviewAt,
        },
        { onConflict: "user_id,hanzi" }
      );
      if (error) return NextResponse.json({ synced: false, error: error.message });
      return NextResponse.json({ synced: true });
    }

    if (payload.action === "add_memory") {
      const { error } = await supabase.from("learner_memories").insert({
        user_id: userId,
        memory_type: payload.memoryType,
        content: payload.content,
      });
      if (error) return NextResponse.json({ synced: false, error: error.message });
      return NextResponse.json({ synced: true });
    }

    if (payload.action === "save_session_summary") {
      const { error } = await supabase.from("chat_sessions").insert({
        user_id: userId,
        scenario_id: payload.scenarioId,
        title: payload.title,
        tocfl_level: payload.tocflLevel,
        summary_vi: payload.summaryVi,
        summary_traditional: payload.summaryTraditional,
        next_session_hook: payload.nextSessionHook,
        missions_completed: payload.missionsCompleted,
        turn_count: payload.turnCount,
      });
      if (error) return NextResponse.json({ synced: false, error: error.message });
      return NextResponse.json({ synced: true });
    }
  } catch (err) {
    return NextResponse.json({
      synced: false,
      error: err instanceof Error ? err.message : "Sync failed",
    });
  }

  return NextResponse.json({ synced: false });
}

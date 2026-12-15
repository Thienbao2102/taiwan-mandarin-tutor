import { NextResponse } from "next/server";
import { z } from "zod";
import { createOmniRouteClient, extractJsonObject } from "@/lib/omniroute/client";
import { enforceTaiwanTraditional } from "@/lib/chinese/taiwan-guard";
import { getScenarioById } from "@/lib/tutor/scenarios";
import { buildSessionSummaryPrompt } from "@/lib/tutor/prompts";
import type { SessionSummary } from "@/types/tutor";

const SummaryRequestSchema = z.object({
  scenarioId: z.string().min(1),
  transcript: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })
    )
    .min(1),
});

const SummaryOutputSchema = z.object({
  summaryVi: z.string().min(1),
  summaryTraditional: z.string().min(1),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  nextSessionHook: z.string().min(1),
  suggestedFlashcards: z
    .array(
      z.object({
        hanzi: z.string().min(1),
        meaningVi: z.string().min(1),
        exampleSentence: z.string().default(""),
      })
    )
    .default([]),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON không hợp lệ." }, { status: 400 });
  }

  const parsed = SummaryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Thiếu lịch sử hội thoại." }, { status: 400 });
  }

  const { scenarioId, transcript } = parsed.data;
  const scenario = getScenarioById(scenarioId);
  const omni = createOmniRouteClient();

  const fallbackSummary: SessionSummary = {
    summaryVi: `Bạn vừa hoàn thành phiên luyện hội thoại "${scenario.titleVi}" với ${transcript.length} lượt trao đổi cùng Tiểu Mỹ.`,
    summaryTraditional: enforceTaiwanTraditional(
      `我們剛剛一起練習了「${scenario.titleTraditional}」，互動很順暢喔！`
    ),
    strengths: [
      "Giữ mạch trò chuyện tự nhiên và chủ động phản hồi bằng tiếng Trung Phồn thể.",
    ],
    weaknesses: [
      "Ôn lại các từ vựng đặc trưng Đài Loan vừa gặp và luyện đọc thành tiếng theo tốc độ 0.9x.",
    ],
    nextSessionHook: enforceTaiwanTraditional(
      `昨天我們聊了「${scenario.titleTraditional}」，你今天準備好繼續練習更深入的對話了嗎？`
    ),
    suggestedFlashcards: scenario.starterVocab.map((v) => ({
      hanzi: v.hanzi,
      meaningVi: v.meaningVi,
      exampleSentence: scenario.openingTraditional,
    })),
  };

  if (!omni) {
    return NextResponse.json({ summary: fallbackSummary, demoMode: true });
  }

  try {
    const completion = await omni.client.chat.completions.create({
      model: omni.config.model,
      max_tokens: 600,
      messages: [
        {
          role: "system",
          content:
            "Return strictly valid JSON summarizing this Taiwan Traditional Chinese session.",
        },
        {
          role: "user",
          content: buildSessionSummaryPrompt({ scenario, transcript }),
        },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content ?? "";
    const validated = SummaryOutputSchema.safeParse(extractJsonObject(raw));
    if (!validated.success) {
      return NextResponse.json({ summary: fallbackSummary, demoMode: false });
    }

    const d = validated.data;
    const summary: SessionSummary = {
      summaryVi: d.summaryVi,
      summaryTraditional: enforceTaiwanTraditional(d.summaryTraditional),
      strengths: d.strengths.slice(0, 3),
      weaknesses: d.weaknesses.slice(0, 3),
      nextSessionHook: enforceTaiwanTraditional(d.nextSessionHook),
      suggestedFlashcards: d.suggestedFlashcards.slice(0, 4).map((f) => ({
        hanzi: enforceTaiwanTraditional(f.hanzi),
        meaningVi: f.meaningVi,
        exampleSentence: enforceTaiwanTraditional(f.exampleSentence),
      })),
    };

    return NextResponse.json({ summary, demoMode: false });
  } catch {
    return NextResponse.json({ summary: fallbackSummary, demoMode: false });
  }
}

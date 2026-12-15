import { NextResponse } from "next/server";
import { z } from "zod";
import { createOmniRouteClient, extractJsonObject } from "@/lib/omniroute/client";
import { enforceTaiwanTraditional } from "@/lib/chinese/taiwan-guard";
import { getScenarioById } from "@/lib/tutor/scenarios";
import { buildAnalyzerPrompt } from "@/lib/tutor/prompts";
import type { GrammarFeedback } from "@/types/tutor";

const AnalyzeRequestSchema = z.object({
  scenarioId: z.string().min(1),
  tocflLevel: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  learnerMessage: z.string().min(1).max(2000),
  recentHistory: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })
    )
    .default([]),
});

const FeedbackOutputSchema = z.object({
  isNatural: z.boolean().default(true),
  score: z.number().min(1).max(100).default(82),
  correctedTraditional: z.string().default(""),
  taiwanNaturalAlternative: z.string().default(""),
  explanationVi: z.string().default(""),
  grammarTip: z.string().default(""),
  implicitIntentNote: z.string().optional().default(""),
  extractedVocab: z
    .array(
      z.object({
        hanzi: z.string().min(1),
        meaningVi: z.string().min(1),
        example: z.string().optional(),
      })
    )
    .default([]),
  completedMissionIds: z.array(z.string()).default([]),
});

function buildDemoFeedback(
  scenarioId: string,
  learnerMessage: string
): GrammarFeedback {
  const normalized = enforceTaiwanTraditional(learnerMessage);
  const scenario = getScenarioById(scenarioId);
  const firstMission = scenario.missions[0]?.id;

  return {
    isNatural: true,
    score: 86,
    correctedTraditional: normalized,
    taiwanNaturalAlternative: `${normalized.replace(/[。!！?？]+$/, "")}喔！`,
    explanationVi:
      "Chế độ xem trước (chưa nạp OMNIROUTE_API_KEY): Câu của bạn đã truyền đạt đúng ý. Khi nối OmniRoute API Key, Tiểu Mỹ sẽ chấm chi tiết ngữ pháp và sắc thái Đài Loan cho từng câu.",
    grammarTip:
      "Thêm tiểu từ ngữ khí 「喔 / 啦 / 耶」 ở cuối câu sẽ giúp lời nói mềm mại và tự nhiên như người Đài Loan.",
    implicitIntentNote: "",
    extractedVocab: scenario.starterVocab.slice(0, 2).map((v) => ({
      hanzi: v.hanzi,
      meaningVi: v.meaningVi,
      example: normalized,
    })),
    completedMissionIds: firstMission ? [firstMission] : [],
  };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON không hợp lệ." }, { status: 400 });
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Thiếu dữ liệu phân tích." }, { status: 400 });
  }

  const { scenarioId, tocflLevel, learnerMessage, recentHistory } = parsed.data;
  const scenario = getScenarioById(scenarioId);
  const omni = createOmniRouteClient();

  if (!omni) {
    return NextResponse.json({
      feedback: buildDemoFeedback(scenarioId, learnerMessage),
      demoMode: true,
    });
  }

  const prompt = buildAnalyzerPrompt({
    scenario,
    tocflLevel,
    learnerMessage,
    recentHistory,
  });

  try {
    const completion = await omni.client.chat.completions.create({
      model: omni.config.model,
      max_tokens: 550,
      messages: [
        {
          role: "system",
          content:
            "You return strictly valid JSON with no markdown fences. All Chinese text MUST be Taiwan Traditional Chinese (繁體中文).",
        },
        { role: "user", content: prompt },
      ],
    });

    const rawText = completion.choices?.[0]?.message?.content ?? "";
    const jsonObj = extractJsonObject<unknown>(rawText);
    const validated = FeedbackOutputSchema.safeParse(jsonObj);

    if (!validated.success) {
      return NextResponse.json({
        feedback: {
          isNatural: true,
          score: 84,
          correctedTraditional: enforceTaiwanTraditional(learnerMessage),
          taiwanNaturalAlternative: enforceTaiwanTraditional(learnerMessage),
          explanationVi: "Câu của bạn rõ ý và dễ hiểu rồi! Tiếp tục luyện thêm nhé.",
          grammarTip: "Giữ nhịp hội thoại ngắn gọn và dùng chữ Phồn thể Đài Loan.",
          implicitIntentNote: "",
          extractedVocab: [],
          completedMissionIds: [],
        } satisfies GrammarFeedback,
        demoMode: false,
      });
    }

    const validMissionSet = new Set(scenario.missions.map((m) => m.id));
    const data = validated.data;

    const feedback: GrammarFeedback = {
      isNatural: data.isNatural,
      score: Math.round(data.score),
      correctedTraditional: enforceTaiwanTraditional(
        data.correctedTraditional || learnerMessage
      ),
      taiwanNaturalAlternative: enforceTaiwanTraditional(
        data.taiwanNaturalAlternative || data.correctedTraditional || learnerMessage
      ),
      explanationVi: data.explanationVi,
      grammarTip: enforceTaiwanTraditional(data.grammarTip),
      implicitIntentNote: data.implicitIntentNote
        ? enforceTaiwanTraditional(data.implicitIntentNote)
        : undefined,
      extractedVocab: data.extractedVocab.slice(0, 3).map((v) => ({
        hanzi: enforceTaiwanTraditional(v.hanzi),
        meaningVi: v.meaningVi,
        example: v.example ? enforceTaiwanTraditional(v.example) : undefined,
      })),
      completedMissionIds: data.completedMissionIds.filter((id) =>
        validMissionSet.has(id)
      ),
    };

    return NextResponse.json({ feedback, demoMode: false });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Lỗi phân tích câu qua OmniRoute: ${err.message.slice(0, 140)}`
            : "Lỗi phân tích câu.",
      },
      { status: 502 }
    );
  }
}

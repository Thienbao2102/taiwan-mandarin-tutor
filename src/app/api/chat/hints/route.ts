import { NextResponse } from "next/server";
import { z } from "zod";
import { createOmniRouteClient, extractJsonObject } from "@/lib/omniroute/client";
import { enforceTaiwanTraditional } from "@/lib/chinese/taiwan-guard";
import { getPinyinAndZhuyin } from "@/lib/chinese/phonetics";
import { getScenarioById } from "@/lib/tutor/scenarios";
import { buildQuickHintsPrompt } from "@/lib/tutor/prompts";
import type { QuickReplyHint } from "@/types/tutor";

const HintsRequestSchema = z.object({
  scenarioId: z.string().min(1),
  tocflLevel: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  recentHistory: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })
    )
    .default([]),
});

const HintsOutputSchema = z.object({
  hints: z
    .array(
      z.object({
        traditional: z.string().min(1),
        meaningVi: z.string().min(1),
      })
    )
    .min(1)
    .max(5),
});

function enrichHints(
  rawHints: Array<{ traditional: string; meaningVi: string }>
): QuickReplyHint[] {
  return rawHints.slice(0, 3).map((item) => {
    const traditional = enforceTaiwanTraditional(item.traditional);
    const { pinyin, zhuyin } = getPinyinAndZhuyin(traditional);
    return {
      traditional,
      pinyin,
      zhuyin,
      meaningVi: item.meaningVi,
    };
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON không hợp lệ." }, { status: 400 });
  }

  const parsed = HintsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Thiếu dữ liệu gợi ý." }, { status: 400 });
  }

  const { scenarioId, tocflLevel, recentHistory } = parsed.data;
  const scenario = getScenarioById(scenarioId);
  const omni = createOmniRouteClient();

  const fallbackHints = enrichHints(
    scenario.missions.map((m) => ({
      traditional: m.hintTraditional,
      meaningVi: m.labelVi,
    }))
  );

  if (!omni) {
    return NextResponse.json({ hints: fallbackHints, demoMode: true });
  }

  try {
    const completion = await omni.client.chat.completions.create({
      model: omni.config.model,
      max_tokens: 360,
      messages: [
        {
          role: "system",
          content:
            "Return strictly valid JSON with 3 natural Taiwan Traditional Chinese replies.",
        },
        {
          role: "user",
          content: buildQuickHintsPrompt({ scenario, tocflLevel, recentHistory }),
        },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content ?? "";
    const validated = HintsOutputSchema.safeParse(extractJsonObject(raw));
    if (!validated.success) {
      return NextResponse.json({ hints: fallbackHints, demoMode: false });
    }

    return NextResponse.json({
      hints: enrichHints(validated.data.hints),
      demoMode: false,
    });
  } catch {
    return NextResponse.json({ hints: fallbackHints, demoMode: false });
  }
}

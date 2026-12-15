import { NextResponse } from "next/server";
import { z } from "zod";
import { createOmniRouteClient, extractJsonObject } from "@/lib/omniroute/client";
import { enforceTaiwanTraditional } from "@/lib/chinese/taiwan-guard";
import { getPinyinAndZhuyin } from "@/lib/chinese/phonetics";
import { lookupLocalTaiwanWord } from "@/lib/chinese/dictionary";
import { buildWordLookupPrompt } from "@/lib/tutor/prompts";

const LookupRequestSchema = z.object({
  word: z.string().min(1).max(20),
  contextSentence: z.string().max(500).default(""),
  clickedIndex: z.number().int().min(0).optional(),
});

const LookupOutputSchema = z.object({
  hanzi: z.string().min(1),
  meaningVi: z.string().min(1),
  partOfSpeech: z.string().default("Từ vựng"),
  taiwanNote: z.string().optional().default(""),
  example: z.string().optional().default(""),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Payload JSON không hợp lệ." }, { status: 400 });
  }

  const parsed = LookupRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Thiếu từ cần tra cứu." }, { status: 400 });
  }

  const { word, contextSentence, clickedIndex } = parsed.data;
  const cleanWord = enforceTaiwanTraditional(word);

  // 1. Instant local dictionary check first
  if (typeof clickedIndex === "number" && contextSentence) {
    const localHit = lookupLocalTaiwanWord(contextSentence, clickedIndex);
    if (localHit) {
      const phonetics = getPinyinAndZhuyin(localHit.hanzi);
      return NextResponse.json({
        entry: {
          ...localHit,
          pinyin: phonetics.pinyin,
          zhuyin: phonetics.zhuyin,
        },
        source: "local",
      });
    }
  }

  const phonetics = getPinyinAndZhuyin(cleanWord);
  const omni = createOmniRouteClient();

  if (!omni) {
    return NextResponse.json({
      entry: {
        hanzi: cleanWord,
        pinyin: phonetics.pinyin,
        zhuyin: phonetics.zhuyin,
        meaningVi: "Kết nối OMNIROUTE_API_KEY để tra nghĩa theo ngữ cảnh chi tiết.",
        partOfSpeech: "Chữ Phồn thể",
        taiwanNote: "",
        example: contextSentence,
      },
      source: "fallback",
    });
  }

  try {
    const completion = await omni.client.chat.completions.create({
      model: omni.config.model,
      max_tokens: 260,
      messages: [
        {
          role: "system",
          content: "Return strictly valid JSON explaining this Taiwan Traditional Chinese word in Vietnamese.",
        },
        {
          role: "user",
          content: buildWordLookupPrompt(cleanWord, contextSentence),
        },
      ],
    });

    const raw = completion.choices?.[0]?.message?.content ?? "";
    const validated = LookupOutputSchema.safeParse(extractJsonObject(raw));
    if (!validated.success) {
      return NextResponse.json({
        entry: {
          hanzi: cleanWord,
          pinyin: phonetics.pinyin,
          zhuyin: phonetics.zhuyin,
          meaningVi: "Từ tiếng Trung Phồn thể trong ngữ cảnh câu.",
          partOfSpeech: "Từ vựng",
          taiwanNote: "",
          example: contextSentence,
        },
        source: "fallback",
      });
    }

    const d = validated.data;
    const hanzi = enforceTaiwanTraditional(d.hanzi);
    const updatedPhonetics = getPinyinAndZhuyin(hanzi);

    return NextResponse.json({
      entry: {
        hanzi,
        pinyin: updatedPhonetics.pinyin,
        zhuyin: updatedPhonetics.zhuyin,
        meaningVi: d.meaningVi,
        partOfSpeech: d.partOfSpeech,
        taiwanNote: d.taiwanNote || "",
        example: d.example ? enforceTaiwanTraditional(d.example) : contextSentence,
      },
      source: "omniroute",
    });
  } catch {
    return NextResponse.json({
      entry: {
        hanzi: cleanWord,
        pinyin: phonetics.pinyin,
        zhuyin: phonetics.zhuyin,
        meaningVi: "Tạm thời không tra cứu được nghĩa AI, bạn vẫn có thể lưu thẻ.",
        partOfSpeech: "Từ vựng",
        taiwanNote: "",
        example: contextSentence,
      },
      source: "fallback",
    });
  }
}

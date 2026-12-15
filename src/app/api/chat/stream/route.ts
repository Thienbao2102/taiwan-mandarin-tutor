import { z } from "zod";
import { createOmniRouteClient } from "@/lib/omniroute/client";
import { enforceTaiwanTraditional } from "@/lib/chinese/taiwan-guard";
import { getScenarioById } from "@/lib/tutor/scenarios";
import { buildTutorSystemPrompt } from "@/lib/tutor/prompts";

const StreamRequestSchema = z.object({
  scenarioId: z.string().min(1),
  tocflLevel: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  learnerName: z.string().max(60).default("Bạn"),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(2000),
      })
    )
    .min(1)
    .max(24),
  memories: z
    .array(
      z.object({
        id: z.string(),
        memoryType: z.enum(["fact", "weakness", "preference", "session_summary"]),
        content: z.string(),
        createdAt: z.string(),
      })
    )
    .default([]),
  completedMissionIds: z.array(z.string()).default([]),
});

function splitTraditionalAndVi(raw: string): {
  traditional: string;
  translationVi: string;
} {
  const markerIdx = raw.indexOf("[VI]");
  if (markerIdx === -1) {
    return {
      traditional: enforceTaiwanTraditional(raw.trim()),
      translationVi: "",
    };
  }
  const tradPart = raw.slice(0, markerIdx).trim();
  const viPart = raw.slice(markerIdx + 4).trim();
  return {
    traditional: enforceTaiwanTraditional(tradPart),
    translationVi: viPart,
  };
}

function buildDemoReply(scenarioId: string, latestUserText: string): {
  traditional: string;
  translationVi: string;
} {
  if (scenarioId === "boba-shop-taipei") {
    return {
      traditional:
        "好的沒問題！一杯珍珠奶茶，那請問甜度冰塊要怎麼調整呢？我們推薦微糖少冰喔！",
      translationVi:
        "Vâng không vấn đề ạ! Một ly trà sữa trân châu, vậy xin hỏi bạn muốn chỉnh độ đường và đá thế nào? Quán gợi ý ít đường ít đá đó!",
    };
  }
  if (scenarioId === "raohe-night-market") {
    return {
      traditional:
        "好喔！內用一碗紅燒牛肉麵，我幫你做小辣不要蔥，馬上來！你還想加點小菜嗎？",
      translationVi:
        "Được ngay! Ăn tại chỗ một bát mì bò kho tàu, cô làm ít cay không hành cho cháu, ra liền nha! Cháu có muốn gọi thêm món ăn kèm không?",
    };
  }
  const hasVietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
    latestUserText
  );
  if (hasVietnamese) {
    return {
      traditional:
        "哈哈我懂你的意思喔！剛剛你想表達的內容，在台灣我們很常會直接說「這樣很不錯耶」。你平常喜歡喝手搖飲料嗎？",
      translationVi:
        "Haha mình hiểu ý bạn nha! Ý bạn vừa diễn đạt, ở Đài Loan tụi mình rất hay nói thẳng là 「這樣很不錯耶」 (Như vậy hay lắm đó). Bình thường bạn có thích uống trà sữa / đồ uống pha chế không?",
    };
  }
  return {
    traditional:
      "哇，你說得很自然耶！我剛剛也在想周末要去台北哪裡走走，你平常放假喜歡做什麼呢？",
    translationVi:
      "Ồ, bạn nói tự nhiên quá luôn! Mình cũng vừa nghĩ cuối tuần đi đâu dạo chơi ở Đài Bắc, ngày nghỉ bình thường bạn thích làm gì thế?",
  };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Payload JSON không hợp lệ." }, { status: 400 });
  }

  const parsed = StreamRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Dữ liệu hội thoại không hợp lệ.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { scenarioId, tocflLevel, learnerName, messages, memories, completedMissionIds } =
    parsed.data;
  const scenario = getScenarioById(scenarioId);

  // Sliding window: keep latest 12 turns for Multi-Turn coherence without bloating tokens
  const slidingWindow = messages.slice(-12);

  const encoder = new TextEncoder();
  const omni = createOmniRouteClient();

  // Graceful Demo Streaming mode when OMNIROUTE_API_KEY is not yet provided in .env.local
  if (!omni) {
    const latestUser = slidingWindow[slidingWindow.length - 1]?.content ?? "";
    const demo = buildDemoReply(scenario.id, latestUser);

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (payload: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        };

        const chars = Array.from(demo.traditional);
        let acc = "";
        for (const ch of chars) {
          acc += ch;
          sendEvent({ type: "delta", traditional: acc, demoMode: true });
          await new Promise((r) => setTimeout(r, 18));
        }

        sendEvent({
          type: "done",
          traditional: demo.traditional,
          translationVi: demo.translationVi,
          demoMode: true,
          modelUsed: "demo-preview",
        });
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  }

  const systemPrompt = buildTutorSystemPrompt({
    scenario,
    tocflLevel,
    learnerName,
    memories,
    completedMissionIds,
  });

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      try {
        const completion = await omni.client.chat.completions.create({
          model: omni.config.model,
          stream: true,
          max_tokens: 360,
          messages: [
            { role: "system", content: systemPrompt },
            ...slidingWindow.map((m) => ({
              role: m.role,
              content: m.content,
            })),
          ],
        });

        let rawAccumulated = "";
        let modelUsed = omni.config.model;

        for await (const chunk of completion) {
          if (chunk.model) {
            modelUsed = chunk.model;
          }
          const deltaText = chunk.choices?.[0]?.delta?.content ?? "";
          if (!deltaText) continue;

          rawAccumulated += deltaText;
          const { traditional } = splitTraditionalAndVi(rawAccumulated);
          if (traditional) {
            sendEvent({ type: "delta", traditional, demoMode: false });
          }
        }

        const finalResult = splitTraditionalAndVi(rawAccumulated);
        sendEvent({
          type: "done",
          traditional:
            finalResult.traditional ||
            "不好意思，我剛剛訊號有點卡住，可以再說一次嗎？",
          translationVi:
            finalResult.translationVi ||
            "Xin lỗi nha, mạng mình vừa hơi lag một chút, bạn nói lại lần nữa được không?",
          demoMode: false,
          modelUsed,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Lỗi kết nối tới OmniRoute";
        sendEvent({
          type: "error",
          error: `Không gọi được OmniRoute (${omni.config.model}): ${message.slice(0, 180)}`,
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

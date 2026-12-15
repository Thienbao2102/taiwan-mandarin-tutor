import { z } from "zod";
import { decodeBase64Utf8, getAndroidBridge } from "@/lib/speech/web-speech";
import { enforceTaiwanTraditional } from "@/lib/chinese/taiwan-guard";
import { getPinyinAndZhuyin } from "@/lib/chinese/phonetics";
import { lookupLocalTaiwanWord } from "@/lib/chinese/dictionary";
import {
  buildAnalyzerPrompt,
  buildQuickHintsPrompt,
  buildSessionSummaryPrompt,
  buildTutorSystemPrompt,
  buildWordLookupPrompt,
} from "@/lib/tutor/prompts";
import type {
  GrammarFeedback,
  LearnerMemoryItem,
  QuickReplyHint,
  Scenario,
  SessionSummary,
  TocflLevel,
} from "@/types/tutor";
import type { LookupResult } from "@/components/WordLookupPopover";

export const DEFAULT_OMNIROUTE_URL =
  "https://omniroute-production-840d4e3e.up.railway.app/v1";
export const DEFAULT_OMNIROUTE_MODEL = "auto";

export interface MobileOmniRouteSettings {
  baseURL: string;
  apiKey: string;
  model: string;
}

const PREF_KEYS = {
  baseURL: "xm_omni_base_url",
  apiKey: "xm_omni_api_key",
  model: "xm_omni_model",
};

export function normalizeOmniRouteUrl(raw: string): string {
  let clean = (raw || "").trim().replace(/\/+$/, "");
  if (!clean) return DEFAULT_OMNIROUTE_URL;
  clean = clean.replace(/\/(home|dashboard|login|models)$/i, "");
  if (!clean.endsWith("/v1")) {
    clean = `${clean}/v1`;
  }
  return clean;
}

export function loadOmniRouteSettings(): MobileOmniRouteSettings {
  const bridge = getAndroidBridge();
  if (bridge) {
    return {
      baseURL: normalizeOmniRouteUrl(
        bridge.loadConfig(PREF_KEYS.baseURL) || DEFAULT_OMNIROUTE_URL
      ),
      apiKey: bridge.loadConfig(PREF_KEYS.apiKey) || "",
      model: bridge.loadConfig(PREF_KEYS.model) || DEFAULT_OMNIROUTE_MODEL,
    };
  }
  try {
    return {
      baseURL: normalizeOmniRouteUrl(
        localStorage.getItem(PREF_KEYS.baseURL) || DEFAULT_OMNIROUTE_URL
      ),
      apiKey: localStorage.getItem(PREF_KEYS.apiKey) || "",
      model: localStorage.getItem(PREF_KEYS.model) || DEFAULT_OMNIROUTE_MODEL,
    };
  } catch {
    return {
      baseURL: DEFAULT_OMNIROUTE_URL,
      apiKey: "",
      model: DEFAULT_OMNIROUTE_MODEL,
    };
  }
}

export function saveOmniRouteSettings(settings: MobileOmniRouteSettings): void {
  const cleanUrl = normalizeOmniRouteUrl(settings.baseURL);
  const cleanKey = (settings.apiKey || "").trim();
  const cleanModel = (settings.model || DEFAULT_OMNIROUTE_MODEL).trim();

  const bridge = getAndroidBridge();
  if (bridge) {
    bridge.saveConfig(PREF_KEYS.baseURL, cleanUrl);
    bridge.saveConfig(PREF_KEYS.apiKey, cleanKey);
    bridge.saveConfig(PREF_KEYS.model, cleanModel);
  }
  try {
    localStorage.setItem(PREF_KEYS.baseURL, cleanUrl);
    localStorage.setItem(PREF_KEYS.apiKey, cleanKey);
    localStorage.setItem(PREF_KEYS.model, cleanModel);
  } catch {
    // ignore
  }
}

// ---------- Native Android HTTP & SSE Bridge ----------

type PendingHttp = {
  resolve: (res: { status: number; body: string; error: string }) => void;
};
type PendingStream = {
  onLine: (line: string) => void;
  resolve: (res: { status: number; error: string }) => void;
};

const pendingHttpMap = new Map<string, PendingHttp>();
const pendingStreamMap = new Map<string, PendingStream>();
let bridgeCallbacksRegistered = false;

function ensureNativeCallbacks() {
  if (bridgeCallbacksRegistered || typeof window === "undefined") return;
  bridgeCallbacksRegistered = true;

  window.__xmNativeHttpCallback = (reqId, status, bodyB64, errorB64) => {
    const entry = pendingHttpMap.get(reqId);
    if (!entry) return;
    pendingHttpMap.delete(reqId);
    entry.resolve({
      status,
      body: decodeBase64Utf8(bodyB64),
      error: decodeBase64Utf8(errorB64),
    });
  };

  window.__xmNativeStreamLine = (reqId, lineB64) => {
    const entry = pendingStreamMap.get(reqId);
    if (!entry) return;
    entry.onLine(decodeBase64Utf8(lineB64));
  };

  window.__xmNativeStreamDone = (reqId, status, errorB64) => {
    const entry = pendingStreamMap.get(reqId);
    if (!entry) return;
    pendingStreamMap.delete(reqId);
    entry.resolve({ status, error: decodeBase64Utf8(errorB64) });
  };
}

async function nativeFetch(params: {
  method: "GET" | "POST";
  url: string;
  headers: Record<string, string>;
  body?: string;
}): Promise<{ status: number; body: string; error: string }> {
  const bridge = getAndroidBridge();
  if (bridge?.httpRequest) {
    ensureNativeCallbacks();
    const reqId = `http_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    return new Promise((resolve) => {
      pendingHttpMap.set(reqId, { resolve });
      bridge.httpRequest(
        reqId,
        params.method,
        params.url,
        JSON.stringify(params.headers),
        params.body ?? ""
      );
    });
  }

  // Fallback for desktop browser testing
  try {
    const res = await fetch(params.url, {
      method: params.method,
      headers: params.headers,
      body: params.method === "POST" ? params.body : undefined,
    });
    return { status: res.status, body: await res.text(), error: "" };
  } catch (err) {
    return {
      status: 0,
      body: "",
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

async function nativeStreamPost(params: {
  url: string;
  headers: Record<string, string>;
  body: string;
  onLine: (line: string) => void;
}): Promise<{ status: number; error: string }> {
  const bridge = getAndroidBridge();
  if (bridge?.streamChat) {
    ensureNativeCallbacks();
    const reqId = `sse_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    return new Promise((resolve) => {
      pendingStreamMap.set(reqId, { onLine: params.onLine, resolve });
      bridge.streamChat(
        reqId,
        params.url,
        JSON.stringify(params.headers),
        params.body
      );
    });
  }

  // Browser SSE fallback
  try {
    const res = await fetch(params.url, {
      method: "POST",
      headers: params.headers,
      body: params.body,
    });
    if (!res.ok || !res.body) {
      return { status: res.status, error: await res.text() };
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const l of lines) {
        if (l.trim().startsWith("data:")) params.onLine(l.trim());
      }
    }
    return { status: res.status, error: "" };
  } catch (err) {
    return {
      status: 0,
      error: err instanceof Error ? err.message : "Stream network error",
    };
  }
}

function extractJsonObject<T>(rawText: string): T | null {
  if (!rawText) return null;
  const trimmed = rawText.trim();
  const candidates = [trimmed];
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) candidates.unshift(fence[1].trim());
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first !== -1 && last > first) {
    candidates.push(trimmed.slice(first, last + 1));
  }
  for (const c of candidates) {
    try {
      return JSON.parse(c) as T;
    } catch {
      // next
    }
  }
  return null;
}

function splitTraditionalAndVi(raw: string): {
  traditional: string;
  translationVi: string;
} {
  const idx = raw.indexOf("[VI]");
  if (idx === -1) {
    return { traditional: enforceTaiwanTraditional(raw.trim()), translationVi: "" };
  }
  return {
    traditional: enforceTaiwanTraditional(raw.slice(0, idx).trim()),
    translationVi: raw.slice(idx + 4).trim(),
  };
}

// ---------- High-Level Tutor Operations ----------

export async function probeOmniRouteMobile(
  settings: MobileOmniRouteSettings
): Promise<{ ok: boolean; modelCount?: number; message: string }> {
  if (!settings.apiKey.trim()) {
    return { ok: false, message: "Chưa nhập OMNIROUTE_API_KEY." };
  }
  const base = settings.baseURL.replace(/\/+$/, "");
  const res = await nativeFetch({
    method: "GET",
    url: `${base}/models`,
    headers: { Authorization: `Bearer ${settings.apiKey.trim()}` },
  });
  if (res.status >= 200 && res.status < 300) {
    try {
      const json = JSON.parse(res.body) as { data?: unknown[] };
      const count = Array.isArray(json.data) ? json.data.length : 0;
      return {
        ok: true,
        modelCount: count,
        message: `Kết nối thành công (${count} models sẵn sàng)`,
      };
    } catch {
      return { ok: true, message: "Kết nối OmniRoute thành công!" };
    }
  }
  return {
    ok: false,
    message: `Lỗi kết nối (${res.status || "Mạng"}): ${(res.error || res.body).slice(0, 120)}`,
  };
}

export async function streamTutorChatMobile(params: {
  settings: MobileOmniRouteSettings;
  scenario: Scenario;
  tocflLevel: TocflLevel;
  learnerName: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  memories: LearnerMemoryItem[];
  completedMissionIds: string[];
  onDelta: (traditionalSoFar: string) => void;
}): Promise<{
  traditional: string;
  translationVi: string;
  demoMode: boolean;
  error?: string;
}> {
  const { settings, scenario, tocflLevel, learnerName, messages, memories, completedMissionIds, onDelta } = params;

  if (!settings.apiKey.trim()) {
    const demoTraditional =
      scenario.id === "boba-shop-taipei"
        ? "好的沒問題！一杯珍珠奶茶，那請問甜度冰塊要怎麼調整呢？我們推薦微糖少冰喔！"
        : "哈囉！我收到你的訊息囉～請先到右上角「設定」貼上你的 OmniRoute API Key，我就能陪你即時用 AI 暢聊台灣華語喔！";
    const demoVi =
      scenario.id === "boba-shop-taipei"
        ? "Vâng không vấn đề ạ! Một ly trà sữa trân châu, vậy xin hỏi bạn muốn chỉnh độ đường và đá thế nào? Quán gợi ý ít đường ít đá đó!"
        : "Chào bạn! Mình nhận được tin nhắn rồi nha~ Hãy bấm nút Cài đặt ở góc trên để dán OmniRoute API Key, mình sẽ trò chuyện AI 1-vs-1 trực tiếp với bạn ngay!";
    let acc = "";
    for (const ch of Array.from(demoTraditional)) {
      acc += ch;
      onDelta(acc);
      await new Promise((r) => setTimeout(r, 15));
    }
    return { traditional: demoTraditional, translationVi: demoVi, demoMode: true };
  }

  const systemPrompt = buildTutorSystemPrompt({
    scenario,
    tocflLevel,
    learnerName,
    memories,
    completedMissionIds,
  });

  const base = settings.baseURL.replace(/\/+$/, "");
  let rawAccumulated = "";

  const streamRes = await nativeStreamPost({
    url: `${base}/chat/completions`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: settings.model || DEFAULT_OMNIROUTE_MODEL,
      stream: true,
      max_tokens: 360,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.slice(-12),
      ],
    }),
    onLine: (line) => {
      const payloadStr = line.replace(/^data:\s*/, "").trim();
      if (!payloadStr || payloadStr === "[DONE]") return;
      try {
        const parsed = JSON.parse(payloadStr) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const delta = parsed.choices?.[0]?.delta?.content ?? "";
        if (!delta) return;
        rawAccumulated += delta;
        const { traditional } = splitTraditionalAndVi(rawAccumulated);
        if (traditional) onDelta(traditional);
      } catch {
        // ignore partial chunk
      }
    },
  });

  if (streamRes.status < 200 || streamRes.status >= 400) {
    return {
      traditional: "",
      translationVi: "",
      demoMode: false,
      error: `Không gọi được OmniRoute (${streamRes.status || "Mạng"}): ${streamRes.error.slice(0, 140)}`,
    };
  }

  const final = splitTraditionalAndVi(rawAccumulated);
  return {
    traditional:
      final.traditional || "不好意思，剛剛訊號有點卡住，可以再說一次嗎？",
    translationVi:
      final.translationVi || "Xin lỗi nha, mạng vừa hơi chậm một chút, bạn nói lại được không?",
    demoMode: false,
  };
}

const FeedbackSchema = z.object({
  isNatural: z.boolean().default(true),
  score: z.number().min(1).max(100).default(85),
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

export async function analyzeTurnMobile(params: {
  settings: MobileOmniRouteSettings;
  scenario: Scenario;
  tocflLevel: TocflLevel;
  learnerMessage: string;
  recentHistory: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<GrammarFeedback | null> {
  const { settings, scenario, tocflLevel, learnerMessage, recentHistory } = params;
  const normalized = enforceTaiwanTraditional(learnerMessage);

  if (!settings.apiKey.trim()) {
    const firstMission = scenario.missions[0]?.id;
    return {
      isNatural: true,
      score: 86,
      correctedTraditional: normalized,
      taiwanNaturalAlternative: `${normalized.replace(/[。!！?？]+$/, "")}喔！`,
      explanationVi:
        "Chế độ xem trước: Dán OmniRoute API Key trong Cài đặt để AI chấm chi tiết ngữ pháp và gợi ý cách nói chuẩn Đài Loan.",
      grammarTip:
        "Thêm tiểu từ 「喔 / 啦 / 耶」 ở cuối câu sẽ giúp câu nói mềm mại và tự nhiên như người Đài Loan.",
      extractedVocab: scenario.starterVocab.slice(0, 2).map((v) => ({
        hanzi: v.hanzi,
        meaningVi: v.meaningVi,
        example: normalized,
      })),
      completedMissionIds: firstMission ? [firstMission] : [],
    };
  }

  const base = settings.baseURL.replace(/\/+$/, "");
  const res = await nativeFetch({
    method: "POST",
    url: `${base}/chat/completions`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: settings.model || DEFAULT_OMNIROUTE_MODEL,
      max_tokens: 550,
      messages: [
        {
          role: "system",
          content:
            "Return strictly valid JSON with no markdown fences. Chinese fields MUST be Taiwan Traditional Chinese; explanationVi, grammarTip, implicitIntentNote MUST be natural Vietnamese.",
        },
        {
          role: "user",
          content: buildAnalyzerPrompt({
            scenario,
            tocflLevel,
            learnerMessage,
            recentHistory,
          }),
        },
      ],
    }),
  });

  if (res.status < 200 || res.status >= 300) return null;
  try {
    const outer = JSON.parse(res.body) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = outer.choices?.[0]?.message?.content ?? "";
    const parsed = FeedbackSchema.safeParse(extractJsonObject(content));
    if (!parsed.success) return null;

    const validMissions = new Set(scenario.missions.map((m) => m.id));
    const d = parsed.data;
    return {
      isNatural: d.isNatural,
      score: Math.round(d.score),
      correctedTraditional: enforceTaiwanTraditional(d.correctedTraditional || normalized),
      taiwanNaturalAlternative: enforceTaiwanTraditional(
        d.taiwanNaturalAlternative || d.correctedTraditional || normalized
      ),
      explanationVi: d.explanationVi,
      grammarTip: enforceTaiwanTraditional(d.grammarTip),
      implicitIntentNote: d.implicitIntentNote
        ? enforceTaiwanTraditional(d.implicitIntentNote)
        : undefined,
      extractedVocab: d.extractedVocab.slice(0, 3).map((v) => ({
        hanzi: enforceTaiwanTraditional(v.hanzi),
        meaningVi: v.meaningVi,
        example: v.example ? enforceTaiwanTraditional(v.example) : undefined,
      })),
      completedMissionIds: d.completedMissionIds.filter((id) =>
        validMissions.has(id)
      ),
    };
  } catch {
    return null;
  }
}

export async function fetchHintsMobile(params: {
  settings: MobileOmniRouteSettings;
  scenario: Scenario;
  tocflLevel: TocflLevel;
  recentHistory: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<QuickReplyHint[]> {
  const { settings, scenario, tocflLevel, recentHistory } = params;
  const fallback = scenario.missions.slice(0, 3).map((m) => {
    const trad = enforceTaiwanTraditional(m.hintTraditional);
    const ph = getPinyinAndZhuyin(trad);
    return { traditional: trad, pinyin: ph.pinyin, zhuyin: ph.zhuyin, meaningVi: m.labelVi };
  });

  if (!settings.apiKey.trim()) return fallback;

  const base = settings.baseURL.replace(/\/+$/, "");
  const res = await nativeFetch({
    method: "POST",
    url: `${base}/chat/completions`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: settings.model || DEFAULT_OMNIROUTE_MODEL,
      max_tokens: 360,
      messages: [
        { role: "system", content: "Return strictly valid JSON." },
        {
          role: "user",
          content: buildQuickHintsPrompt({ scenario, tocflLevel, recentHistory }),
        },
      ],
    }),
  });

  if (res.status < 200 || res.status >= 300) return fallback;
  try {
    const outer = JSON.parse(res.body) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const obj = extractJsonObject<{
      hints?: Array<{ traditional: string; meaningVi: string }>;
    }>(outer.choices?.[0]?.message?.content ?? "");
    if (!obj?.hints?.length) return fallback;

    return obj.hints.slice(0, 3).map((h) => {
      const trad = enforceTaiwanTraditional(h.traditional);
      const ph = getPinyinAndZhuyin(trad);
      return {
        traditional: trad,
        pinyin: ph.pinyin,
        zhuyin: ph.zhuyin,
        meaningVi: h.meaningVi,
      };
    });
  } catch {
    return fallback;
  }
}

export async function summarizeSessionMobile(params: {
  settings: MobileOmniRouteSettings;
  scenario: Scenario;
  transcript: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<SessionSummary> {
  const { settings, scenario, transcript } = params;
  const fallback: SessionSummary = {
    summaryVi: `Bạn vừa hoàn thành phiên hội thoại "${scenario.titleVi}" với ${transcript.length} lượt trao đổi.`,
    summaryTraditional: enforceTaiwanTraditional(
      `我們剛剛一起練習了「${scenario.titleTraditional}」，互動很自然喔！`
    ),
    strengths: ["Duy trì mạch trò chuyện bằng tiếng Trung Phồn thể rất tốt."],
    weaknesses: ["Ôn thêm từ vựng vừa gặp trong Flashcard SRS."],
    nextSessionHook: enforceTaiwanTraditional(
      `昨天我們聊了「${scenario.titleTraditional}」，今天準備好繼續練習了嗎？`
    ),
    suggestedFlashcards: scenario.starterVocab.map((v) => ({
      hanzi: v.hanzi,
      meaningVi: v.meaningVi,
      exampleSentence: scenario.openingTraditional,
    })),
  };

  if (!settings.apiKey.trim()) return fallback;

  const base = settings.baseURL.replace(/\/+$/, "");
  const res = await nativeFetch({
    method: "POST",
    url: `${base}/chat/completions`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: settings.model || DEFAULT_OMNIROUTE_MODEL,
      max_tokens: 600,
      messages: [
        { role: "system", content: "Return strictly valid JSON." },
        {
          role: "user",
          content: buildSessionSummaryPrompt({ scenario, transcript }),
        },
      ],
    }),
  });

  if (res.status < 200 || res.status >= 300) return fallback;
  try {
    const outer = JSON.parse(res.body) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const obj = extractJsonObject<SessionSummary>(
      outer.choices?.[0]?.message?.content ?? ""
    );
    if (!obj?.summaryVi) return fallback;
    return {
      summaryVi: obj.summaryVi,
      summaryTraditional: enforceTaiwanTraditional(obj.summaryTraditional || ""),
      strengths: (obj.strengths || []).slice(0, 3),
      weaknesses: (obj.weaknesses || []).slice(0, 3),
      nextSessionHook: enforceTaiwanTraditional(
        obj.nextSessionHook || fallback.nextSessionHook
      ),
      suggestedFlashcards: (obj.suggestedFlashcards || []).slice(0, 4).map((f) => ({
        hanzi: enforceTaiwanTraditional(f.hanzi),
        meaningVi: f.meaningVi,
        exampleSentence: enforceTaiwanTraditional(f.exampleSentence || ""),
      })),
    };
  } catch {
    return fallback;
  }
}

export async function lookupWordMobile(params: {
  settings: MobileOmniRouteSettings;
  char: string;
  index: number;
  contextSentence: string;
}): Promise<LookupResult> {
  const localHit = lookupLocalTaiwanWord(params.contextSentence, params.index);
  if (localHit) {
    const ph = getPinyinAndZhuyin(localHit.hanzi);
    return { ...localHit, pinyin: ph.pinyin, zhuyin: ph.zhuyin };
  }

  const cleanChar = enforceTaiwanTraditional(params.char);
  const ph = getPinyinAndZhuyin(cleanChar);
  const fallback: LookupResult = {
    hanzi: cleanChar,
    pinyin: ph.pinyin,
    zhuyin: ph.zhuyin,
    meaningVi: params.settings.apiKey.trim()
      ? "Chữ Phồn thể trong ngữ cảnh câu."
      : "Nhập OmniRoute API Key trong Cài đặt để tra nghĩa chi tiết mọi chữ Hán.",
    partOfSpeech: "Chữ Phồn thể",
    example: params.contextSentence,
  };

  if (!params.settings.apiKey.trim()) return fallback;

  const base = params.settings.baseURL.replace(/\/+$/, "");
  const res = await nativeFetch({
    method: "POST",
    url: `${base}/chat/completions`,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.settings.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: params.settings.model || DEFAULT_OMNIROUTE_MODEL,
      max_tokens: 260,
      messages: [
        { role: "system", content: "Return strictly valid JSON." },
        {
          role: "user",
          content: buildWordLookupPrompt(cleanChar, params.contextSentence),
        },
      ],
    }),
  });

  if (res.status < 200 || res.status >= 300) return fallback;
  try {
    const outer = JSON.parse(res.body) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const obj = extractJsonObject<LookupResult>(
      outer.choices?.[0]?.message?.content ?? ""
    );
    if (!obj?.meaningVi) return fallback;
    const hanzi = enforceTaiwanTraditional(obj.hanzi || cleanChar);
    const updatedPh = getPinyinAndZhuyin(hanzi);
    return {
      hanzi,
      pinyin: updatedPh.pinyin,
      zhuyin: updatedPh.zhuyin,
      meaningVi: obj.meaningVi,
      partOfSpeech: obj.partOfSpeech || "Từ vựng",
      taiwanNote: obj.taiwanNote || "",
      example: obj.example
        ? enforceTaiwanTraditional(obj.example)
        : params.contextSentence,
    };
  } catch {
    return fallback;
  }
}

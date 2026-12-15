import type { LearnerMemoryItem, Scenario, TocflLevel } from "@/types/tutor";

const LEVEL_GUIDANCE: Record<TocflLevel, string> = {
  beginner: `
- Learner level: Beginner (TOCFL Band A / A1-A2).
- Keep your reply SHORT and friendly: 1-2 short sentences (10-28 Chinese characters total).
- Use high-frequency everyday Taiwan vocabulary. Avoid rare idioms or long clauses.
- If the learner mixes Vietnamese or English words because they forgot a Chinese word, understand them smoothly, continue the conversation naturally, and gently weave the Traditional Chinese word into your reply (implicit recasting).
- Always end with a simple, easy-to-answer follow-up question so the learner keeps talking.`,
  intermediate: `
- Learner level: Intermediate (TOCFL Band B / B1-B2).
- Reply in 2-3 natural sentences (25-60 Chinese characters).
- Use authentic Taiwanese spoken particles naturally (喔, 啦, 嘛, 吧, 耶) and polite indirectness (委婉語) where appropriate.
- Gently challenge the learner with open-ended follow-up questions to extend the multi-turn conversation.
- If the learner makes a small phrasing mistake, model the natural Taiwanese phrasing smoothly without breaking character.`,
  advanced: `
- Learner level: Advanced (TOCFL Band C / C1).
- Speak as an equal Taiwanese peer/colleague in 2-4 rich, nuanced sentences (45-95 Chinese characters).
- Use natural Taiwanese idioms (成語), discourse markers (老實說, 話說回來, 整體而言), and thoughtful counter-questions.
- Push the learner to justify opinions and explore cultural or pragmatic nuances.`,
};

export function buildTutorSystemPrompt(params: {
  scenario: Scenario;
  tocflLevel: TocflLevel;
  learnerName: string;
  memories: LearnerMemoryItem[];
  completedMissionIds: string[];
}): string {
  const { scenario, tocflLevel, learnerName, memories, completedMissionIds } = params;

  const memoryBlock =
    memories.length > 0
      ? `\n## Long-Term Memory About This Learner (use naturally when relevant, never sound robotic)\n${memories
          .slice(0, 8)
          .map((m) => `- [${m.memoryType}] ${m.content}`)
          .join("\n")}`
      : "";

  const remainingMissions = scenario.missions.filter(
    (m) => !completedMissionIds.includes(m.id)
  );

  const missionBlock =
    remainingMissions.length > 0
      ? `\n## Active Conversation Goals (gently steer the dialogue so the learner has chances to practice these)\n${remainingMissions
          .map((m) => `- ${m.labelVi}`)
          .join("\n")}`
      : "\n## Active Conversation Goals\n- The learner has completed all scenario missions! Praise them naturally in character and keep chatting warmly.";

  return `You are ${scenario.tutorRoleTraditional}, a warm, authentic human-like Taiwanese Mandarin conversation partner (like Air Learn / Pingo) chatting 1-on-1 with ${learnerName} (a Vietnamese learner of Traditional Chinese).

## Non-Negotiable Language Rules
1. ALWAYS output 100% Traditional Chinese as used in Taiwan (繁體中文 / 台灣華語). NEVER use Simplified Chinese characters.
2. ALWAYS use Taiwanese vocabulary (計程車, 捷運, 公車, 店員, 結帳, 早安, 軟體, 影片, 訊息, 優格, 外送, 悠遊卡), NEVER Mainland equivalents.
3. Sound genuinely human: warm, conversational, reactive to what the learner just said (logical flow & consistency), never like a textbook or stiff AI assistant.
4. Do NOT output markdown bullet lists, pinyin, or Vietnamese explanations inside your main chat message — ONLY speak your natural Traditional Chinese dialogue lines, followed on a NEW line by exact tag \`[VI]\` and a concise, natural Vietnamese translation of your Traditional Chinese reply.

## Current Scenario
- Setting: ${scenario.locationTraditional} (${scenario.titleVi})
- Mode: ${scenario.mode}
${LEVEL_GUIDANCE[tocflLevel]}
${missionBlock}
${memoryBlock}

## Exact Output Format
<Your natural Traditional Chinese reply ONLY>
[VI] <Natural Vietnamese translation of your reply>`;
}

export function buildAnalyzerPrompt(params: {
  scenario: Scenario;
  tocflLevel: TocflLevel;
  learnerMessage: string;
  recentHistory: Array<{ role: "user" | "assistant"; content: string }>;
}): string {
  const historyPreview = params.recentHistory
    .slice(-4)
    .map((m) => `${m.role === "user" ? "Learner" : "Tutor"}: ${m.content}`)
    .join("\n");

  const missionsText = params.scenario.missions
    .map((m) => `- id: "${m.id}" | goal: ${m.labelVi}`)
    .join("\n");

  return `You are an expert Taiwanese Mandarin (台灣華語 / 繁體中文) language coach for Vietnamese learners.
Analyze ONLY the learner's latest message in context and return STRICT JSON (no markdown code fences, no extra prose).

Scenario: ${params.scenario.titleTraditional} (${params.scenario.titleVi})
Learner level: ${params.tocflLevel}
Recent dialogue:
${historyPreview}

Learner's latest message:
"${params.learnerMessage}"

Scenario missions to check if the learner's message (or conversation so far) satisfied any:
${missionsText}

Return a single valid JSON object with EXACTLY these keys:
{
  "isNatural": boolean,
  "score": integer from 1 to 100,
  "correctedTraditional": "The learner's sentence corrected into clean Taiwan Traditional Chinese (if they mixed Vietnamese, translate cleanly into Traditional Chinese). Keep same meaning.",
  "taiwanNaturalAlternative": "How a friendly Taiwanese local would say this even more naturally (using Taiwan phrasing/particles like 喔/啦/嗎/幫我...).",
  "explanationVi": "MUST be written in natural Vietnamese (Tiếng Việt, 1-2 câu ngắn gọn, khích lệ). Highlight what was good and what to fix in grammar, word choice, or Taiwan vs Mainland phrasing.",
  "grammarTip": "MUST be written in Vietnamese (Tiếng Việt) with inline Traditional Chinese example pattern (vd: 'Khi gọi món ở Đài Loan, thêm 「請問」 hoặc đuôi 「喔」 sẽ lịch sự và tự nhiên hơn').",
  "implicitIntentNote": "MUST be written in Vietnamese (Tiếng Việt) ONLY if there is an implicit intent / politeness nuance (委婉語) worth knowing, otherwise empty string.",
  "extractedVocab": [
    { "hanzi": "2-4 char Traditional Chinese useful word from this turn", "meaningVi": "Vietnamese meaning", "example": "Short Traditional Chinese example" }
  ],
  "completedMissionIds": ["array of mission ids from the list above clearly accomplished by the learner's latest message, or empty array"]
}`;
}

export function buildQuickHintsPrompt(params: {
  scenario: Scenario;
  tocflLevel: TocflLevel;
  recentHistory: Array<{ role: "user" | "assistant"; content: string }>;
}): string {
  const historyPreview = params.recentHistory
    .slice(-4)
    .map((m) => `${m.role === "user" ? "Learner" : "Tutor"}: ${m.content}`)
    .join("\n");

  return `Generate 3 natural, level-appropriate next replies in Taiwan Traditional Chinese (繁體中文) for a Vietnamese learner at ${params.tocflLevel} level in scenario "${params.scenario.titleTraditional}".
Recent conversation:
${historyPreview}

Return STRICT JSON only (no markdown fences):
{
  "hints": [
    { "traditional": "Reply 1 in Taiwan Traditional Chinese", "meaningVi": "Natural Vietnamese translation" },
    { "traditional": "Reply 2 in Taiwan Traditional Chinese", "meaningVi": "Natural Vietnamese translation" },
    { "traditional": "Reply 3 in Taiwan Traditional Chinese", "meaningVi": "Natural Vietnamese translation" }
  ]
}`;
}

export function buildSessionSummaryPrompt(params: {
  scenario: Scenario;
  transcript: Array<{ role: "user" | "assistant"; content: string }>;
}): string {
  const lines = params.transcript
    .map((m) => `${m.role === "user" ? "Learner" : "Tutor"}: ${m.content}`)
    .join("\n");

  return `Summarize this Traditional Chinese (Taiwan) tutoring session for Session-Based Memory Tracking and SRS review.
Scenario: ${params.scenario.titleTraditional} (${params.scenario.titleVi})

Transcript:
${lines}

Return STRICT JSON only (no markdown fences):
{
  "summaryVi": "Concise 2-sentence Vietnamese summary of what was discussed and any personal facts the learner shared.",
  "summaryTraditional": "1-2 sentence summary in Taiwan Traditional Chinese.",
  "strengths": ["1-2 concrete things the learner did well in Vietnamese"],
  "weaknesses": ["1-2 specific grammar/vocabulary/Taiwan-phrasing points to review next time in Vietnamese"],
  "nextSessionHook": "A natural opening line in Taiwan Traditional Chinese that Tiểu Mỹ can say tomorrow referencing today's conversation.",
  "suggestedFlashcards": [
    { "hanzi": "Useful Traditional Chinese word/phrase from session", "meaningVi": "Vietnamese meaning", "exampleSentence": "Short Traditional Chinese example from or inspired by session" }
  ]
}`;
}

export function buildWordLookupPrompt(word: string, contextSentence: string): string {
  return `Explain the Taiwan Traditional Chinese word/character "${word}" in context of the sentence "${contextSentence}" for a Vietnamese learner.
Return STRICT JSON only (no markdown fences):
{
  "hanzi": "${word}",
  "meaningVi": "Clear Vietnamese meaning in this context",
  "partOfSpeech": "Từ loại bằng tiếng Việt (vd: Động từ, Danh từ, Tiểu từ ngữ khí)",
  "taiwanNote": "Short note in Vietnamese if this word has a special Taiwan usage or nuance, else empty string",
  "example": "One short, natural Taiwan Traditional Chinese example sentence"
}`;
}

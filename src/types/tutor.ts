export type TocflLevel = "beginner" | "intermediate" | "advanced";
export type PhoneticMode = "pinyin" | "zhuyin" | "none";
export type VoiceAccent = "zh-TW" | "zh-CN";
export type MessageRating =
  | "helpful"
  | "too_hard"
  | "too_easy"
  | "not_taiwanese"
  | "simplified_leak";

export interface LearnerProfile {
  displayName: string;
  tocflLevel: TocflLevel;
  phoneticMode: PhoneticMode;
  voiceAccent: VoiceAccent;
  voiceSpeed: number;
  autoTranslate: boolean;
  dailyGoalMinutes: number;
  streakDays: number;
  xpPoints: number;
}

export interface ScenarioMission {
  id: string;
  labelVi: string;
  hintTraditional: string;
}

export interface Scenario {
  id: string;
  titleVi: string;
  titleTraditional: string;
  subtitleVi: string;
  locationTraditional: string;
  tocflLevel: TocflLevel;
  mode: "free_talk" | "roleplay" | "debate";
  tutorRoleTraditional: string;
  tutorRoleVi: string;
  openingTraditional: string;
  openingVi: string;
  missions: ScenarioMission[];
  starterVocab: Array<{
    hanzi: string;
    meaningVi: string;
  }>;
}

export interface GrammarFeedback {
  isNatural: boolean;
  score: number;
  correctedTraditional: string;
  taiwanNaturalAlternative: string;
  explanationVi: string;
  grammarTip: string;
  implicitIntentNote?: string;
  extractedVocab: Array<{
    hanzi: string;
    meaningVi: string;
    example?: string;
  }>;
  completedMissionIds: string[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  contentTraditional: string;
  translationVi?: string;
  feedback?: GrammarFeedback;
  analyzingFeedback?: boolean;
  userRating?: MessageRating;
  createdAt: string;
}

export interface QuickReplyHint {
  traditional: string;
  pinyin: string;
  zhuyin: string;
  meaningVi: string;
}

export interface SessionSummary {
  summaryVi: string;
  summaryTraditional: string;
  strengths: string[];
  weaknesses: string[];
  nextSessionHook: string;
  suggestedFlashcards: Array<{
    hanzi: string;
    meaningVi: string;
    exampleSentence: string;
  }>;
}

export interface ChatSessionRecord {
  id: string;
  remoteId?: number;
  scenarioId: string;
  title: string;
  tocflLevel: TocflLevel;
  messages: ChatMessage[];
  missionsCompleted: string[];
  summary?: SessionSummary;
  updatedAt: string;
}

export interface LearnerMemoryItem {
  id: string;
  memoryType: "fact" | "weakness" | "preference" | "session_summary";
  content: string;
  createdAt: string;
}

export interface FlashcardItem {
  id: string;
  remoteId?: number;
  hanzi: string;
  pinyin: string;
  zhuyin: string;
  meaningVi: string;
  exampleSentence?: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string;
  createdAt: string;
}

export interface PhoneticToken {
  char: string;
  pinyin: string;
  zhuyin: string;
  tone: number;
  isHanzi: boolean;
}

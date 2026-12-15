"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Flame,
  Languages,
  Lightbulb,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  PhoneCall,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  ThumbsUp,
  Flag,
  Volume2,
  ClipboardCheck,
} from "lucide-react";
import { SCENARIOS, getScenarioById } from "@/lib/tutor/scenarios";
import { getPinyinAndZhuyin } from "@/lib/chinese/phonetics";
import { enforceTaiwanTraditional } from "@/lib/chinese/taiwan-guard";
import { lookupLocalTaiwanWord } from "@/lib/chinese/dictionary";
import { calculateNextSrsState, type SrsRating } from "@/lib/tutor/srs";
import {
  isSpeechRecognitionSupported,
  speakChinese,
  startChineseDictation,
} from "@/lib/speech/web-speech";
import { createClient } from "@/lib/supabase/client";
import { ChineseRubyText } from "@/components/ChineseRubyText";
import {
  WordLookupPopover,
  type LookupResult,
} from "@/components/WordLookupPopover";
import { GrammarFeedbackCard } from "@/components/GrammarFeedbackCard";
import { ScenariosView } from "@/components/ScenariosView";
import { FlashcardsView } from "@/components/FlashcardsView";
import { SessionSummaryModal } from "@/components/SessionSummaryModal";
import { VoiceCallOverlay } from "@/components/VoiceCallOverlay";
import {
  SettingsAuthModal,
  type HealthStatus,
} from "@/components/SettingsAuthModal";
import type {
  ChatMessage,
  ChatSessionRecord,
  FlashcardItem,
  GrammarFeedback,
  LearnerMemoryItem,
  LearnerProfile,
  MessageRating,
  PhoneticMode,
  QuickReplyHint,
  Scenario,
  SessionSummary,
} from "@/types/tutor";

type NavTab = "chat" | "scenarios" | "flashcards";

const STORAGE_KEYS = {
  profile: "xiaomei_profile_v1",
  sessions: "xiaomei_sessions_v1",
  flashcards: "xiaomei_flashcards_v1",
  memories: "xiaomei_memories_v1",
};

const DEFAULT_PROFILE: LearnerProfile = {
  displayName: "Bạn học",
  tocflLevel: "beginner",
  phoneticMode: "pinyin",
  voiceAccent: "zh-TW",
  voiceSpeed: 0.9,
  autoTranslate: true,
  dailyGoalMinutes: 10,
  streakDays: 1,
  xpPoints: 40,
};

const STATIC_INIT_ISO = "2026-01-01T00:00:00.000Z";
const STATIC_INIT_CUTOFF_MS = Date.parse("2026-01-02T00:00:00.000Z");

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialSession(
  scenario: Scenario,
  deterministic = false
): ChatSessionRecord {
  const timestamp = deterministic ? STATIC_INIT_ISO : new Date().toISOString();
  return {
    id: deterministic ? `sess_init_${scenario.id}` : makeId("sess"),
    scenarioId: scenario.id,
    title: scenario.titleVi,
    tocflLevel: scenario.tocflLevel,
    missionsCompleted: [],
    updatedAt: timestamp,
    messages: [
      {
        id: deterministic ? `msg_init_${scenario.id}` : makeId("msg"),
        role: "assistant",
        contentTraditional: scenario.openingTraditional,
        translationVi: scenario.openingVi,
        createdAt: timestamp,
      },
    ],
  };
}

function createStarterFlashcards(): FlashcardItem[] {
  const starters = [
    {
      hanzi: "不好意思",
      meaningVi: "Xin lỗi / Làm phiền một chút (cửa miệng ở Đài Loan)",
      exampleSentence: "不好意思，請問捷運站怎麼走？",
    },
    {
      hanzi: "微糖少冰",
      meaningVi: "Ít đường, ít đá (gọi trà sữa chuẩn Đài Loan)",
      exampleSentence: "我要一杯珍珠奶茶，微糖少冰。",
    },
    {
      hanzi: "捷運",
      meaningVi: "Tàu điện ngầm (MRT Đài Loan)",
      exampleSentence: "搭捷運去台北101很方便喔！",
    },
  ];
  return starters.map((s, idx) => {
    const ph = getPinyinAndZhuyin(s.hanzi);
    return {
      id: `starter_card_${idx}`,
      hanzi: s.hanzi,
      pinyin: ph.pinyin,
      zhuyin: ph.zhuyin,
      meaningVi: s.meaningVi,
      exampleSentence: s.exampleSentence,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewAt: STATIC_INIT_ISO,
      createdAt: STATIC_INIT_ISO,
    };
  });
}

export function TutorWorkspace() {
  const [activeTab, setActiveTab] = useState<NavTab>("chat");
  const [profile, setProfile] = useState<LearnerProfile>(DEFAULT_PROFILE);
  const [sessions, setSessions] = useState<ChatSessionRecord[]>(() => [
    createInitialSession(SCENARIOS[0], true),
  ]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>(() =>
    createStarterFlashcards()
  );
  const [memories, setMemories] = useState<LearnerMemoryItem[]>([
    {
      id: "mem_welcome",
      memoryType: "preference",
      content: "Đang luyện giao tiếp Tiếng Trung Phồn thể chuẩn Đài Loan (台灣華語).",
      createdAt: STATIC_INIT_ISO,
    },
  ]);

  const [nowMs, setNowMs] = useState<number>(STATIC_INIT_CUTOFF_MS);
  const [inputValue, setInputValue] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [demoModeBanner, setDemoModeBanner] = useState(false);

  const [hints, setHints] = useState<QuickReplyHint[]>([]);
  const [loadingHints, setLoadingHints] = useState(false);
  const [revealedTranslations, setRevealedTranslations] = useState<Set<string>>(
    () => new Set()
  );

  // Tap-to-Lookup Popover
  const [lookupState, setLookupState] = useState<{
    open: boolean;
    loading: boolean;
    word: string;
    result: LookupResult | null;
  }>({ open: false, loading: false, word: "", result: null });

  // Voice Dictation
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const stopDictationRef = useRef<(() => void) | null>(null);

  // Modals & Health
  const [voiceCallOpen, setVoiceCallOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [probingHealth, setProbingHealth] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [summarizing, setSummarizing] = useState(false);
  const [activeSummaryModal, setActiveSummaryModal] =
    useState<SessionSummary | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const hydratedRef = useRef(false);

  const activeSession = useMemo(() => {
    return (
      sessions.find((s) => s.id === activeSessionId) ??
      sessions[0] ??
      createInitialSession(SCENARIOS[0], true)
    );
  }, [sessions, activeSessionId]);

  const activeScenario = useMemo(
    () => getScenarioById(activeSession.scenarioId),
    [activeSession.scenarioId]
  );

  const latestAssistantMessage = useMemo(() => {
    for (let i = activeSession.messages.length - 1; i >= 0; i--) {
      const m = activeSession.messages[i];
      if (m.role === "assistant" && m.contentTraditional) return m;
    }
    return null;
  }, [activeSession.messages]);

  const latestUserFeedback = useMemo(() => {
    for (let i = activeSession.messages.length - 1; i >= 0; i--) {
      const m = activeSession.messages[i];
      if (m.role === "user" && m.feedback) return m.feedback;
    }
    return null;
  }, [activeSession.messages]);

  const savedHanziSet = useMemo(
    () => new Set(flashcards.map((f) => f.hanzi)),
    [flashcards]
  );

  const dueCount = useMemo(
    () =>
      flashcards.filter((c) => new Date(c.nextReviewAt).getTime() <= nowMs)
        .length,
    [flashcards, nowMs]
  );

  // Hydrate from localStorage on mount (deferred callback satisfies React 19 lint)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setNowMs(Date.now());
      try {
        const savedProfile = localStorage.getItem(STORAGE_KEYS.profile);
        if (savedProfile) setProfile(JSON.parse(savedProfile));

        const savedSessions = localStorage.getItem(STORAGE_KEYS.sessions);
        if (savedSessions) {
          const parsed = JSON.parse(savedSessions) as ChatSessionRecord[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setSessions(parsed);
            setActiveSessionId(parsed[0].id);
          }
        }

        const savedCards = localStorage.getItem(STORAGE_KEYS.flashcards);
        if (savedCards) {
          const parsed = JSON.parse(savedCards) as FlashcardItem[];
          if (Array.isArray(parsed)) setFlashcards(parsed);
        }

        const savedMemories = localStorage.getItem(STORAGE_KEYS.memories);
        if (savedMemories) {
          const parsed = JSON.parse(savedMemories) as LearnerMemoryItem[];
          if (Array.isArray(parsed)) setMemories(parsed);
        }
      } catch {
        // Ignore storage parse errors
      } finally {
        hydratedRef.current = true;
      }
    }, 0);

    const clock = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(clock);
    };
  }, []);

  // Persist to localStorage
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
      localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions.slice(0, 15)));
      localStorage.setItem(STORAGE_KEYS.flashcards, JSON.stringify(flashcards));
      localStorage.setItem(STORAGE_KEYS.memories, JSON.stringify(memories));
    } catch {
      // Ignore quota errors
    }
  }, [profile, sessions, flashcards, memories]);

  const fetchHealth = useCallback(async (probe = false) => {
    setProbingHealth(true);
    try {
      const res = await fetch(`/api/health${probe ? "?probe=1" : ""}`);
      if (res.ok) {
        const data = (await res.json()) as HealthStatus;
        setHealth(data);
        setDemoModeBanner(!data.omniroute.configured);
      }
    } catch {
      // ignore
    } finally {
      setProbingHealth(false);
    }
  }, []);

  const refreshSupabaseAuthAndSync = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    setUserEmail(user?.email ?? null);

    if (user) {
      try {
        const res = await fetch("/api/sync/state");
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.schemaReady && data.profile) {
            setProfile({
              displayName: data.profile.display_name,
              tocflLevel: data.profile.tocfl_level,
              phoneticMode: data.profile.phonetic_mode,
              voiceAccent: data.profile.voice_accent,
              voiceSpeed: Number(data.profile.voice_speed),
              autoTranslate: data.profile.auto_translate,
              dailyGoalMinutes: data.profile.daily_goal_minutes,
              streakDays: data.profile.streak_days,
              xpPoints: data.profile.xp_points,
            });
          }
        }
      } catch {
        // non-blocking
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/health");
        if (res.ok && active) {
          const data = (await res.json()) as HealthStatus;
          setHealth(data);
          setDemoModeBanner(!data.omniroute.configured);
        }
      } catch {
        // ignore
      }
      if (active) {
        await refreshSupabaseAuthAndSync();
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshSupabaseAuthAndSync]);

  // Auto-scroll on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession.messages.length, isStreaming]);

  const syncToSupabase = useCallback(async (payload: Record<string, unknown>) => {
    if (!userEmail) return;
    try {
      await fetch("/api/sync/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      // local state already saved
    }
  }, [userEmail]);

  const updateActiveSession = useCallback(
    (updater: (session: ChatSessionRecord) => ChatSessionRecord) => {
      setSessions((prev) => {
        const targetId = activeSession.id;
        return prev.map((s) => (s.id === targetId ? updater(s) : s));
      });
    },
    [activeSession.id]
  );

  const handleUpdateProfile = (next: LearnerProfile) => {
    setProfile(next);
    syncToSupabase({ action: "upsert_profile", profile: next });
  };

  const handleSaveFlashcard = useCallback(
    (item: {
      hanzi: string;
      meaningVi: string;
      pinyin?: string;
      zhuyin?: string;
      exampleSentence?: string;
    }) => {
      const cleanHanzi = enforceTaiwanTraditional(item.hanzi.trim());
      if (!cleanHanzi) return;

      const phonetics =
        item.pinyin && item.zhuyin
          ? { pinyin: item.pinyin, zhuyin: item.zhuyin }
          : getPinyinAndZhuyin(cleanHanzi);

      const now = new Date().toISOString();
      const newCard: FlashcardItem = {
        id: makeId("card"),
        hanzi: cleanHanzi,
        pinyin: phonetics.pinyin,
        zhuyin: phonetics.zhuyin,
        meaningVi: item.meaningVi,
        exampleSentence: item.exampleSentence,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        nextReviewAt: now,
        createdAt: now,
      };

      setFlashcards((prev) => {
        if (prev.some((c) => c.hanzi === cleanHanzi)) return prev;
        return [newCard, ...prev];
      });

      syncToSupabase({
        action: "upsert_flashcard",
        card: {
          hanzi: newCard.hanzi,
          pinyin: newCard.pinyin,
          zhuyin: newCard.zhuyin,
          meaningVi: newCard.meaningVi,
          exampleSentence: newCard.exampleSentence,
          easeFactor: newCard.easeFactor,
          intervalDays: newCard.intervalDays,
          repetitions: newCard.repetitions,
          nextReviewAt: newCard.nextReviewAt,
        },
      });
    },
    [syncToSupabase]
  );

  const handleReviewCard = (cardId: string, rating: SrsRating) => {
    setFlashcards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) return card;
        const next = calculateNextSrsState(card, rating);
        const updated = { ...card, ...next };
        syncToSupabase({
          action: "upsert_flashcard",
          card: {
            hanzi: updated.hanzi,
            pinyin: updated.pinyin,
            zhuyin: updated.zhuyin,
            meaningVi: updated.meaningVi,
            exampleSentence: updated.exampleSentence,
            easeFactor: updated.easeFactor,
            intervalDays: updated.intervalDays,
            repetitions: updated.repetitions,
            nextReviewAt: updated.nextReviewAt,
          },
        });
        return updated;
      })
    );
    setProfile((prev) => ({ ...prev, xpPoints: prev.xpPoints + 5 }));
  };

  const handleAddMemory = useCallback(
    (memoryType: LearnerMemoryItem["memoryType"], content: string) => {
      const item: LearnerMemoryItem = {
        id: makeId("mem"),
        memoryType,
        content,
        createdAt: new Date().toISOString(),
      };
      setMemories((prev) => [item, ...prev.slice(0, 24)]);
      syncToSupabase({ action: "add_memory", memoryType, content });
    },
    [syncToSupabase]
  );

  const handleSelectScenario = (scenario: Scenario) => {
    const newSess = createInitialSession(scenario);

    // If we have a previous session hook in memory for free talk, weave it naturally!
    const latestHook = memories.find((m) => m.memoryType === "session_summary");
    if (scenario.id === "free-talk-taipei" && latestHook) {
      newSess.messages[0] = {
        ...newSess.messages[0],
        contentTraditional: enforceTaiwanTraditional(
          `哈囉 ${profile.displayName}！歡迎回來喔～我記得你之前提到過的事耶，今天想聊點什麼新鮮事嗎？`
        ),
        translationVi: `Chào ${profile.displayName}! Chào mừng quay lại nha~ Mình vẫn nhớ chuyện lần trước tụi mình nói đó, hôm nay bạn muốn tán gẫu chuyện gì mới mẻ không?`,
      };
    }

    setSessions((prev) => [newSess, ...prev]);
    setActiveSessionId(newSess.id);
    setHints([]);
    setStreamError(null);
    setActiveTab("chat");
  };

  const handleResumeSession = (session: ChatSessionRecord) => {
    setActiveSessionId(session.id);
    setHints([]);
    setStreamError(null);
    setActiveTab("chat");
  };

  const handleCharacterClick = async (
    char: string,
    index: number,
    fullText: string
  ) => {
    const localHit = lookupLocalTaiwanWord(fullText, index);
    if (localHit) {
      const ph = getPinyinAndZhuyin(localHit.hanzi);
      setLookupState({
        open: true,
        loading: false,
        word: localHit.hanzi,
        result: {
          ...localHit,
          pinyin: ph.pinyin,
          zhuyin: ph.zhuyin,
        },
      });
      return;
    }

    setLookupState({ open: true, loading: true, word: char, result: null });
    try {
      const res = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: char,
          contextSentence: fullText,
          clickedIndex: index,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setLookupState({
          open: true,
          loading: false,
          word: data.entry.hanzi,
          result: data.entry as LookupResult,
        });
        return;
      }
    } catch {
      // Fall through to phonetic fallback
    }

    const fallbackPh = getPinyinAndZhuyin(char);
    setLookupState({
      open: true,
      loading: false,
      word: char,
      result: {
        hanzi: char,
        pinyin: fallbackPh.pinyin,
        zhuyin: fallbackPh.zhuyin,
        meaningVi: "Chữ Phồn thể trong ngữ cảnh câu — bấm lưu thẻ để ôn tập.",
        partOfSpeech: "Chữ Hán",
        example: fullText,
      },
    });
  };

  const handleSendMessage = async (
    overrideText?: string
  ): Promise<{ traditional: string; translationVi?: string; error?: string }> => {
    const text = (overrideText ?? inputValue).trim();
    if (!text || isStreaming) {
      return { traditional: "" };
    }

    setInputValue("");
    setHints([]);
    setStreamError(null);

    const userMsgId = makeId("msg_u");
    const assistantMsgId = makeId("msg_a");
    const nowIso = new Date().toISOString();

    const userMsg: ChatMessage = {
      id: userMsgId,
      role: "user",
      contentTraditional: text,
      analyzingFeedback: true,
      createdAt: nowIso,
    };

    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      contentTraditional: "",
      createdAt: nowIso,
    };

    const historyForApi = [
      ...activeSession.messages.map((m) => ({
        role: m.role,
        content: m.contentTraditional,
      })),
      { role: "user" as const, content: text },
    ];

    updateActiveSession((sess) => ({
      ...sess,
      updatedAt: nowIso,
      messages: [...sess.messages, userMsg, assistantPlaceholder],
    }));

    setIsStreaming(true);

    // 1. Run parallel inline grammar + Taiwan phrasing + mission analyzer
    fetch("/api/chat/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scenarioId: activeScenario.id,
        tocflLevel: profile.tocflLevel,
        learnerMessage: text,
        recentHistory: historyForApi.slice(-5),
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const feedback = data?.feedback as GrammarFeedback | undefined;
        updateActiveSession((sess) => {
          const mergedMissions = Array.from(
            new Set([
              ...sess.missionsCompleted,
              ...(feedback?.completedMissionIds ?? []),
            ])
          );
          return {
            ...sess,
            missionsCompleted: mergedMissions,
            messages: sess.messages.map((m) =>
              m.id === userMsgId
                ? { ...m, feedback, analyzingFeedback: false }
                : m
            ),
          };
        });
      })
      .catch(() => {
        updateActiveSession((sess) => ({
          ...sess,
          messages: sess.messages.map((m) =>
            m.id === userMsgId ? { ...m, analyzingFeedback: false } : m
          ),
        }));
      });

    let finalTraditional = "";
    let finalTranslationVi = "";
    let finalError: string | undefined;

    // 2. Stream main 1-vs-1 Traditional Chinese reply from OmniRoute
    try {
      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: activeScenario.id,
          tocflLevel: profile.tocflLevel,
          learnerName: profile.displayName,
          messages: historyForApi,
          memories: memories.slice(0, 8),
          completedMissionIds: activeSession.missionsCompleted,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error("Không nhận được phản hồi streaming từ server.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const rawEvent of events) {
          const line = rawEvent.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const evt = JSON.parse(jsonStr) as {
              type: "delta" | "done" | "error";
              traditional?: string;
              translationVi?: string;
              demoMode?: boolean;
              error?: string;
            };

            if (typeof evt.demoMode === "boolean") {
              setDemoModeBanner(evt.demoMode);
            }

            if (evt.type === "delta" && evt.traditional) {
              finalTraditional = evt.traditional;
              updateActiveSession((sess) => ({
                ...sess,
                messages: sess.messages.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, contentTraditional: evt.traditional! }
                    : m
                ),
              }));
            } else if (evt.type === "done") {
              finalTraditional = evt.traditional || finalTraditional;
              finalTranslationVi = evt.translationVi || "";
              updateActiveSession((sess) => ({
                ...sess,
                updatedAt: new Date().toISOString(),
                messages: sess.messages.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        contentTraditional:
                          evt.traditional || m.contentTraditional,
                        translationVi: evt.translationVi || "",
                      }
                    : m
                ),
              }));
              setProfile((prev) => ({
                ...prev,
                xpPoints: prev.xpPoints + 10,
              }));
            } else if (evt.type === "error") {
              finalError = evt.error || "Có lỗi khi gọi OmniRoute.";
              setStreamError(finalError);
            }
          } catch {
            // ignore malformed SSE chunk
          }
        }
      }
    } catch (err) {
      finalError =
        err instanceof Error ? err.message : "Lỗi kết nối mạng tới Backend.";
      setStreamError(finalError);
      updateActiveSession((sess) => ({
        ...sess,
        messages: sess.messages.filter((m) => m.id !== assistantMsgId),
      }));
    } finally {
      setIsStreaming(false);
    }

    return {
      traditional: finalTraditional,
      translationVi: finalTranslationVi,
      error: finalError,
    };
  };

  const handleFetchHints = async () => {
    if (loadingHints) return;
    setLoadingHints(true);
    try {
      const res = await fetch("/api/chat/hints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: activeScenario.id,
          tocflLevel: profile.tocflLevel,
          recentHistory: activeSession.messages.slice(-5).map((m) => ({
            role: m.role,
            content: m.contentTraditional,
          })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setHints(data.hints ?? []);
      }
    } finally {
      setLoadingHints(false);
    }
  };

  const handleSummarizeSession = async () => {
    if (summarizing || activeSession.messages.length < 2) return;
    setSummarizing(true);
    try {
      const res = await fetch("/api/chat/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: activeScenario.id,
          transcript: activeSession.messages.map((m) => ({
            role: m.role,
            content: m.contentTraditional,
          })),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const summary = data.summary as SessionSummary;
        updateActiveSession((sess) => ({ ...sess, summary }));
        setActiveSummaryModal(summary);
      }
    } finally {
      setSummarizing(false);
    }
  };

  const handleSaveSummaryAndClose = () => {
    if (!activeSummaryModal) return;
    handleAddMemory("session_summary", activeSummaryModal.summaryVi);
    for (const w of activeSummaryModal.weaknesses.slice(0, 2)) {
      handleAddMemory("weakness", w);
    }
    for (const card of activeSummaryModal.suggestedFlashcards) {
      handleSaveFlashcard({
        hanzi: card.hanzi,
        meaningVi: card.meaningVi,
        exampleSentence: card.exampleSentence,
      });
    }
    syncToSupabase({
      action: "save_session_summary",
      scenarioId: activeScenario.id,
      title: activeScenario.titleVi,
      tocflLevel: profile.tocflLevel,
      summaryVi: activeSummaryModal.summaryVi,
      summaryTraditional: activeSummaryModal.summaryTraditional,
      nextSessionHook: activeSummaryModal.nextSessionHook,
      missionsCompleted: activeSession.missionsCompleted,
      turnCount: activeSession.messages.length,
    });
    setActiveSummaryModal(null);
  };

  const handleRateMessage = (msgId: string, rating: MessageRating) => {
    updateActiveSession((sess) => ({
      ...sess,
      messages: sess.messages.map((m) =>
        m.id === msgId ? { ...m, userRating: rating } : m
      ),
    }));
  };

  const handleToggleVoiceInput = () => {
    setSpeechError(null);
    if (isListening) {
      stopDictationRef.current?.();
      stopDictationRef.current = null;
      setIsListening(false);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setSpeechError(
        "Trình duyệt này chưa bật Web Speech Recognition. Bạn hãy thử Chrome/Edge hoặc gõ trực tiếp nhé."
      );
      return;
    }

    setIsListening(true);
    stopDictationRef.current = startChineseDictation({
      accent: profile.voiceAccent,
      onTranscript: (transcript) => {
        setInputValue(enforceTaiwanTraditional(transcript));
      },
      onEnd: () => {
        setIsListening(false);
        stopDictationRef.current = null;
      },
      onError: (msg) => {
        setSpeechError(msg);
        setIsListening(false);
        stopDictationRef.current = null;
      },
    });
  };

  const cyclePhoneticMode = () => {
    const order: PhoneticMode[] = ["pinyin", "zhuyin", "none"];
    const next = order[(order.indexOf(profile.phoneticMode) + 1) % order.length];
    handleUpdateProfile({ ...profile, phoneticMode: next });
  };

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Desktop Editorial Sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col justify-between border-r border-[#E6DDD0] bg-[#F7F2E8]/85 p-5 md:flex">
        <div>
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="relative h-11 w-11 overflow-hidden rounded-2xl border border-[#DFD5C5] shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/tutor-xiaomei.jpg"
                alt="Tiểu Mỹ AI Tutor"
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <div className="font-tc-serif text-lg font-bold leading-tight text-[#1E1B18]">
                小美華語
              </div>
              <div className="text-[11px] font-medium text-[#6E6358]">
                AI Trò chuyện 1-vs-1 · 台灣繁體
              </div>
            </div>
          </div>

          {/* Primary Nav */}
          <nav className="mt-7 space-y-1.5" aria-label="Điều hướng chính">
            {(
              [
                {
                  id: "chat",
                  label: "Trò chuyện 1-vs-1",
                  icon: MessageCircle,
                },
                {
                  id: "scenarios",
                  label: "Kịch bản Đài Loan",
                  icon: Compass,
                },
                {
                  id: "flashcards",
                  label: "Flashcard SRS & Trí nhớ",
                  icon: BookOpen,
                  badge: dueCount > 0 ? dueCount : undefined,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#1E1B18] text-white shadow-xs"
                      : "text-[#5B5147] hover:bg-[#EFE7DB] hover:text-[#1E1B18]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {"badge" in item && item.badge ? (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        active
                          ? "bg-[#C2412D] text-white"
                          : "bg-[#C2412D]/15 text-[#A53322]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Compact Progress Card */}
          <div className="mt-7 rounded-2xl border border-[#E6DDD0] bg-white p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#C2412D]">
                <Flame className="h-4 w-4" />
                {profile.streakDays} ngày liên tiếp
              </span>
              <span className="font-semibold text-[#2B6B57]">
                {profile.xpPoints} XP
              </span>
            </div>
            <div className="mt-2.5 text-[11px] text-[#6E6358]">
              Cấp độ:{" "}
              <strong className="text-[#1E1B18]">
                {profile.tocflLevel === "beginner"
                  ? "Sơ cấp (TOCFL A)"
                  : profile.tocflLevel === "intermediate"
                  ? "Trung cấp (TOCFL B)"
                  : "Nâng cao (TOCFL C)"}
              </strong>
            </div>
            <div className="mt-1 text-[11px] text-[#6E6358]">
              Trí nhớ Tiểu Mỹ:{" "}
              <strong className="text-[#1E1B18]">{memories.length} ghi nhớ</strong>
            </div>
          </div>
        </div>

        {/* Bottom Gateway & Settings */}
        <div className="space-y-2.5 pt-4">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl border border-[#E6DDD0] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1E1B18] transition-colors hover:bg-[#FBF8F3] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-[#6E6358]" />
              Cài đặt & Tài khoản
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                health?.omniroute.configured ? "bg-[#2B6B57]" : "bg-[#C4842E]"
              }`}
              title={
                health?.omniroute.configured
                  ? "OmniRoute đã cấu hình"
                  : "Đang ở chế độ xem trước"
              }
            />
          </button>
          <div className="px-1 text-[10px] leading-relaxed text-[#8B7F71]">
            Gateway: OmniRoute (<code>{health?.omniroute.model || "auto"}</code>) ·{" "}
            {userEmail ? "Supabase Sync" : "Guest Local"}
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex min-h-screen flex-1 flex-col pb-16 md:h-screen md:min-h-0 md:pb-0">
        {activeTab === "scenarios" && (
          <div className="flex-1 overflow-y-auto">
            <ScenariosView
              activeScenarioId={activeScenario.id}
              recentSessions={sessions}
              onSelectScenario={handleSelectScenario}
              onResumeSession={handleResumeSession}
            />
          </div>
        )}

        {activeTab === "flashcards" && (
          <div className="flex-1 overflow-y-auto">
            <FlashcardsView
              flashcards={flashcards}
              memories={memories}
              nowMs={nowMs}
              accent={profile.voiceAccent}
              speed={profile.voiceSpeed}
              onReviewCard={handleReviewCard}
              onDeleteCard={(id) =>
                setFlashcards((prev) => prev.filter((c) => c.id !== id))
              }
              onAddMemory={handleAddMemory}
              onDeleteMemory={(id) =>
                setMemories((prev) => prev.filter((m) => m.id !== id))
              }
            />
          </div>
        )}

        {activeTab === "chat" && (
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Top Conversation Header */}
            <header className="shrink-0 border-b border-[#E6DDD0] bg-[#FBF8F3]/95 px-4 py-3 backdrop-blur-xs sm:px-6">
              <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#DFD5C5]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/tutor-xiaomei.jpg"
                      alt="Tiểu Mỹ"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1 className="truncate text-sm font-bold text-[#1E1B18] sm:text-base">
                        {activeScenario.titleVi}
                      </h1>
                      <span className="hidden rounded-full bg-[#F3EDE2] px-2 py-0.5 text-[10px] font-semibold text-[#6E6358] sm:inline-block">
                        OmniRoute · {health?.omniroute.model || "auto"}
                      </span>
                    </div>
                    <p className="truncate font-tc text-xs text-[#6E6358]">
                      {activeScenario.tutorRoleTraditional} ·{" "}
                      {activeScenario.locationTraditional}
                    </p>
                  </div>
                </div>

                {/* Quick Controls */}
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    id="voice-call-btn"
                    type="button"
                    onClick={() => setVoiceCallOpen(true)}
                    title="Mở chế độ đối thoại giọng nói liên tục (nghe và trả lời)"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2B6B57] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#225646] cursor-pointer"
                  >
                    <PhoneCall className="h-3.5 w-3.5" />
                    <span>Đối thoại</span>
                  </button>

                  <button
                    type="button"
                    onClick={cyclePhoneticMode}
                    title="Đổi chế độ phiên âm: Pinyin / Zhuyin 注音 / Ẩn"
                    className="rounded-xl border border-[#DFD5C5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1E1B18] transition-colors hover:bg-[#F3EDE2] cursor-pointer"
                  >
                    {profile.phoneticMode === "pinyin"
                      ? "Pinyin"
                      : profile.phoneticMode === "zhuyin"
                      ? "注音"
                      : "Ẩn âm"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateProfile({
                        ...profile,
                        autoTranslate: !profile.autoTranslate,
                      })
                    }
                    title="Bật/tắt dịch tiếng Việt"
                    className={`rounded-xl border p-1.5 transition-colors cursor-pointer ${
                      profile.autoTranslate
                        ? "border-[#2B6B57]/35 bg-[#F4F8F6] text-[#2B6B57]"
                        : "border-[#DFD5C5] bg-white text-[#6E6358]"
                    }`}
                  >
                    <Languages className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleSummarizeSession}
                    disabled={summarizing || activeSession.messages.length < 2}
                    title="Tóm tắt phiên học & lưu trí nhớ"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#1E1B18] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#352F29] disabled:opacity-40 cursor-pointer"
                  >
                    {summarizing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ClipboardCheck className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">Tổng kết</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectScenario(activeScenario)}
                    title="Bắt đầu lại tình huống này"
                    className="rounded-xl border border-[#DFD5C5] bg-white p-1.5 text-[#6E6358] hover:bg-[#F3EDE2] cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    aria-label="Mở cài đặt"
                    className="rounded-xl border border-[#DFD5C5] bg-white p-1.5 text-[#6E6358] hover:bg-[#F3EDE2] md:hidden cursor-pointer"
                  >
                    <Settings className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Mission Checklist Bar */}
              {activeScenario.missions.length > 0 && (
                <div className="mx-auto mt-2.5 flex max-w-3xl gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
                  {activeScenario.missions.map((mission) => {
                    const done = activeSession.missionsCompleted.includes(
                      mission.id
                    );
                    return (
                      <div
                        key={mission.id}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          done
                            ? "border-[#2B6B57]/30 bg-[#F4F8F6] text-[#2B6B57]"
                            : "border-[#E6DDD0] bg-white text-[#6E6358]"
                        }`}
                      >
                        <CheckCircle2
                          className={`h-3.5 w-3.5 ${
                            done ? "text-[#2B6B57]" : "text-[#CFC4B4]"
                          }`}
                        />
                        <span>{mission.labelVi}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Subtle Demo Mode Notice */}
              {demoModeBanner && (
                <div className="mx-auto mt-2.5 flex max-w-3xl items-center justify-between gap-2 rounded-xl bg-[#FDF6EB] px-3 py-1.5 text-[11px] text-[#8C5B18]">
                  <span>
                    Đang chạy chế độ xem trước — thêm <code>OMNIROUTE_API_KEY</code> vào{" "}
                    <code>.env.local</code> để hội thoại trực tiếp với OmniRoute Railway của bạn.
                  </span>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="shrink-0 font-bold underline cursor-pointer"
                  >
                    Kiểm tra
                  </button>
                </div>
              )}
            </header>

            {/* Chat Message Thread */}
            <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
              <div className="mx-auto flex max-w-3xl flex-col gap-5">
                {activeSession.messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const showTranslation =
                    profile.autoTranslate || revealedTranslations.has(msg.id);

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`flex max-w-[92%] items-end gap-2.5 sm:max-w-[82%] ${
                          isUser ? "flex-row-reverse" : "flex-row"
                        }`}
                      >
                        {!isUser && (
                          <div className="hidden h-8 w-8 shrink-0 overflow-hidden rounded-full border border-[#DFD5C5] sm:block">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/images/tutor-xiaomei.jpg"
                              alt="Tiểu Mỹ"
                              className="h-full w-full object-cover"
                            />
                          </div>
                        )}

                        <div
                          className={`rounded-2xl px-4 py-3 ${
                            isUser
                              ? "rounded-br-md bg-[#1E1B18] text-[#FBF8F3] shadow-[0_6px_18px_rgba(30,27,24,0.12)]"
                              : "rounded-bl-md border border-[#E6DDD0] bg-white text-[#1E1B18] shadow-[0_4px_14px_rgba(30,27,24,0.04)]"
                          }`}
                        >
                          {msg.contentTraditional ? (
                            isUser ? (
                              <p className="font-tc text-[15px] leading-relaxed">
                                {msg.contentTraditional}
                              </p>
                            ) : (
                              <div className="text-[17px]">
                                <ChineseRubyText
                                  text={msg.contentTraditional}
                                  phoneticMode={profile.phoneticMode}
                                  onCharacterClick={handleCharacterClick}
                                />
                              </div>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs text-[#8B7F71]">
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C2412D]" />
                              Tiểu Mỹ đang trả lời...
                            </span>
                          )}

                          {/* Assistant Translation & Audio Actions */}
                          {!isUser && msg.contentTraditional && (
                            <>
                              {msg.translationVi && showTranslation && (
                                <p className="mt-2 border-t border-[#F3EDE2] pt-2 text-xs leading-relaxed text-[#6E6358]">
                                  {msg.translationVi}
                                </p>
                              )}

                              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#F7F2E8] pt-2 text-[11px] text-[#8B7F71]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    speakChinese(
                                      msg.contentTraditional,
                                      profile.voiceAccent,
                                      profile.voiceSpeed
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-[#5B5147] hover:bg-[#F3EDE2] cursor-pointer"
                                >
                                  <Volume2 className="h-3.5 w-3.5 text-[#C2412D]" />
                                  Nghe
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    speakChinese(
                                      msg.contentTraditional,
                                      profile.voiceAccent,
                                      0.68
                                    )
                                  }
                                  className="rounded-lg px-2 py-1 font-medium hover:bg-[#F3EDE2] cursor-pointer"
                                >
                                  Đọc chậm
                                </button>

                                {msg.translationVi && !profile.autoTranslate && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRevealedTranslations((prev) => {
                                        const next = new Set(prev);
                                        if (next.has(msg.id)) next.delete(msg.id);
                                        else next.add(msg.id);
                                        return next;
                                      })
                                    }
                                    className="rounded-lg px-2 py-1 font-medium hover:bg-[#F3EDE2] cursor-pointer"
                                  >
                                    {showTranslation ? "Ẩn dịch" : "Dịch Việt"}
                                  </button>
                                )}

                                <div className="ml-auto flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleRateMessage(msg.id, "helpful")}
                                    title="Phản hồi tự nhiên, hữu ích"
                                    className={`rounded-md p-1 transition-colors cursor-pointer ${
                                      msg.userRating === "helpful"
                                        ? "bg-[#2B6B57]/12 text-[#2B6B57]"
                                        : "hover:bg-[#F3EDE2]"
                                    }`}
                                  >
                                    <ThumbsUp className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRateMessage(msg.id, "not_taiwanese")
                                    }
                                    title="Báo chưa tự nhiên kiểu Đài / quá khó"
                                    className={`rounded-md p-1 transition-colors cursor-pointer ${
                                      msg.userRating === "not_taiwanese"
                                        ? "bg-[#C2412D]/12 text-[#C2412D]"
                                        : "hover:bg-[#F3EDE2]"
                                    }`}
                                  >
                                    <Flag className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Inline Grammar & Taiwan Phrasing Card under Learner Turn */}
                      {isUser && msg.analyzingFeedback && (
                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#8B7F71]">
                          <Loader2 className="h-3 w-3 animate-spin text-[#C4842E]" />
                          Đang chấm ngữ pháp & sắc thái Đài Loan...
                        </div>
                      )}

                      {isUser && msg.feedback && (
                        <GrammarFeedbackCard
                          feedback={msg.feedback}
                          accent={profile.voiceAccent}
                          speed={profile.voiceSpeed}
                          savedHanziSet={savedHanziSet}
                          onSaveVocab={(v) =>
                            handleSaveFlashcard({
                              hanzi: v.hanzi,
                              meaningVi: v.meaningVi,
                              exampleSentence: v.example || msg.contentTraditional,
                            })
                          }
                        />
                      )}
                    </div>
                  );
                })}

                {streamError && (
                  <div className="rounded-2xl border border-[#C2412D]/30 bg-[#FDF2F0] px-4 py-3 text-xs text-[#A53322]">
                    {streamError}
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            </div>

            {/* Bottom Composer Dock */}
            <div className="shrink-0 border-t border-[#E6DDD0] bg-[#FBF8F3] px-4 py-3 sm:px-6">
              <div className="mx-auto max-w-3xl">
                {/* Quick Reply Hints Strip */}
                {hints.length > 0 && (
                  <div className="mb-2.5 flex flex-wrap gap-2">
                    {hints.map((h, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSendMessage(h.traditional)}
                        className="group rounded-2xl border border-[#DFD5C5] bg-white px-3 py-2 text-left transition-all hover:border-[#C2412D] hover:bg-[#FFF9F7] cursor-pointer"
                      >
                        <div className="font-tc text-xs font-semibold text-[#1E1B18] group-hover:text-[#A53322]">
                          {h.traditional}
                        </div>
                        <div className="mt-0.5 text-[10px] text-[#8B7F71]">
                          {profile.phoneticMode === "zhuyin" ? h.zhuyin : h.pinyin} ·{" "}
                          {h.meaningVi}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {speechError && (
                  <p className="mb-2 text-[11px] text-[#A53322]">{speechError}</p>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="flex items-end gap-2"
                >
                  <button
                    type="button"
                    onClick={handleFetchHints}
                    disabled={loadingHints || isStreaming}
                    title="Gợi ý 3 câu trả lời phù hợp ngữ cảnh"
                    className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-2xl border border-[#DFD5C5] bg-white px-3 text-xs font-semibold text-[#5B5147] transition-colors hover:border-[#C4842E] hover:text-[#8C5B18] disabled:opacity-40 cursor-pointer"
                  >
                    {loadingHints ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#C4842E]" />
                    ) : (
                      <Lightbulb className="h-4 w-4 text-[#C4842E]" />
                    )}
                    <span className="hidden sm:inline">Gợi ý</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleVoiceInput}
                    title={
                      isListening
                        ? "Đang nghe — nhấn để dừng"
                        : `Nói tiếng Trung (${profile.voiceAccent})`
                    }
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-all cursor-pointer ${
                      isListening
                        ? "border-[#C2412D] bg-[#C2412D] text-white shadow-[0_0_0_4px_rgba(194,65,45,0.18)]"
                        : "border-[#DFD5C5] bg-white text-[#5B5147] hover:border-[#C2412D] hover:text-[#C2412D]"
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>

                  <div className="relative flex-1">
                    <input
                      id="chat-input"
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      placeholder="Nhập tiếng Trung Phồn thể (hoặc chêm tiếng Việt khi bí từ)..."
                      disabled={isStreaming}
                      className="h-11 w-full rounded-2xl border border-[#DFD5C5] bg-white px-4 text-sm text-[#1E1B18] placeholder:text-[#A4988B] focus:border-[#C2412D] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <button
                    id="chat-send-btn"
                    type="submit"
                    disabled={!inputValue.trim() || isStreaming}
                    aria-label="Gửi tin nhắn"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#C2412D] text-white transition-colors hover:bg-[#A53322] disabled:opacity-40 cursor-pointer"
                  >
                    {isStreaming ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                </form>

                <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#8B7F71]">
                  <span>
                    Mẹo: Chạm vào bất kỳ chữ Hán nào trong lời Tiểu Mỹ để tra nghĩa & lưu Flashcard.
                  </span>
                  <span className="hidden items-center gap-1 sm:inline-flex">
                    <Sparkles className="h-3 w-3 text-[#C4842E]" />
                    Chuẩn Phồn thể Đài Loan (s2twp)
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#E6DDD0] bg-[#FFFFFF]/95 px-2 py-2 backdrop-blur-sm md:hidden"
      >
        {(
          [
            { id: "chat", label: "Trò chuyện", icon: MessageCircle },
            { id: "scenarios", label: "Kịch bản", icon: Compass },
            { id: "flashcards", label: "Flashcards", icon: BookOpen },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-4 py-1 text-[11px] font-semibold cursor-pointer ${
                active ? "text-[#C2412D]" : "text-[#6E6358]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Tap-to-Lookup Popover */}
      {lookupState.open && (
        <WordLookupPopover
          loading={lookupState.loading}
          word={lookupState.word}
          result={lookupState.result}
          accent={profile.voiceAccent}
          speed={profile.voiceSpeed}
          saved={Boolean(
            lookupState.result && savedHanziSet.has(lookupState.result.hanzi)
          )}
          onSaveFlashcard={(entry) =>
            handleSaveFlashcard({
              hanzi: entry.hanzi,
              pinyin: entry.pinyin,
              zhuyin: entry.zhuyin,
              meaningVi: entry.meaningVi,
              exampleSentence: entry.example,
            })
          }
          onClose={() =>
            setLookupState({ open: false, loading: false, word: "", result: null })
          }
        />
      )}

      {/* Session Summary Modal */}
      {activeSummaryModal && (
        <SessionSummaryModal
          summary={activeSummaryModal}
          onSaveAllAndClose={handleSaveSummaryAndClose}
          onClose={() => setActiveSummaryModal(null)}
        />
      )}

      {/* Continuous Hands-Free Voice Call Mode */}
      {voiceCallOpen && (
        <VoiceCallOverlay
          scenario={activeScenario}
          latestAssistantMessage={latestAssistantMessage}
          latestUserFeedback={latestUserFeedback}
          phoneticMode={profile.phoneticMode}
          voiceAccent={profile.voiceAccent}
          voiceSpeed={profile.voiceSpeed}
          showTranslation={profile.autoTranslate}
          avatarSrc="/images/tutor-xiaomei.jpg"
          onSendVoiceTurn={(spoken) => handleSendMessage(spoken)}
          onCyclePhonetic={cyclePhoneticMode}
          onToggleTranslation={() =>
            handleUpdateProfile({
              ...profile,
              autoTranslate: !profile.autoTranslate,
            })
          }
          onChangeSpeed={(speed) =>
            handleUpdateProfile({ ...profile, voiceSpeed: speed })
          }
          onCharacterClick={handleCharacterClick}
          onClose={() => setVoiceCallOpen(false)}
        />
      )}

      {/* Settings & Supabase Auth Modal */}
      {settingsOpen && (
        <SettingsAuthModal
          profile={profile}
          userEmail={userEmail}
          health={health}
          probingHealth={probingHealth}
          onUpdateProfile={handleUpdateProfile}
          onProbeHealth={() => fetchHealth(true)}
          onAuthChange={() => {
            refreshSupabaseAuthAndSync();
            fetchHealth(false);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

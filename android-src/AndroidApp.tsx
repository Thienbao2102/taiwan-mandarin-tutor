import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Flag,
  KeyRound,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  Send,
  ThumbsUp,
  Volume2,
} from "lucide-react";
import { SCENARIOS, getScenarioById } from "@/lib/tutor/scenarios";
import { getPinyinAndZhuyin } from "@/lib/chinese/phonetics";
import { enforceTaiwanTraditional } from "@/lib/chinese/taiwan-guard";
import { calculateNextSrsState, type SrsRating } from "@/lib/tutor/srs";
import {
  getAndroidBridge,
  openAndroidTtsSettings,
  setTtsWarningListener,
  speakChinese,
  startChineseDictation,
} from "@/lib/speech/web-speech";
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
  AssistiveHomeMenu,
  type AppNavTab,
} from "@/components/AssistiveHomeMenu";
import { AndroidSettingsModal } from "./AndroidSettingsModal";
import {
  analyzeTurnMobile,
  fetchHintsMobile,
  loadOmniRouteSettings,
  lookupWordMobile,
  saveOmniRouteSettings,
  streamTutorChatMobile,
  summarizeSessionMobile,
  type MobileOmniRouteSettings,
} from "./omniroute-mobile";
import type {
  ChatMessage,
  ChatSessionRecord,
  FlashcardItem,
  LearnerMemoryItem,
  LearnerProfile,
  MessageRating,
  PhoneticMode,
  QuickReplyHint,
  Scenario,
  SessionSummary,
} from "@/types/tutor";

const STORAGE_KEYS = {
  profile: "xiaomei_apk_profile_v1",
  sessions: "xiaomei_apk_sessions_v1",
  flashcards: "xiaomei_apk_flashcards_v1",
  memories: "xiaomei_apk_memories_v1",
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

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialSession(scenario: Scenario): ChatSessionRecord {
  const now = new Date().toISOString();
  return {
    id: makeId("sess"),
    scenarioId: scenario.id,
    title: scenario.titleVi,
    tocflLevel: scenario.tocflLevel,
    missionsCompleted: [],
    updatedAt: now,
    messages: [
      {
        id: makeId("msg"),
        role: "assistant",
        contentTraditional: scenario.openingTraditional,
        translationVi: scenario.openingVi,
        createdAt: now,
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
  const now = new Date().toISOString();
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
      nextReviewAt: now,
      createdAt: now,
    };
  });
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function AndroidApp() {
  const [activeTab, setActiveTab] = useState<AppNavTab>("chat");
  const [homeMenuOpen, setHomeMenuOpen] = useState(false);

  const [omniSettings, setOmniSettings] = useState<MobileOmniRouteSettings>(() =>
    loadOmniRouteSettings()
  );
  const [profile, setProfile] = useState<LearnerProfile>(() =>
    loadJson(STORAGE_KEYS.profile, DEFAULT_PROFILE)
  );
  const [sessions, setSessions] = useState<ChatSessionRecord[]>(() => {
    const loaded = loadJson<ChatSessionRecord[]>(STORAGE_KEYS.sessions, []);
    return loaded.length > 0 ? loaded : [createInitialSession(SCENARIOS[0])];
  });
  const [activeSessionId, setActiveSessionId] = useState<string>("");
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>(() =>
    loadJson(STORAGE_KEYS.flashcards, createStarterFlashcards())
  );
  const [memories, setMemories] = useState<LearnerMemoryItem[]>(() =>
    loadJson(STORAGE_KEYS.memories, [
      {
        id: "mem_welcome",
        memoryType: "preference",
        content: "Đang luyện hội thoại Tiếng Trung Phồn thể chuẩn Đài Loan (台灣華語).",
        createdAt: new Date().toISOString(),
      },
    ])
  );

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [inputValue, setInputValue] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [hints, setHints] = useState<QuickReplyHint[]>([]);
  const [loadingHints, setLoadingHints] = useState(false);
  const [revealedTranslations, setRevealedTranslations] = useState<Set<string>>(
    () => new Set()
  );

  const [lookupState, setLookupState] = useState<{
    open: boolean;
    loading: boolean;
    word: string;
    result: LookupResult | null;
  }>({ open: false, loading: false, word: "", result: null });

  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const stopDictationRef = useRef<(() => void) | null>(null);

  const [voiceCallOpen, setVoiceCallOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [activeSummaryModal, setActiveSummaryModal] =
    useState<SessionSummary | null>(null);

  // Global toast so EVERY button click produces immediate, clear feedback
  const [toast, setToast] = useState<{
    text: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback(
    (text: string, actionLabel?: string, onAction?: () => void) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ text, actionLabel, onAction });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, actionLabel ? 5000 : 2400);
    },
    []
  );

  useEffect(() => {
    setTtsWarningListener((msg) => {
      showToast(
        msg,
        getAndroidBridge() ? "Cài giọng" : undefined,
        getAndroidBridge() ? () => openAndroidTtsSettings() : undefined
      );
    });
    return () => setTtsWarningListener(null);
  }, [showToast]);

  const activeSession = useMemo(() => {
    return (
      sessions.find((s) => s.id === activeSessionId) ??
      sessions[0] ??
      createInitialSession(SCENARIOS[0])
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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
      localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(sessions.slice(0, 15)));
      localStorage.setItem(STORAGE_KEYS.flashcards, JSON.stringify(flashcards));
      localStorage.setItem(STORAGE_KEYS.memories, JSON.stringify(memories));
    } catch {
      // ignore
    }
  }, [profile, sessions, flashcards, memories]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession.messages.length, isStreaming]);

  // Native Android Hardware Back Button Handler
  useEffect(() => {
    window.__xmHandleBack = () => {
      if (lookupState.open) {
        setLookupState({ open: false, loading: false, word: "", result: null });
        return true;
      }
      if (homeMenuOpen) {
        setHomeMenuOpen(false);
        return true;
      }
      if (voiceCallOpen) {
        setVoiceCallOpen(false);
        return true;
      }
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (activeSummaryModal) {
        setActiveSummaryModal(null);
        return true;
      }
      if (activeTab !== "chat") {
        setActiveTab("chat");
        return true;
      }
      return false;
    };
    return () => {
      window.__xmHandleBack = undefined;
    };
  }, [
    lookupState.open,
    homeMenuOpen,
    voiceCallOpen,
    settingsOpen,
    activeSummaryModal,
    activeTab,
  ]);

  const haptic = () => getAndroidBridge()?.vibrateLight();

  const updateActiveSession = useCallback(
    (updater: (session: ChatSessionRecord) => ChatSessionRecord) => {
      setSessions((prev) =>
        prev.map((s) => (s.id === activeSession.id ? updater(s) : s))
      );
    },
    [activeSession.id]
  );

  const handleSaveOmniSettings = (next: MobileOmniRouteSettings) => {
    saveOmniRouteSettings(next);
    setOmniSettings(next);
    haptic();
    showToast("Đã lưu cấu hình OmniRoute!");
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
      const ph =
        item.pinyin && item.zhuyin
          ? { pinyin: item.pinyin, zhuyin: item.zhuyin }
          : getPinyinAndZhuyin(cleanHanzi);
      const now = new Date().toISOString();
      setFlashcards((prev) => {
        if (prev.some((c) => c.hanzi === cleanHanzi)) return prev;
        return [
          {
            id: makeId("card"),
            hanzi: cleanHanzi,
            pinyin: ph.pinyin,
            zhuyin: ph.zhuyin,
            meaningVi: item.meaningVi,
            exampleSentence: item.exampleSentence,
            easeFactor: 2.5,
            intervalDays: 0,
            repetitions: 0,
            nextReviewAt: now,
            createdAt: now,
          },
          ...prev,
        ];
      });
      setNowMs(Date.now());
      haptic();
      showToast(`Đã lưu 「${cleanHanzi}」 vào Flashcard SRS`);
    },
    [showToast]
  );

  const handleReviewCard = (cardId: string, rating: SrsRating) => {
    haptic();
    setFlashcards((prev) =>
      prev.map((card) =>
        card.id === cardId
          ? { ...card, ...calculateNextSrsState(card, rating) }
          : card
      )
    );
    setNowMs(Date.now());
    setProfile((prev) => ({ ...prev, xpPoints: prev.xpPoints + 5 }));
  };

  const handleAddMemory = (
    memoryType: LearnerMemoryItem["memoryType"],
    content: string
  ) => {
    setMemories((prev) => [
      { id: makeId("mem"), memoryType, content, createdAt: new Date().toISOString() },
      ...prev.slice(0, 24),
    ]);
    showToast("Tiểu Mỹ đã ghi nhớ thông tin mới!");
  };

  const handleSelectScenario = (scenario: Scenario, isReset = false) => {
    haptic();
    const newSess = createInitialSession(scenario);
    setSessions((prev) => [newSess, ...prev]);
    setActiveSessionId(newSess.id);
    setHints([]);
    setStreamError(null);
    setActiveTab("chat");
    showToast(
      isReset
        ? `Đã làm mới: ${scenario.titleVi}`
        : `Bắt đầu kịch bản: ${scenario.titleVi}`
    );
  };

  const handleCharacterClick = async (
    char: string,
    index: number,
    fullText: string
  ) => {
    haptic();
    setLookupState({ open: true, loading: true, word: char, result: null });
    try {
      const entry = await lookupWordMobile({
        settings: omniSettings,
        char,
        index,
        contextSentence: fullText,
      });
      setLookupState({ open: true, loading: false, word: entry.hanzi, result: entry });
    } catch {
      const ph = getPinyinAndZhuyin(char);
      setLookupState({
        open: true,
        loading: false,
        word: char,
        result: {
          hanzi: char,
          pinyin: ph.pinyin,
          zhuyin: ph.zhuyin,
          meaningVi: "Chữ Phồn thể trong ngữ cảnh câu.",
          partOfSpeech: "Chữ Hán",
          example: fullText,
        },
      });
    }
  };

  const handleSendMessage = async (
    overrideText?: string
  ): Promise<{ traditional: string; translationVi?: string; error?: string }> => {
    const text = (overrideText ?? inputValue).trim();
    if (!text || isStreaming) {
      return { traditional: "" };
    }

    haptic();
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

    // 1. Parallel grammar + Taiwan phrasing analyzer
    analyzeTurnMobile({
      settings: omniSettings,
      scenario: activeScenario,
      tocflLevel: profile.tocflLevel,
      learnerMessage: text,
      recentHistory: historyForApi.slice(-5),
    })
      .then((feedback) => {
        updateActiveSession((sess) => ({
          ...sess,
          missionsCompleted: Array.from(
            new Set([
              ...sess.missionsCompleted,
              ...(feedback?.completedMissionIds ?? []),
            ])
          ),
          messages: sess.messages.map((m) =>
            m.id === userMsgId
              ? { ...m, feedback: feedback ?? undefined, analyzingFeedback: false }
              : m
          ),
        }));
      })
      .catch(() => {
        updateActiveSession((sess) => ({
          ...sess,
          messages: sess.messages.map((m) =>
            m.id === userMsgId ? { ...m, analyzingFeedback: false } : m
          ),
        }));
      });

    // 2. Native Android SSE streaming reply from OmniRoute (always clears isStreaming in finally)
    try {
      const result = await streamTutorChatMobile({
        settings: omniSettings,
        scenario: activeScenario,
        tocflLevel: profile.tocflLevel,
        learnerName: profile.displayName,
        messages: historyForApi,
        memories: memories.slice(0, 8),
        completedMissionIds: activeSession.missionsCompleted,
        onDelta: (traditionalSoFar) => {
          updateActiveSession((sess) => ({
            ...sess,
            messages: sess.messages.map((m) =>
              m.id === assistantMsgId
                ? { ...m, contentTraditional: traditionalSoFar }
                : m
            ),
          }));
        },
      });

      if (result.error) {
        setStreamError(result.error);
        updateActiveSession((sess) => ({
          ...sess,
          messages: sess.messages.filter((m) => m.id !== assistantMsgId),
        }));
      } else {
        updateActiveSession((sess) => ({
          ...sess,
          updatedAt: new Date().toISOString(),
          messages: sess.messages.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  contentTraditional: result.traditional,
                  translationVi: result.translationVi,
                }
              : m
          ),
        }));
        setProfile((prev) => ({ ...prev, xpPoints: prev.xpPoints + 10 }));
      }

      return {
        traditional: result.traditional,
        translationVi: result.translationVi,
        error: result.error,
      };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Lỗi kết nối mạng tới OmniRoute.";
      setStreamError(msg);
      updateActiveSession((sess) => ({
        ...sess,
        messages: sess.messages.filter((m) => m.id !== assistantMsgId),
      }));
      return { traditional: "", error: msg };
    } finally {
      setIsStreaming(false);
    }
  };

  const handleFetchHints = async () => {
    if (loadingHints) return;
    haptic();
    if (hints.length > 0) {
      setHints([]);
      return;
    }
    setLoadingHints(true);
    try {
      const list = await fetchHintsMobile({
        settings: omniSettings,
        scenario: activeScenario,
        tocflLevel: profile.tocflLevel,
        recentHistory: activeSession.messages.slice(-5).map((m) => ({
          role: m.role,
          content: m.contentTraditional,
        })),
      });
      setHints(list);
    } catch {
      showToast("Chưa tải được gợi ý, hãy thử lại nhé.");
    } finally {
      setLoadingHints(false);
    }
  };

  const handleSummarize = async () => {
    if (summarizing) return;
    if (activeSession.messages.length < 2) {
      showToast("Hãy nhắn ít nhất 1 câu với Tiểu Mỹ trước khi tổng kết phiên nhé!");
      return;
    }
    haptic();
    setSummarizing(true);
    showToast("Đang tổng kết phiên hội thoại...");
    try {
      const summary = await summarizeSessionMobile({
        settings: omniSettings,
        scenario: activeScenario,
        transcript: activeSession.messages.map((m) => ({
          role: m.role,
          content: m.contentTraditional,
        })),
      });
      updateActiveSession((sess) => ({ ...sess, summary }));
      setActiveSummaryModal(summary);
    } catch {
      showToast("Không tổng kết được phiên học, hãy thử lại.");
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
    setActiveSummaryModal(null);
    showToast("Đã lưu tóm tắt vào Trí nhớ & Flashcard SRS!");
  };

  const handleToggleVoice = () => {
    setSpeechError(null);
    haptic();
    if (isListening) {
      stopDictationRef.current?.();
      stopDictationRef.current = null;
      setIsListening(false);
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
        showToast(msg);
        setIsListening(false);
        stopDictationRef.current = null;
      },
    });
  };

  const cyclePhonetic = () => {
    haptic();
    const order: PhoneticMode[] = ["pinyin", "zhuyin", "none"];
    const next = order[(order.indexOf(profile.phoneticMode) + 1) % order.length];
    setProfile((prev) => ({ ...prev, phoneticMode: next }));
    showToast(
      next === "pinyin"
        ? "Phiên âm: Pinyin"
        : next === "zhuyin"
        ? "Phiên âm: Zhuyin (注音符號)"
        : "Đã ẩn phiên âm (luyện đọc chữ Phồn thể)"
    );
  };

  const toggleAutoTranslate = () => {
    haptic();
    const next = !profile.autoTranslate;
    setProfile((prev) => ({ ...prev, autoTranslate: next }));
    showToast(next ? "Đã bật dịch tiếng Việt" : "Đã ẩn dịch tiếng Việt");
  };

  const handleRateMessage = (msgId: string, rating: MessageRating) => {
    haptic();
    updateActiveSession((sess) => ({
      ...sess,
      messages: sess.messages.map((m) =>
        m.id === msgId ? { ...m, userRating: rating } : m
      ),
    }));
    showToast(
      rating === "helpful"
        ? "Cảm ơn bạn đã đánh giá hữu ích!"
        : "Đã ghi nhận góp ý về độ tự nhiên tiếng Đài!"
    );
  };

  const keyMissing = !omniSettings.apiKey.trim();

  return (
    <div className="fixed inset-0 flex flex-col bg-[#FBF8F3] text-[#1E1B18]">
      {/* Global Toast Pill */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-4 top-3 z-[70] flex justify-center">
          <div className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl bg-[#1E1B18]/94 px-4 py-2.5 text-xs font-medium text-[#FBF8F3] shadow-[0_10px_28px_rgba(0,0,0,0.28)] backdrop-blur-md">
            <span className="leading-snug">{toast.text}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
                className="shrink-0 rounded-lg bg-[#C2412D] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
              >
                {toast.actionLabel}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Screen Area (100% height — no cluttered bottom bar!) */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {activeTab === "scenarios" && (
          <div className="flex-1 overflow-y-auto pb-24">
            <ScenariosView
              activeScenarioId={activeScenario.id}
              recentSessions={sessions}
              onSelectScenario={(s) => handleSelectScenario(s, false)}
              onResumeSession={(sess) => {
                haptic();
                setActiveSessionId(sess.id);
                setActiveTab("chat");
                showToast(`Tiếp tục: ${sess.title}`);
              }}
            />
          </div>
        )}

        {activeTab === "flashcards" && (
          <div className="flex-1 overflow-y-auto pb-24">
            <FlashcardsView
              flashcards={flashcards}
              memories={memories}
              nowMs={nowMs}
              accent={profile.voiceAccent}
              speed={profile.voiceSpeed}
              onReviewCard={handleReviewCard}
              onDeleteCard={(id) => {
                haptic();
                setFlashcards((prev) => prev.filter((c) => c.id !== id));
                showToast("Đã xóa thẻ Flashcard");
              }}
              onAddMemory={handleAddMemory}
              onDeleteMemory={(id) => {
                haptic();
                setMemories((prev) => prev.filter((m) => m.id !== id));
                showToast("Đã xóa ghi nhớ");
              }}
            />
          </div>
        )}

        {activeTab === "chat" && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Ultra-Clean Minimalist Header */}
            <header className="shrink-0 border-b border-[#E6DDD0] bg-[#FBF8F3] px-4 py-2.5">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-[#DFD5C5]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="./images/tutor-xiaomei.jpg"
                      alt="Tiểu Mỹ"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <h1 className="truncate text-sm font-bold leading-tight text-[#1E1B18]">
                      {activeScenario.titleVi}
                    </h1>
                    <p className="truncate font-tc text-[11px] text-[#6E6358]">
                      {activeScenario.locationTraditional} ·{" "}
                      {keyMissing ? "Chế độ xem trước" : `OmniRoute (${omniSettings.model})`}
                    </p>
                  </div>
                </div>

                {/* Single Clean Primary Call Shortcut — all other features live in the iPhone Home Menu */}
                <button
                  type="button"
                  onClick={() => {
                    haptic();
                    setVoiceCallOpen(true);
                  }}
                  aria-label="Mở chế độ đối thoại liên tục"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#2B6B57] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs active:bg-[#215343] cursor-pointer"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  <span>Đối thoại</span>
                </button>
              </div>

              {/* Mission Pills */}
              <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
                {activeScenario.missions.map((m) => {
                  const done = activeSession.missionsCompleted.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                        done
                          ? "border-[#2B6B57]/30 bg-[#F4F8F6] text-[#2B6B57]"
                          : "border-[#E6DDD0] bg-white text-[#6E6358]"
                      }`}
                    >
                      <CheckCircle2
                        className={`h-3 w-3 ${done ? "text-[#2B6B57]" : "text-[#CFC4B4]"}`}
                      />
                      <span>{m.labelVi}</span>
                    </div>
                  );
                })}
              </div>

              {/* 1-tap Setup Banner when API Key not entered yet */}
              {keyMissing && (
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="mt-2 flex w-full items-center justify-between gap-2 rounded-xl bg-[#FDF6EB] px-3 py-2 text-left text-[11px] text-[#8C5B18] cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#C2412D]" />
                    Chạm để dán OmniRoute API Key và bật AI thật
                  </span>
                  <span className="shrink-0 font-bold text-[#C2412D]">Cài đặt →</span>
                </button>
              )}
            </header>

            {/* Chat Scroll Area */}
            <div className="flex-1 overflow-y-auto px-3.5 py-4">
              <div className="flex flex-col gap-4 pb-10">
                {activeSession.messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const showVi =
                    profile.autoTranslate || revealedTranslations.has(msg.id);

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 ${
                          isUser
                            ? "rounded-br-md bg-[#1E1B18] text-[#FBF8F3]"
                            : "rounded-bl-md border border-[#E6DDD0] bg-white text-[#1E1B18] shadow-[0_3px_12px_rgba(30,27,24,0.04)]"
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

                        {!isUser && msg.contentTraditional && (
                          <>
                            {msg.translationVi && showVi && (
                              <p className="mt-2 border-t border-[#F3EDE2] pt-2 text-xs leading-relaxed text-[#6E6358]">
                                {msg.translationVi}
                              </p>
                            )}
                            <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#F7F2E8] pt-1.5 text-[11px] text-[#8B7F71]">
                              <button
                                type="button"
                                onClick={() => {
                                  haptic();
                                  speakChinese(
                                    msg.contentTraditional,
                                    profile.voiceAccent,
                                    profile.voiceSpeed
                                  );
                                }}
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-[#5B5147] active:bg-[#F3EDE2] cursor-pointer"
                              >
                                <Volume2 className="h-3.5 w-3.5 text-[#C2412D]" />
                                Nghe
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  haptic();
                                  speakChinese(
                                    msg.contentTraditional,
                                    profile.voiceAccent,
                                    0.68
                                  );
                                }}
                                className="rounded-lg px-2 py-1 font-medium active:bg-[#F3EDE2] cursor-pointer"
                              >
                                Chậm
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
                                  className="rounded-lg px-2 py-1 font-medium active:bg-[#F3EDE2] cursor-pointer"
                                >
                                  {showVi ? "Ẩn dịch" : "Dịch"}
                                </button>
                              )}
                              <div className="ml-auto flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleRateMessage(msg.id, "helpful")}
                                  aria-label="Phản hồi hay"
                                  className={`rounded-md p-1.5 cursor-pointer ${
                                    msg.userRating === "helpful"
                                      ? "bg-[#2B6B57]/12 text-[#2B6B57]"
                                      : ""
                                  }`}
                                >
                                  <ThumbsUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRateMessage(msg.id, "not_taiwanese")
                                  }
                                  aria-label="Góp ý chưa tự nhiên"
                                  className={`rounded-md p-1.5 cursor-pointer ${
                                    msg.userRating === "not_taiwanese"
                                      ? "bg-[#C2412D]/12 text-[#C2412D]"
                                      : ""
                                  }`}
                                >
                                  <Flag className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>

                      {isUser && msg.analyzingFeedback && (
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#8B7F71]">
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
                  <div className="rounded-2xl border border-[#C2412D]/30 bg-[#FDF2F0] px-3.5 py-2.5 text-xs text-[#A53322]">
                    {streamError}
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            </div>

            {/* Clean Bottom Composer */}
            <div className="shrink-0 border-t border-[#E6DDD0] bg-[#FBF8F3] px-3 py-2.5">
              {hints.length > 0 && (
                <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
                  {hints.map((h, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSendMessage(h.traditional)}
                      className="shrink-0 rounded-2xl border border-[#DFD5C5] bg-white px-3 py-2 text-left active:border-[#C2412D] cursor-pointer"
                    >
                      <div className="font-tc text-xs font-semibold text-[#1E1B18]">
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
                <p className="mb-1.5 text-[11px] text-[#A53322]">{speechError}</p>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendMessage();
                }}
                className="flex items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={handleFetchHints}
                  disabled={loadingHints || isStreaming}
                  aria-label="Gợi ý câu trả lời"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border disabled:opacity-40 cursor-pointer ${
                    hints.length > 0
                      ? "border-[#C4842E] bg-[#FDF6EB] text-[#8C5B18]"
                      : "border-[#DFD5C5] bg-white text-[#C4842E]"
                  }`}
                >
                  {loadingHints ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Lightbulb className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleToggleVoice}
                  aria-label="Nói tiếng Trung"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border cursor-pointer ${
                    isListening
                      ? "border-[#C2412D] bg-[#C2412D] text-white"
                      : "border-[#DFD5C5] bg-white text-[#5B5147]"
                  }`}
                >
                  {isListening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>

                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Nói hoặc gõ Phồn thể / chêm tiếng Việt..."
                  disabled={isStreaming}
                  className="h-10 min-w-0 flex-1 rounded-2xl border border-[#DFD5C5] bg-white px-3.5 text-sm text-[#1E1B18] placeholder:text-[#A4988B] focus:border-[#C2412D] focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={!inputValue.trim() || isStreaming}
                  aria-label="Gửi"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#C2412D] text-white disabled:opacity-40 cursor-pointer"
                >
                  {isStreaming ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Draggable iPhone AssistiveTouch-Style Floating Home Menu */}
      {!voiceCallOpen && (
        <AssistiveHomeMenu
          open={homeMenuOpen}
          onOpenChange={setHomeMenuOpen}
          activeTab={activeTab}
          phoneticMode={profile.phoneticMode}
          autoTranslate={profile.autoTranslate}
          dueFlashcardCount={dueCount}
          omniConfigured={!keyMissing}
          omniModelLabel={omniSettings.model}
          summarizing={summarizing}
          avatarSrc="./images/tutor-xiaomei.jpg"
          onSelectTab={(tab) => setActiveTab(tab)}
          onStartVoiceCall={() => setVoiceCallOpen(true)}
          onCyclePhonetic={cyclePhonetic}
          onToggleTranslate={toggleAutoTranslate}
          onSummarize={handleSummarize}
          onResetScenario={() => handleSelectScenario(activeScenario, true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {/* Popovers & Modals */}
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

      {activeSummaryModal && (
        <SessionSummaryModal
          summary={activeSummaryModal}
          onSaveAllAndClose={handleSaveSummaryAndClose}
          onClose={() => setActiveSummaryModal(null)}
        />
      )}

      {voiceCallOpen && (
        <VoiceCallOverlay
          scenario={activeScenario}
          latestAssistantMessage={latestAssistantMessage}
          latestUserFeedback={latestUserFeedback}
          phoneticMode={profile.phoneticMode}
          voiceAccent={profile.voiceAccent}
          voiceSpeed={profile.voiceSpeed}
          showTranslation={profile.autoTranslate}
          avatarSrc="./images/tutor-xiaomei.jpg"
          onSendVoiceTurn={(spoken) => handleSendMessage(spoken)}
          onCyclePhonetic={cyclePhonetic}
          onToggleTranslation={toggleAutoTranslate}
          onChangeSpeed={(speed) =>
            setProfile((prev) => ({ ...prev, voiceSpeed: speed }))
          }
          onCharacterClick={handleCharacterClick}
          onClose={() => setVoiceCallOpen(false)}
        />
      )}

      {settingsOpen && (
        <AndroidSettingsModal
          profile={profile}
          omniSettings={omniSettings}
          onUpdateProfile={setProfile}
          onSaveOmniSettings={handleSaveOmniSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

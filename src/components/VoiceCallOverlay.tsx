"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Languages,
  Loader2,
  Mic,
  MicOff,
  Pause,
  PhoneOff,
  Play,
  Sparkles,
  Volume2,
} from "lucide-react";
import { enforceTaiwanTraditional } from "@/lib/chinese/taiwan-guard";
import {
  getAndroidBridge,
  setKeepScreenAwake,
  speakChineseAsync,
  startContinuousVoiceTurn,
  stopSpeaking,
} from "@/lib/speech/web-speech";
import { ChineseRubyText } from "@/components/ChineseRubyText";
import type {
  ChatMessage,
  GrammarFeedback,
  PhoneticMode,
  Scenario,
  VoiceAccent,
} from "@/types/tutor";

type CallPhase = "starting" | "listening" | "thinking" | "speaking" | "paused";

interface VoiceCallOverlayProps {
  scenario: Scenario;
  latestAssistantMessage: ChatMessage | null;
  latestUserFeedback: GrammarFeedback | null;
  phoneticMode: PhoneticMode;
  voiceAccent: VoiceAccent;
  voiceSpeed: number;
  showTranslation: boolean;
  avatarSrc?: string;
  onSendVoiceTurn: (
    spokenText: string
  ) => Promise<{ traditional: string; translationVi?: string; error?: string }>;
  onCyclePhonetic: () => void;
  onToggleTranslation: () => void;
  onChangeSpeed: (speed: number) => void;
  onCharacterClick?: (char: string, index: number, fullText: string) => void;
  onClose: () => void;
}

const SPEED_OPTIONS = [0.75, 0.9, 1.05] as const;

export function VoiceCallOverlay({
  scenario,
  latestAssistantMessage,
  latestUserFeedback,
  phoneticMode,
  voiceAccent,
  voiceSpeed,
  showTranslation,
  avatarSrc = "./images/tutor-xiaomei.jpg",
  onSendVoiceTurn,
  onCyclePhonetic,
  onToggleTranslation,
  onChangeSpeed,
  onCharacterClick,
  onClose,
}: VoiceCallOverlayProps) {
  const [phase, setPhase] = useState<CallPhase>("starting");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [lastSpokenByUser, setLastSpokenByUser] = useState("");
  const [statusHint, setStatusHint] = useState("Đang kết nối cuộc gọi với Tiểu Mỹ...");
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [rmsLevel, setRmsLevel] = useState(0);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [turnCount, setTurnCount] = useState(0);

  const mountedRef = useRef(true);
  const turnTokenRef = useRef(0);
  const stopListenRef = useRef<(() => void) | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const idleSilenceCountRef = useRef(0);

  // Keep latest mutable props in refs so async loop always uses current speed/accent/handler
  const voiceAccentRef = useRef(voiceAccent);
  const voiceSpeedRef = useRef(voiceSpeed);
  const sendTurnRef = useRef(onSendVoiceTurn);

  useEffect(() => {
    voiceAccentRef.current = voiceAccent;
    voiceSpeedRef.current = voiceSpeed;
    sendTurnRef.current = onSendVoiceTurn;
  }, [voiceAccent, voiceSpeed, onSendVoiceTurn]);

  const clearTimersAndAudio = useCallback(() => {
    turnTokenRef.current += 1;
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (stopListenRef.current) {
      stopListenRef.current();
      stopListenRef.current = null;
    }
    stopSpeaking();
    setRmsLevel(0);
  }, []);

  const beginListeningRef = useRef<() => void>(() => {});

  const speakAndThenListen = useCallback(
    async (text: string, customRate?: number) => {
      const token = ++turnTokenRef.current;
      if (stopListenRef.current) {
        stopListenRef.current();
        stopListenRef.current = null;
      }

      if (!mountedRef.current) return;
      setPhase("speaking");
      setRmsLevel(0);
      setLiveTranscript("");
      setStatusHint("Tiểu Mỹ đang nói · Chạm vòng tròn để ngắt lời");

      await speakChineseAsync(
        text,
        voiceAccentRef.current,
        customRate ?? voiceSpeedRef.current
      );

      if (!mountedRef.current || turnTokenRef.current !== token) return;

      // Echo guard delay so device speaker output decays before mic re-opens
      retryTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current || turnTokenRef.current !== token) return;
        beginListeningRef.current();
      }, 360);
    },
    []
  );

  const handleRecognizedUtterance = useCallback(
    async (rawText: string) => {
      const cleaned = enforceTaiwanTraditional(rawText.trim());
      if (!cleaned) {
        beginListeningRef.current();
        return;
      }

      const token = ++turnTokenRef.current;
      idleSilenceCountRef.current = 0;
      getAndroidBridge()?.vibrateLight();

      setPhase("thinking");
      setRmsLevel(0);
      setLiveTranscript("");
      setLastSpokenByUser(cleaned);
      setErrorBanner(null);
      setStatusHint("Tiểu Mỹ đang nghe hiểu và trả lời...");

      try {
        const reply = await sendTurnRef.current(cleaned);
        if (!mountedRef.current || turnTokenRef.current !== token) return;

        if (reply.error || !reply.traditional) {
          setErrorBanner(reply.error || "Không nhận được phản hồi từ AI.");
          setPhase("paused");
          setStatusHint("Tạm dừng do lỗi mạng — chạm Micro để thử lại");
          return;
        }

        setTurnCount((c) => c + 1);
        await speakAndThenListen(reply.traditional);
      } catch (err) {
        if (!mountedRef.current || turnTokenRef.current !== token) return;
        setErrorBanner(
          err instanceof Error ? err.message : "Có lỗi xảy ra khi gửi câu nói."
        );
        setPhase("paused");
        setStatusHint("Tạm dừng — chạm Micro để nói tiếp");
      }
    },
    [speakAndThenListen]
  );

  const beginListening = useCallback(() => {
    const token = ++turnTokenRef.current;
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (stopListenRef.current) {
      stopListenRef.current();
      stopListenRef.current = null;
    }
    stopSpeaking();

    if (!mountedRef.current) return;
    setPhase("listening");
    setErrorBanner(null);
    setLiveTranscript("");
    setStatusHint("Đang lắng nghe... Hãy nói tiếng Trung Phồn thể");

    stopListenRef.current = startContinuousVoiceTurn({
      accent: voiceAccentRef.current,
      onReady: () => {
        if (!mountedRef.current || turnTokenRef.current !== token) return;
        setStatusHint("Đang lắng nghe... Nói xong ngừng 1 giây để tự gửi");
      },
      onPartial: (partial) => {
        if (!mountedRef.current || turnTokenRef.current !== token) return;
        setLiveTranscript(enforceTaiwanTraditional(partial));
      },
      onRms: (level) => {
        if (!mountedRef.current || turnTokenRef.current !== token) return;
        setRmsLevel(level);
      },
      onFinal: (finalText) => {
        if (!mountedRef.current || turnTokenRef.current !== token) return;
        stopListenRef.current = null;
        void handleRecognizedUtterance(finalText);
      },
      onNoSpeech: () => {
        if (!mountedRef.current || turnTokenRef.current !== token) return;
        stopListenRef.current = null;
        setRmsLevel(0);
        idleSilenceCountRef.current += 1;

        if (idleSilenceCountRef.current <= 3) {
          setStatusHint("Mình vẫn đang nghe, bạn cứ nói tiếp nhé...");
          retryTimerRef.current = window.setTimeout(() => {
            if (!mountedRef.current || turnTokenRef.current !== token) return;
            beginListeningRef.current();
          }, 420);
        } else {
          idleSilenceCountRef.current = 0;
          setPhase("paused");
          setStatusHint("Tạm dừng vì không thấy giọng nói — chạm Micro để nói tiếp");
        }
      },
      onError: (msg) => {
        if (!mountedRef.current || turnTokenRef.current !== token) return;
        stopListenRef.current = null;
        setRmsLevel(0);
        setErrorBanner(msg);
        setPhase("paused");
        setStatusHint("Đã tạm dừng — chạm Micro để thử lại");
      },
    });
  }, [handleRecognizedUtterance]);

  useEffect(() => {
    beginListeningRef.current = beginListening;
  }, [beginListening]);

  // Kick off continuous call cleanly on mount & cleanup on unmount
  useEffect(() => {
    mountedRef.current = true;
    setKeepScreenAwake(true);

    const openingText = latestAssistantMessage?.contentTraditional;
    const initTimer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      if (openingText) {
        void speakAndThenListen(openingText);
      } else {
        beginListeningRef.current();
      }
    }, 220);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(initTimer);
      clearTimersAndAudio();
      setKeepScreenAwake(false);
    };
    // Run once when overlay opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleOrbOrPrimaryAction = () => {
    getAndroidBridge()?.vibrateLight();
    if (phase === "speaking") {
      // Barge-in: interrupt Tiểu Mỹ and listen immediately
      idleSilenceCountRef.current = 0;
      beginListening();
      return;
    }
    if (phase === "listening") {
      if (liveTranscript.trim()) {
        const snapshot = liveTranscript.trim();
        clearTimersAndAudio();
        void handleRecognizedUtterance(snapshot);
      } else {
        clearTimersAndAudio();
        setPhase("paused");
        setStatusHint("Đã tạm dừng mic — chạm Micro để tiếp tục");
      }
      return;
    }
    if (phase === "paused" || phase === "starting") {
      idleSilenceCountRef.current = 0;
      beginListening();
    }
  };

  const handleTogglePause = () => {
    getAndroidBridge()?.vibrateLight();
    if (phase === "paused") {
      idleSilenceCountRef.current = 0;
      beginListening();
    } else {
      clearTimersAndAudio();
      setPhase("paused");
      setStatusHint("Cuộc gọi đang tạm dừng");
    }
  };

  const handleReplaySlow = () => {
    if (!latestAssistantMessage?.contentTraditional) return;
    getAndroidBridge()?.vibrateLight();
    void speakAndThenListen(latestAssistantMessage.contentTraditional, 0.72);
  };

  const handleHangUp = () => {
    getAndroidBridge()?.vibrateLight();
    clearTimersAndAudio();
    setKeepScreenAwake(false);
    onClose();
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.findIndex((s) => Math.abs(s - voiceSpeed) < 0.08);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    onChangeSpeed(next);
  };

  const orbRingScale =
    phase === "listening"
      ? 1 + rmsLevel * 0.24
      : phase === "speaking"
      ? 1.12
      : 1;

  const phaseAccent =
    phase === "listening"
      ? {
          ring: "border-[#2B6B57]/45 bg-[#2B6B57]/10",
          outer: "bg-[#2B6B57]/12",
          pill: "bg-[#F4F8F6] text-[#2B6B57] border-[#2B6B57]/25",
          label: "Đang lắng nghe",
        }
      : phase === "speaking"
      ? {
          ring: "border-[#C2412D]/45 bg-[#C2412D]/10",
          outer: "bg-[#C2412D]/12",
          pill: "bg-[#FFF3F0] text-[#C2412D] border-[#C2412D]/25",
          label: "Tiểu Mỹ đang nói",
        }
      : phase === "thinking"
      ? {
          ring: "border-[#C4842E]/45 bg-[#C4842E]/10",
          outer: "bg-[#C4842E]/10",
          pill: "bg-[#FDF6EB] text-[#8C5B18] border-[#C4842E]/30",
          label: "Đang phản hồi...",
        }
      : {
          ring: "border-[#DFD5C5] bg-[#F3EDE2]/60",
          outer: "bg-transparent",
          pill: "bg-[#F3EDE2] text-[#6E6358] border-[#DFD5C5]",
          label: "Tạm dừng",
        };

  return (
    <div
      role="dialog"
      aria-label="Chế độ đối thoại giọng nói liên tục cùng Tiểu Mỹ"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#FBF8F3] text-[#1E1B18]"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 border-b border-[#EFE7DB] px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${phaseAccent.pill}`}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  phase === "listening"
                    ? "animate-pulse bg-[#2B6B57]"
                    : phase === "speaking"
                    ? "animate-pulse bg-[#C2412D]"
                    : phase === "thinking"
                    ? "animate-pulse bg-[#C4842E]"
                    : "bg-[#9B8F82]"
                }`}
              />
              {phaseAccent.label}
            </span>
            {turnCount > 0 && (
              <span className="text-[11px] font-medium text-[#8B7F71]">
                {turnCount} lượt nói
              </span>
            )}
          </div>
          <h2 className="mt-1 truncate text-sm font-bold text-[#1E1B18]">
            {scenario.titleVi}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={cycleSpeed}
            className="rounded-xl border border-[#DFD5C5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1E1B18] cursor-pointer"
            title="Đổi tốc độ nói của Tiểu Mỹ"
          >
            {voiceSpeed.toFixed(2)}x
          </button>

          <button
            type="button"
            onClick={onCyclePhonetic}
            className="rounded-xl border border-[#DFD5C5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1E1B18] cursor-pointer"
          >
            {phoneticMode === "pinyin"
              ? "Pinyin"
              : phoneticMode === "zhuyin"
              ? "注音"
              : "Ẩn âm"}
          </button>

          <button
            type="button"
            onClick={onToggleTranslation}
            aria-label="Bật tắt dịch Việt"
            className={`rounded-xl border p-1.5 cursor-pointer ${
              showTranslation
                ? "border-[#2B6B57]/40 bg-[#F4F8F6] text-[#2B6B57]"
                : "border-[#DFD5C5] bg-white text-[#6E6358]"
            }`}
          >
            <Languages className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Center Stage: Acoustic Avatar Orb + Live Subtitles */}
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-5 py-4">
        {/* Interactive Pulsing Orb */}
        <button
          type="button"
          onClick={handleOrbOrPrimaryAction}
          aria-label="Điều khiển nghe nói"
          className="relative flex h-44 w-44 items-center justify-center focus:outline-none cursor-pointer"
        >
          <div
            style={{ transform: `scale(${orbRingScale})` }}
            className={`absolute inset-2 rounded-full transition-transform duration-150 ${phaseAccent.outer} ${
              phase === "speaking" ? "animate-pulse" : ""
            }`}
          />
          <div
            className={`relative flex h-36 w-36 items-center justify-center rounded-full border-2 p-1.5 transition-colors ${phaseAccent.ring}`}
          >
            <div className="h-full w-full overflow-hidden rounded-full border-2 border-white shadow-[0_12px_28px_rgba(30,27,24,0.14)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={avatarSrc}
                alt="Tiểu Mỹ"
                className="h-full w-full object-cover"
              />
            </div>
            {phase === "thinking" && (
              <div className="absolute inset-0 flex items-center justify-center rounded-full bg-[#1E1B18]/25">
                <Loader2 className="h-8 w-8 animate-spin text-white" />
              </div>
            )}
          </div>
        </button>

        {/* Status Line */}
        <p className="mt-2 text-center text-xs font-medium text-[#6E6358]">
          {statusHint}
        </p>

        {/* Live Partial Transcript while User Speaks */}
        {(liveTranscript || (phase === "thinking" && lastSpokenByUser)) && (
          <div className="mt-3 max-w-md rounded-2xl bg-[#1E1B18] px-4 py-2 text-center font-tc text-sm text-[#FBF8F3] shadow-xs">
            「{liveTranscript || lastSpokenByUser}」
          </div>
        )}

        {errorBanner && (
          <div className="mt-3 max-w-md rounded-2xl border border-[#C2412D]/30 bg-[#FDF2F0] px-3.5 py-2 text-center text-xs text-[#A53322]">
            {errorBanner}
          </div>
        )}

        {/* Tiểu Mỹ Live Subtitle Card */}
        {latestAssistantMessage && (
          <div className="mt-5 w-full max-w-lg rounded-3xl border border-[#E6DDD0] bg-white p-4 shadow-[0_8px_24px_rgba(30,27,24,0.05)] sm:p-5">
            <div className="flex items-center justify-between text-[11px] text-[#8B7F71]">
              <span className="font-semibold text-[#C2412D]">小美 · Tiểu Mỹ</span>
              <button
                type="button"
                onClick={() => setShowSubtitles((prev) => !prev)}
                className="font-medium underline cursor-pointer"
              >
                {showSubtitles ? "Ẩn phụ đề (Luyện nghe)" : "Hiện phụ đề"}
              </button>
            </div>

            {showSubtitles ? (
              <div className="mt-2">
                <div className="text-[18px]">
                  <ChineseRubyText
                    text={latestAssistantMessage.contentTraditional}
                    phoneticMode={phoneticMode}
                    onCharacterClick={onCharacterClick}
                  />
                </div>
                {showTranslation && latestAssistantMessage.translationVi && (
                  <p className="mt-2.5 border-t border-[#F3EDE2] pt-2 text-xs leading-relaxed text-[#6E6358]">
                    {latestAssistantMessage.translationVi}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2 py-2 text-center text-xs italic text-[#8B7F71]">
                Đang bật chế độ luyện nghe thuần — chạm &quot;Hiện phụ đề&quot; nếu cần xem chữ.
              </p>
            )}
          </div>
        )}

        {/* Compact Grammar Tip Pill from User's Previous Spoken Turn */}
        {latestUserFeedback && (
          <div className="mt-3 w-full max-w-lg rounded-2xl border border-[#EFE7DB] bg-[#FFFDFA] px-3.5 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-semibold text-[#2B6B57]">
                <Sparkles className="h-3.5 w-3.5" />
                Câu vừa nói: {latestUserFeedback.score}/100
              </span>
              {latestUserFeedback.taiwanNaturalAlternative && (
                <span className="truncate font-tc font-medium text-[#1E1B18]">
                  {latestUserFeedback.taiwanNaturalAlternative}
                </span>
              )}
            </div>
            {latestUserFeedback.grammarTip && (
              <p className="mt-1 line-clamp-2 text-[11px] text-[#6E6358]">
                {latestUserFeedback.grammarTip}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Call Controls */}
      <footer className="shrink-0 border-t border-[#EFE7DB] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-md items-center justify-around">
          <button
            type="button"
            onClick={handleReplaySlow}
            disabled={!latestAssistantMessage?.contentTraditional || phase === "thinking"}
            className="flex flex-col items-center gap-1 text-[11px] font-semibold text-[#5B5147] disabled:opacity-40 cursor-pointer"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#DFD5C5] bg-[#FBF8F3]">
              <Volume2 className="h-5 w-5 text-[#C2412D]" />
            </span>
            <span>Nghe chậm</span>
          </button>

          <button
            type="button"
            onClick={handleTogglePause}
            className="flex flex-col items-center gap-1 text-[11px] font-semibold text-[#5B5147] cursor-pointer"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#DFD5C5] bg-[#FBF8F3]">
              {phase === "paused" ? (
                <Play className="h-5 w-5 text-[#2B6B57]" />
              ) : (
                <Pause className="h-5 w-5 text-[#5B5147]" />
              )}
            </span>
            <span>{phase === "paused" ? "Tiếp tục" : "Tạm dừng"}</span>
          </button>

          <button
            type="button"
            onClick={handleOrbOrPrimaryAction}
            disabled={phase === "thinking"}
            className="flex flex-col items-center gap-1 text-[11px] font-semibold text-[#1E1B18] disabled:opacity-40 cursor-pointer"
          >
            <span
              className={`flex h-14 w-14 items-center justify-center rounded-full text-white shadow-md transition-colors ${
                phase === "listening"
                  ? "bg-[#2B6B57]"
                  : phase === "speaking"
                  ? "bg-[#C2412D]"
                  : "bg-[#1E1B18]"
              }`}
            >
              {phase === "listening" ? (
                <Mic className="h-6 w-6" />
              ) : phase === "paused" ? (
                <MicOff className="h-6 w-6" />
              ) : (
                <Mic className="h-6 w-6" />
              )}
            </span>
            <span>
              {phase === "speaking"
                ? "Ngắt lời"
                : phase === "listening"
                ? liveTranscript
                  ? "Gửi ngay"
                  : "Đang nghe"
                : "Nói ngay"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleHangUp}
            className="flex flex-col items-center gap-1 text-[11px] font-semibold text-[#A53322] cursor-pointer"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#C2412D] text-white shadow-xs">
              <PhoneOff className="h-5 w-5" />
            </span>
            <span>Kết thúc</span>
          </button>
        </div>
      </footer>
    </div>
  );
}

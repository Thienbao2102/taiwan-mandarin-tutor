import type { VoiceAccent } from "@/types/tutor";

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speakChinese(
  text: string,
  accent: VoiceAccent = "zh-TW",
  rate = 0.9
): void {
  if (!isSpeechSynthesisSupported() || !text.trim()) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = accent;
  utterance.rate = Math.min(1.4, Math.max(0.55, rate));

  const voices = window.speechSynthesis.getVoices();
  const preferredVoice =
    voices.find((v) => v.lang.toLowerCase() === accent.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(accent.toLowerCase().slice(0, 5))) ||
    voices.find((v) => v.lang.toLowerCase().startsWith("zh"));

  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }

  window.speechSynthesis.speak(utterance);
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
      };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startChineseDictation(params: {
  accent: VoiceAccent;
  onTranscript: (text: string, isFinal: boolean) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}): (() => void) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    params.onError("Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói trực tiếp.");
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = params.accent;
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    let combined = "";
    let finalFlag = false;
    for (let i = 0; i < event.results.length; i++) {
      combined += event.results[i][0]?.transcript ?? "";
      if (event.results[i].isFinal) finalFlag = true;
    }
    params.onTranscript(combined.trim(), finalFlag);
  };

  recognition.onerror = (event) => {
    if (event.error === "not-allowed") {
      params.onError("Bạn cần cấp quyền Microphone cho trình duyệt để nói chuyện.");
    } else if (event.error !== "aborted") {
      params.onError("Không nghe rõ giọng nói, hãy thử nhấn micro và nói lại nhé.");
    }
  };

  recognition.onend = () => {
    params.onEnd();
  };

  recognition.start();

  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  };
}

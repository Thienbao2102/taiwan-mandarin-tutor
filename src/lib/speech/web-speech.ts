import type { VoiceAccent } from "@/types/tutor";

export interface XiaoMeiAndroidBridge {
  isNativeAndroid: () => boolean;
  getAppVersion: () => string;
  saveConfig: (key: string, value: string) => void;
  loadConfig: (key: string) => string;
  httpRequest: (
    reqId: string,
    method: string,
    url: string,
    headersJson: string,
    body: string
  ) => void;
  streamChat: (
    reqId: string,
    url: string,
    headersJson: string,
    body: string
  ) => void;
  speak: (text: string, accent: string, rate: number) => void;
  stopSpeak: () => void;
  startVoiceInput: (accent: string) => void;
  vibrateLight: () => void;
}

declare global {
  interface Window {
    XiaoMeiAndroid?: XiaoMeiAndroidBridge;
    __xmNativeVoiceResult?: (textB64: string, errorB64: string) => void;
    __xmNativeHttpCallback?: (
      reqId: string,
      status: number,
      bodyB64: string,
      errorB64: string
    ) => void;
    __xmNativeStreamLine?: (reqId: string, lineB64: string) => void;
    __xmNativeStreamDone?: (reqId: string, status: number, errorB64: string) => void;
    __xmHandleBack?: () => boolean;
  }
}

export function decodeBase64Utf8(b64: string): string {
  if (!b64) return "";
  try {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8").decode(bytes);
  } catch {
    return "";
  }
}

export function getAndroidBridge(): XiaoMeiAndroidBridge | null {
  if (typeof window === "undefined") return null;
  return window.XiaoMeiAndroid ?? null;
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.XiaoMeiAndroid?.speak || "speechSynthesis" in window);
}

export function speakChinese(
  text: string,
  accent: VoiceAccent = "zh-TW",
  rate = 0.9
): void {
  if (!text.trim() || typeof window === "undefined") return;

  const clampedRate = Math.min(1.4, Math.max(0.55, rate));

  // Prefer native Android TextToSpeech when running inside the APK
  if (window.XiaoMeiAndroid?.speak) {
    window.XiaoMeiAndroid.speak(text, accent, clampedRate);
    return;
  }

  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = accent;
  utterance.rate = clampedRate;

  const voices = window.speechSynthesis.getVoices();
  const preferredVoice =
    voices.find((v) => v.lang.toLowerCase() === accent.toLowerCase()) ||
    voices.find((v) =>
      v.lang.toLowerCase().startsWith(accent.toLowerCase().slice(0, 5))
    ) ||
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
  if (window.XiaoMeiAndroid?.startVoiceInput) return true;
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

  // Prefer native Android Speech Recognizer Intent inside the APK
  if (window.XiaoMeiAndroid?.startVoiceInput) {
    window.__xmNativeVoiceResult = (textB64: string, errorB64: string) => {
      const err = decodeBase64Utf8(errorB64);
      const txt = decodeBase64Utf8(textB64);
      if (err) {
        params.onError(err);
      } else if (txt) {
        params.onTranscript(txt.trim(), true);
      }
      params.onEnd();
    };
    window.XiaoMeiAndroid.startVoiceInput(params.accent);
    return () => {
      params.onEnd();
    };
  }

  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    params.onError(
      "Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói trực tiếp."
    );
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
      params.onError(
        "Bạn cần cấp quyền Microphone cho trình duyệt để nói chuyện."
      );
    } else if (event.error !== "aborted") {
      params.onError(
        "Không nghe rõ giọng nói, hãy thử nhấn micro và nói lại nhé."
      );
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

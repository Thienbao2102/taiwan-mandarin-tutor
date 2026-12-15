import type { VoiceAccent } from "@/types/tutor";

export interface XiaoMeiAndroidBridge {
  isNativeAndroid: () => boolean;
  getAppVersion: () => string;
  saveConfig: (key: string, value: string) => void;
  loadConfig: (key: string) => string;
  setKeepScreenOn?: (enabled: boolean) => void;
  openTtsSettings?: () => void;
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
  speakWithId?: (
    utteranceId: string,
    text: string,
    accent: string,
    rate: number,
    queueAdd: boolean
  ) => void;
  stopSpeak: () => void;
  startVoiceInput: (accent: string) => void;
  startContinuousListen?: (accent: string) => void;
  stopContinuousListen?: () => void;
  vibrateLight: () => void;
}

declare global {
  interface Window {
    XiaoMeiAndroid?: XiaoMeiAndroidBridge;
    __xmNativeVoiceResult?: (textB64: string, errorB64: string) => void;
    __xmNativeListenEvent?: (
      eventType: string,
      textB64: string,
      errorB64: string
    ) => void;
    __xmNativeListenRms?: (level: number) => void;
    __xmNativeTtsEvent?: (utteranceId: string, event: string) => void;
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

type TtsWarningListener = (msg: string) => void;
let ttsWarningListener: TtsWarningListener | null = null;

export function setTtsWarningListener(listener: TtsWarningListener | null): void {
  ttsWarningListener = listener;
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

export function openAndroidTtsSettings(): void {
  getAndroidBridge()?.openTtsSettings?.();
}

export function setKeepScreenAwake(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.XiaoMeiAndroid?.setKeepScreenOn?.(enabled);
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.XiaoMeiAndroid?.speak || "speechSynthesis" in window);
}

// ---------- Promise-based TTS for Instant & Continuous Voice ----------

const pendingTtsResolvers = new Map<string, () => void>();
let ttsListenerRegistered = false;

function ensureTtsListener() {
  if (ttsListenerRegistered || typeof window === "undefined") return;
  ttsListenerRegistered = true;
  window.__xmNativeTtsEvent = (utteranceId: string, event: string) => {
    if (event === "unavailable") {
      ttsWarningListener?.(
        "Máy chưa có gói giọng đọc tiếng Trung (Google TTS). Mở Cài đặt → Cài gói giọng đọc tiếng Trung để bật âm thanh!"
      );
    }
    if (
      event === "done" ||
      event === "error" ||
      event === "stop" ||
      event === "unavailable"
    ) {
      const resolve = pendingTtsResolvers.get(utteranceId);
      if (resolve) {
        pendingTtsResolvers.delete(utteranceId);
        resolve();
      }
    }
  };
}

export function stopSpeaking(): void {
  if (typeof window === "undefined") return;
  if (window.XiaoMeiAndroid?.stopSpeak) {
    window.XiaoMeiAndroid.stopSpeak();
  }
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  // Immediately release any awaiting voice-call promises so interrupt/pause is 0ms
  for (const [, resolve] of pendingTtsResolvers) {
    resolve();
  }
  pendingTtsResolvers.clear();
}

export function speakChinese(
  text: string,
  accent: VoiceAccent = "zh-TW",
  rate = 0.9
): void {
  if (!text.trim() || typeof window === "undefined") return;

  const clampedRate = Math.min(1.4, Math.max(0.55, rate));

  if (window.XiaoMeiAndroid?.speakWithId) {
    ensureTtsListener();
    const id = `tap_${Date.now()}`;
    window.XiaoMeiAndroid.speakWithId(id, text, accent, clampedRate, false);
    return;
  }

  if (window.XiaoMeiAndroid?.speak) {
    window.XiaoMeiAndroid.speak(text, accent, clampedRate);
    return;
  }

  if (!("speechSynthesis" in window)) {
    ttsWarningListener?.("Thiết bị hiện tại chưa hỗ trợ phát âm thanh TTS.");
    return;
  }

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

export function speakChineseAsync(
  text: string,
  accent: VoiceAccent = "zh-TW",
  rate = 0.9
): Promise<void> {
  if (!text.trim() || typeof window === "undefined") {
    return Promise.resolve();
  }

  const clampedRate = Math.min(1.4, Math.max(0.55, rate));
  const estimatedMs = Math.max(2500, Math.min(28000, text.length * 360));

  if (window.XiaoMeiAndroid?.speakWithId) {
    ensureTtsListener();
    const id = `utt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(safetyTimer);
        pendingTtsResolvers.delete(id);
        resolve();
      };
      const safetyTimer = window.setTimeout(done, estimatedMs);
      pendingTtsResolvers.set(id, done);
      window.XiaoMeiAndroid!.speakWithId!(id, text, accent, clampedRate, false);
    });
  }

  if (!("speechSynthesis" in window)) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(safetyTimer);
      resolve();
    };
    const safetyTimer = window.setTimeout(done, estimatedMs);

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

    utterance.onend = done;
    utterance.onerror = done;
    window.speechSynthesis.speak(utterance);
  });
}

// ---------- Single-Turn & Continuous Speech Recognition ----------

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
  if (
    window.XiaoMeiAndroid?.startContinuousListen ||
    window.XiaoMeiAndroid?.startVoiceInput
  ) {
    return true;
  }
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

  if (window.XiaoMeiAndroid?.startVoiceInput) {
    let closed = false;
    window.__xmNativeVoiceResult = (textB64: string, errorB64: string) => {
      if (closed) return;
      closed = true;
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
      if (!closed) {
        closed = true;
        params.onEnd();
      }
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

export function startContinuousVoiceTurn(params: {
  accent: VoiceAccent;
  onReady?: () => void;
  onPartial?: (text: string) => void;
  onRms?: (level: number) => void;
  onFinal: (text: string) => void;
  onNoSpeech: () => void;
  onError: (message: string) => void;
}): () => void {
  if (typeof window === "undefined") return () => {};

  if (window.XiaoMeiAndroid?.startContinuousListen) {
    let stopped = false;

    window.__xmNativeListenRms = (level: number) => {
      if (!stopped) params.onRms?.(level);
    };

    window.__xmNativeListenEvent = (
      eventType: string,
      textB64: string,
      errorB64: string
    ) => {
      if (stopped) return;
      const text = decodeBase64Utf8(textB64);
      const err = decodeBase64Utf8(errorB64);

      if (eventType === "ready") {
        params.onReady?.();
      } else if (eventType === "partial" && text) {
        params.onPartial?.(text);
      } else if (eventType === "final" && text) {
        stopped = true;
        params.onFinal(text);
      } else if (eventType === "no_speech") {
        stopped = true;
        params.onNoSpeech();
      } else if (eventType === "error") {
        stopped = true;
        params.onError(err || "Không thể khởi động micro.");
      }
    };

    window.XiaoMeiAndroid.startContinuousListen(params.accent);

    return () => {
      if (stopped) return;
      stopped = true;
      window.XiaoMeiAndroid?.stopContinuousListen?.();
    };
  }

  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    params.onError(
      "Trình duyệt này chưa hỗ trợ nhận diện giọng nói liên tục. Hãy dùng Chrome/Edge hoặc ứng dụng Android APK."
    );
    return () => {};
  }

  let stopped = false;
  let lastTranscript = "";
  let gotResult = false;

  const recognition = new Ctor();
  recognition.lang = params.accent;
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    if (stopped) return;
    let combined = "";
    let isFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      combined += event.results[i][0]?.transcript ?? "";
      if (event.results[i].isFinal) isFinal = true;
    }
    lastTranscript = combined.trim();
    if (lastTranscript) {
      params.onPartial?.(lastTranscript);
      params.onRms?.(0.65);
    }
    if (isFinal && lastTranscript) {
      gotResult = true;
      stopped = true;
      params.onFinal(lastTranscript);
    }
  };

  recognition.onerror = (event) => {
    if (stopped) return;
    stopped = true;
    if (event.error === "not-allowed") {
      params.onError("Bạn cần cấp quyền Microphone cho trình duyệt.");
    } else if (event.error === "no-speech" || event.error === "aborted") {
      params.onNoSpeech();
    } else {
      params.onError(`Lỗi micro (${event.error}). Hãy thử bật lại.`);
    }
  };

  recognition.onend = () => {
    if (stopped) return;
    stopped = true;
    if (!gotResult && lastTranscript) {
      params.onFinal(lastTranscript);
    } else if (!gotResult) {
      params.onNoSpeech();
    }
  };

  try {
    recognition.start();
    params.onReady?.();
  } catch {
    stopped = true;
    params.onError("Không khởi động được Microphone.");
  }

  return () => {
    if (stopped) return;
    stopped = true;
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  };
}

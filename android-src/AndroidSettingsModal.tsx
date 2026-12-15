import { useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Server,
  Smartphone,
  Volume2,
  X,
  AlertCircle,
} from "lucide-react";
import {
  getAndroidBridge,
  openAndroidTtsSettings,
  speakChinese,
} from "@/lib/speech/web-speech";
import {
  normalizeOmniRouteUrl,
  probeOmniRouteMobile,
  type MobileOmniRouteSettings,
} from "./omniroute-mobile";
import type { LearnerProfile, PhoneticMode, TocflLevel, VoiceAccent } from "@/types/tutor";

interface AndroidSettingsModalProps {
  profile: LearnerProfile;
  omniSettings: MobileOmniRouteSettings;
  onUpdateProfile: (next: LearnerProfile) => void;
  onSaveOmniSettings: (next: MobileOmniRouteSettings) => void;
  onClose: () => void;
}

export function AndroidSettingsModal({
  profile,
  omniSettings,
  onUpdateProfile,
  onSaveOmniSettings,
  onClose,
}: AndroidSettingsModalProps) {
  const [baseURL, setBaseURL] = useState(omniSettings.baseURL);
  const [apiKey, setApiKey] = useState(omniSettings.apiKey);
  const [model, setModel] = useState(omniSettings.model);
  const [showKey, setShowKey] = useState(false);

  const [testing, setTesting] = useState(false);
  const [probeResult, setProbeResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const isNative = Boolean(getAndroidBridge());

  const handleSaveAndTest = async (runProbe: boolean) => {
    const cleanUrl = normalizeOmniRouteUrl(baseURL);
    setBaseURL(cleanUrl);
    const next: MobileOmniRouteSettings = {
      baseURL: cleanUrl,
      apiKey: apiKey.trim(),
      model: model.trim() || "auto",
    };
    onSaveOmniSettings(next);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);

    if (runProbe) {
      setTesting(true);
      const res = await probeOmniRouteMobile(next);
      setProbeResult({ ok: res.ok, message: res.message });
      setTesting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1E1B18]/45 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-label="Cài đặt OmniRoute & Học tập"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#E6DDD0] bg-white p-5 shadow-[0_-12px_40px_rgba(30,27,24,0.2)] sm:rounded-3xl sm:p-6"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-tc-serif text-lg font-bold text-[#1E1B18]">
              Cài đặt OmniRoute & Giọng nói
            </h2>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#8B7F71]">
              <Smartphone className="h-3 w-3" />
              小美華語 Android v1.2.0 · Nút Home nổi & Đối thoại liên tục
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-xl p-2 text-[#6E6358] hover:bg-[#F3EDE2] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* OmniRoute Gateway Setup */}
        <section className="mt-5 space-y-3 rounded-2xl border border-[#E6DDD0] bg-[#FFFDFA] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1E1B18]">
            <Server className="h-4 w-4 text-[#C2412D]" />
            <span>Kết nối OmniRoute Railway</span>
          </div>

          <label className="block text-xs">
            <span className="font-semibold text-[#5B5147]">OmniRoute Endpoint (/v1)</span>
            <input
              type="url"
              value={baseURL}
              onChange={(e) => setBaseURL(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DFD5C5] bg-white px-3 py-2 text-xs text-[#1E1B18] focus:border-[#C2412D] focus:outline-none"
            />
          </label>

          <label className="block text-xs">
            <span className="flex items-center gap-1 font-semibold text-[#5B5147]">
              <KeyRound className="h-3 w-3 text-[#C2412D]" />
              OmniRoute API Key (lưu riêng trên điện thoại)
            </span>
            <div className="relative mt-1">
              <input
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Dán API Key tạo từ OmniRoute Dashboard..."
                className="w-full rounded-xl border border-[#DFD5C5] bg-white py-2 pl-3 pr-10 text-xs text-[#1E1B18] focus:border-[#C2412D] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#8B7F71] cursor-pointer"
                aria-label="Hiện/ẩn API Key"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-[#5B5147]">Model / Combo</span>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="auto"
              className="mt-1 w-full rounded-xl border border-[#DFD5C5] bg-white px-3 py-2 text-xs text-[#1E1B18] focus:border-[#C2412D] focus:outline-none"
            />
          </label>

          {probeResult && (
            <div
              className={`flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${
                probeResult.ok
                  ? "bg-[#F4F8F6] text-[#2B6B57]"
                  : "bg-[#FDF2F0] text-[#A53322]"
              }`}
            >
              {probeResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{probeResult.message}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-medium text-[#2B6B57]">
              {savedNotice ? "Đã lưu an toàn trên máy!" : ""}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSaveAndTest(true)}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD5C5] bg-white px-3 py-2 text-xs font-semibold text-[#1E1B18] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${testing ? "animate-spin" : ""}`} />
                Kiểm tra
              </button>
              <button
                type="button"
                onClick={() => handleSaveAndTest(false)}
                className="rounded-xl bg-[#C2412D] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Lưu cấu hình
              </button>
            </div>
          </div>
        </section>

        {/* Learner Preferences */}
        <section className="mt-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#8B7F71]">
            Tùy chỉnh học Tiếng Trung Phồn thể
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs">
              <span className="font-semibold text-[#4A423A]">Tên gọi của bạn</span>
              <input
                type="text"
                value={profile.displayName}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, displayName: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-3 py-2 text-xs text-[#1E1B18]"
              />
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-[#4A423A]">Cấp độ TOCFL</span>
              <select
                value={profile.tocflLevel}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    tocflLevel: e.target.value as TocflLevel,
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-2.5 py-2 text-xs text-[#1E1B18]"
              >
                <option value="beginner">Sơ cấp (A)</option>
                <option value="intermediate">Trung cấp (B)</option>
                <option value="advanced">Nâng cao (C)</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-[#4A423A]">Phiên âm</span>
              <select
                value={profile.phoneticMode}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    phoneticMode: e.target.value as PhoneticMode,
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-2.5 py-2 text-xs text-[#1E1B18]"
              >
                <option value="pinyin">Pinyin</option>
                <option value="zhuyin">Zhuyin (注音)</option>
                <option value="none">Ẩn phiên âm</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-[#4A423A]">Giọng đọc TTS</span>
              <select
                value={profile.voiceAccent}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    voiceAccent: e.target.value as VoiceAccent,
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-2.5 py-2 text-xs text-[#1E1B18]"
              >
                <option value="zh-TW">Đài Loan (zh-TW)</option>
                <option value="zh-CN">Bắc Kinh (zh-CN)</option>
              </select>
            </label>
          </div>

          <div className="space-y-3 rounded-2xl bg-[#FBF8F3] px-3.5 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 font-medium text-[#352F29]">
                <span>Tốc độ đọc: {profile.voiceSpeed.toFixed(2)}x</span>
                <input
                  type="range"
                  min={0.65}
                  max={1.25}
                  step={0.05}
                  value={profile.voiceSpeed}
                  onChange={(e) =>
                    onUpdateProfile({
                      ...profile,
                      voiceSpeed: Number(e.target.value),
                    })
                  }
                  className="accent-[#C2412D]"
                />
              </label>

              <label className="inline-flex items-center gap-2 font-medium text-[#352F29] cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.autoTranslate}
                  onChange={(e) =>
                    onUpdateProfile({ ...profile, autoTranslate: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#C2412D]"
                />
                Hiện sẵn dịch Việt
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[#E6DDD0] pt-2.5">
              <button
                type="button"
                onClick={() =>
                  speakChinese(
                    "你好！我是小美，歡迎跟我練習台灣華語！",
                    profile.voiceAccent,
                    profile.voiceSpeed
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD5C5] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#1E1B18] cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#C2412D]" />
                Nghe thử giọng đọc
              </button>

              {isNative && (
                <button
                  type="button"
                  onClick={() => openAndroidTtsSettings()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FDF6EB] px-3 py-1.5 text-[11px] font-semibold text-[#8C5B18] cursor-pointer"
                >
                  Cài gói giọng Trung (Android TTS)
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

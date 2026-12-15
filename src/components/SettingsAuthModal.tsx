"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Database,
  LogOut,
  RefreshCw,
  Server,
  ShieldCheck,
  X,
  AlertCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { LearnerProfile, PhoneticMode, TocflLevel, VoiceAccent } from "@/types/tutor";

export interface HealthStatus {
  omniroute: {
    baseURL: string;
    model: string;
    configured: boolean;
    reachable: boolean | null;
    availableModelCount: number | null;
    error: string | null;
  };
  supabase: {
    configured: boolean;
    authenticated: boolean;
  };
}

interface SettingsAuthModalProps {
  profile: LearnerProfile;
  userEmail: string | null;
  health: HealthStatus | null;
  probingHealth: boolean;
  onUpdateProfile: (next: LearnerProfile) => void;
  onProbeHealth: () => void;
  onAuthChange: () => void;
  onClose: () => void;
}

export function SettingsAuthModal({
  profile,
  userEmail,
  health,
  probingHealth,
  onUpdateProfile,
  onProbeHealth,
  onAuthChange,
  onClose,
}: SettingsAuthModalProps) {
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) {
      setAuthStatus("Supabase chưa được cấu hình trong .env.local.");
      return;
    }

    setAuthBusy(true);
    setAuthStatus(null);
    try {
      if (authMode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setAuthStatus(error.message);
        } else {
          setAuthStatus("Đăng nhập thành công! Đang đồng bộ dữ liệu...");
          onAuthChange();
        }
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) {
          setAuthStatus(error.message);
        } else {
          setAuthStatus(
            "Đăng ký thành công! Kiểm tra email xác nhận (nếu bật email confirm) hoặc đăng nhập ngay."
          );
          onAuthChange();
        }
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthStatus("Đã đăng xuất — chuyển sang chế độ Khách cục bộ.");
    onAuthChange();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B18]/45 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-label="Cài đặt học tập & Kết nối OmniRoute / Supabase"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#E6DDD0] bg-white p-6 shadow-[0_24px_60px_rgba(30,27,24,0.22)]"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-tc-serif text-xl font-bold text-[#1E1B18]">
            Cài đặt & Kết nối hệ thống
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="rounded-lg p-1.5 text-[#6E6358] hover:bg-[#F3EDE2] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Learning Preferences */}
        <section className="mt-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#8B7F71]">
            Cá nhân hóa học Tiếng Trung Phồn thể
          </h3>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-semibold text-[#4A423A]">Tên gọi trong hội thoại</span>
              <input
                type="text"
                value={profile.displayName}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, displayName: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-3 py-2 text-xs text-[#1E1B18] focus:border-[#C2412D] focus:outline-none"
              />
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-[#4A423A]">Trình độ TOCFL mặc định</span>
              <select
                value={profile.tocflLevel}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    tocflLevel: e.target.value as TocflLevel,
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-3 py-2 text-xs text-[#1E1B18] focus:border-[#C2412D] focus:outline-none"
              >
                <option value="beginner">Sơ cấp (TOCFL Band A)</option>
                <option value="intermediate">Trung cấp (TOCFL Band B)</option>
                <option value="advanced">Nâng cao (TOCFL Band C)</option>
              </select>
            </label>

            <label className="block text-xs">
              <span className="font-semibold text-[#4A423A]">Phiên âm hiển thị</span>
              <select
                value={profile.phoneticMode}
                onChange={(e) =>
                  onUpdateProfile({
                    ...profile,
                    phoneticMode: e.target.value as PhoneticMode,
                  })
                }
                className="mt-1 w-full rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-3 py-2 text-xs text-[#1E1B18] focus:border-[#C2412D] focus:outline-none"
              >
                <option value="pinyin">Pinyin (có dấu thanh)</option>
                <option value="zhuyin">Zhuyin Đài Loan (注音符號)</option>
                <option value="none">Ẩn phiên âm (chỉ chữ Phồn thể)</option>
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
                className="mt-1 w-full rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-3 py-2 text-xs text-[#1E1B18] focus:border-[#C2412D] focus:outline-none"
              >
                <option value="zh-TW">Giọng Đài Loan (zh-TW)</option>
                <option value="zh-CN">Giọng Bắc Kinh (zh-CN)</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FBF8F3] px-4 py-3 text-xs">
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
                  onUpdateProfile({
                    ...profile,
                    autoTranslate: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded accent-[#C2412D]"
              />
              Hiện sẵn bản dịch tiếng Việt
            </label>
          </div>
        </section>

        {/* OmniRoute + Supabase Diagnostics */}
        <section className="mt-6 space-y-3 border-t border-[#EFE7DB] pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#8B7F71]">
              Trạng thái OmniRoute & Supabase
            </h3>
            <button
              type="button"
              onClick={onProbeHealth}
              disabled={probingHealth}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DFD5C5] px-2.5 py-1 text-[11px] font-semibold text-[#1E1B18] hover:bg-[#F3EDE2] cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${probingHealth ? "animate-spin" : ""}`} />
              Kiểm tra kết nối
            </button>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2 rounded-2xl border border-[#E6DDD0] bg-[#FFFDFA] p-3.5">
              <div className="flex items-start gap-2.5">
                <Server className="mt-0.5 h-4 w-4 text-[#C2412D]" />
                <div>
                  <div className="font-semibold text-[#1E1B18]">
                    OmniRoute AI Gateway (model: <code>{health?.omniroute.model || "auto"}</code>)
                  </div>
                  <div className="mt-0.5 break-all text-[11px] text-[#6E6358]">
                    {health?.omniroute.baseURL ||
                      "https://omniroute-production-840d4e3e.up.railway.app/v1"}
                  </div>
                  {!health?.omniroute.configured && (
                    <p className="mt-1 text-[11px] text-[#8C5B18]">
                      Chưa nạp <code>OMNIROUTE_API_KEY</code> trong <code>.env.local</code> — đang chạy chế độ xem trước.
                    </p>
                  )}
                  {health?.omniroute.error && (
                    <p className="mt-1 text-[11px] text-[#A53322]">
                      {health.omniroute.error}
                    </p>
                  )}
                </div>
              </div>
              {health?.omniroute.configured ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#2B6B57]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#2B6B57]">
                  <CheckCircle2 className="h-3 w-3" />
                  {health.omniroute.reachable === true
                    ? `Online (${health.omniroute.availableModelCount ?? "?"} models)`
                    : "Đã nạp key"}
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FDF6EB] px-2.5 py-0.5 text-[11px] font-semibold text-[#8C5B18]">
                  <AlertCircle className="h-3 w-3" />
                  Demo
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E6DDD0] bg-[#FFFDFA] p-3.5">
              <div className="flex items-center gap-2.5">
                <Database className="h-4 w-4 text-[#2B6B57]" />
                <div>
                  <div className="font-semibold text-[#1E1B18]">
                    Supabase Auth & PostgreSQL (pgvector)
                  </div>
                  <div className="text-[11px] text-[#6E6358]">
                    {userEmail
                      ? `Đang đồng bộ tài khoản: ${userEmail}`
                      : "Đang lưu cục bộ (Guest Mode) — đăng nhập để đồng bộ đám mây"}
                  </div>
                </div>
              </div>
              <ShieldCheck className="h-4 w-4 text-[#2B6B57]" />
            </div>
          </div>
        </section>

        {/* Supabase Auth Form */}
        <section className="mt-6 border-t border-[#EFE7DB] pt-5">
          {userEmail ? (
            <div className="flex items-center justify-between rounded-2xl bg-[#F4F8F6] px-4 py-3 text-xs">
              <span className="font-medium text-[#2B6B57]">
                Đã đăng nhập: {userEmail}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 font-semibold text-[#A53322] border border-[#E6DDD0] hover:bg-[#FDF2F0] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Đăng xuất
              </button>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#8B7F71]">
                  Đồng bộ tài khoản Supabase
                </h3>
                <div className="flex rounded-lg bg-[#F3EDE2] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setAuthMode("signin")}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      authMode === "signin" ? "bg-white text-[#1E1B18]" : "text-[#6E6358]"
                    }`}
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode("signup")}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      authMode === "signup" ? "bg-white text-[#1E1B18]" : "text-[#6E6358]"
                    }`}
                  >
                    Đăng ký
                  </button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email của bạn"
                  className="rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-3 py-2 text-xs text-[#1E1B18] focus:border-[#C2412D] focus:outline-none"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mật khẩu (tối thiểu 6 ký tự)"
                  className="rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-3 py-2 text-xs text-[#1E1B18] focus:border-[#C2412D] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#6E6358]">{authStatus}</span>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#352F29] disabled:opacity-50 cursor-pointer"
                >
                  {authBusy
                    ? "Đang xử lý..."
                    : authMode === "signin"
                    ? "Đăng nhập Supabase"
                    : "Tạo tài khoản"}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

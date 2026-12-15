"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, Compass, History, MapPin, Sparkles } from "lucide-react";
import { SCENARIOS } from "@/lib/tutor/scenarios";
import type { ChatSessionRecord, Scenario, TocflLevel } from "@/types/tutor";

interface ScenariosViewProps {
  activeScenarioId: string;
  recentSessions: ChatSessionRecord[];
  onSelectScenario: (scenario: Scenario) => void;
  onResumeSession: (session: ChatSessionRecord) => void;
}

const LEVEL_META: Record<TocflLevel, { label: string; badge: string }> = {
  beginner: {
    label: "Sơ cấp · TOCFL A",
    badge: "bg-[#2B6B57]/12 text-[#2B6B57]",
  },
  intermediate: {
    label: "Trung cấp · TOCFL B",
    badge: "bg-[#C4842E]/14 text-[#8C5B18]",
  },
  advanced: {
    label: "Nâng cao · TOCFL C",
    badge: "bg-[#C2412D]/12 text-[#A53322]",
  },
};

export function ScenariosView({
  activeScenarioId,
  recentSessions,
  onSelectScenario,
  onResumeSession,
}: ScenariosViewProps) {
  const [filter, setFilter] = useState<TocflLevel | "all">("all");

  const filtered =
    filter === "all"
      ? SCENARIOS
      : SCENARIOS.filter((s) => s.tocflLevel === filter);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-8">
      {/* Editorial Taipei Header */}
      <div className="relative overflow-hidden rounded-3xl border border-[#E6DDD0] bg-[#1E1B18] text-white shadow-[0_14px_34px_rgba(30,27,24,0.1)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="./images/taipei-cafe.jpg"
          alt="Không gian quán ăn và phố đèn lồng Đài Bắc"
          className="h-44 w-full object-cover object-center opacity-55 sm:h-52"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1E1B18]/92 via-[#1E1B18]/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
          <div className="flex items-center gap-2 text-xs font-medium text-[#F5D7B0]">
            <Compass className="h-3.5 w-3.5" />
            <span>Kịch bản thực tế tại Đài Loan · 台灣情境會話</span>
          </div>
          <h1 className="mt-1.5 font-tc-serif text-2xl font-bold tracking-tight sm:text-3xl">
            Chọn tình huống trò chuyện 1-vs-1
          </h1>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#E6DDD0] sm:text-sm">
            Mỗi kịch bản có bộ nhiệm vụ giao tiếp nhỏ và phong cách phản hồi tùy chỉnh theo cấp độ TOCFL của bạn.
          </p>
        </div>
      </div>

      {/* Level Filter Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {(
          [
            { id: "all", label: "Tất cả kịch bản" },
            { id: "beginner", label: "Sơ cấp (TOCFL A)" },
            { id: "intermediate", label: "Trung cấp (TOCFL B)" },
            { id: "advanced", label: "Nâng cao (TOCFL C)" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              filter === tab.id
                ? "bg-[#1E1B18] text-white"
                : "border border-[#E6DDD0] bg-white text-[#6E6358] hover:border-[#C2412D]/40 hover:text-[#1E1B18]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scenario Cards */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {filtered.map((scenario) => {
          const levelMeta = LEVEL_META[scenario.tocflLevel];
          const isActive = scenario.id === activeScenarioId;

          return (
            <article
              key={scenario.id}
              className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 transition-all hover:shadow-[0_10px_24px_rgba(30,27,24,0.06)] ${
                isActive ? "border-[#C2412D]/60 ring-1 ring-[#C2412D]/15" : "border-[#E6DDD0]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${levelMeta.badge}`}>
                    {levelMeta.label}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#8B7F71] font-tc">
                    <MapPin className="h-3 w-3" />
                    {scenario.locationTraditional}
                  </span>
                </div>

                <h2 className="mt-3 text-base font-bold text-[#1E1B18]">
                  {scenario.titleVi}
                </h2>
                <p className="font-tc text-sm font-medium text-[#C2412D]">
                  {scenario.titleTraditional}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#6E6358]">
                  {scenario.subtitleVi}
                </p>

                <ul className="mt-3.5 space-y-1.5 border-t border-[#F3EDE2] pt-3">
                  {scenario.missions.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-start gap-2 text-[11px] text-[#5B5147]"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9BCA7]" />
                      <span>{m.labelVi}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 flex items-center justify-between pt-2">
                <div className="flex flex-wrap gap-1">
                  {scenario.starterVocab.slice(0, 3).map((v) => (
                    <span
                      key={v.hanzi}
                      className="rounded-md bg-[#FBF8F3] px-2 py-0.5 font-tc text-[11px] text-[#6E6358]"
                    >
                      {v.hanzi}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectScenario(scenario)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C2412D] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A53322] cursor-pointer"
                >
                  <span>{isActive ? "Đang học" : "Bắt đầu"}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Past Sessions & Summaries */}
      {recentSessions.length > 0 && (
        <section className="mt-9">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1E1B18]">
            <History className="h-4 w-4 text-[#C2412D]" />
            <h2>Phiên hội thoại gần đây & Tóm tắt trí nhớ</h2>
          </div>

          <div className="mt-3 space-y-3">
            {recentSessions.slice(0, 6).map((sess) => (
              <div
                key={sess.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E6DDD0] bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#1E1B18]">
                      {sess.title}
                    </span>
                    <span className="rounded-full bg-[#F3EDE2] px-2 py-0.5 text-[11px] text-[#6E6358]">
                      {sess.messages.length} tin nhắn
                    </span>
                  </div>
                  {sess.summary ? (
                    <p className="mt-1 line-clamp-2 text-xs text-[#6E6358]">
                      {sess.summary.summaryVi}
                    </p>
                  ) : (
                    <p className="mt-1 flex items-center gap-1 text-xs text-[#8B7F71]">
                      <Sparkles className="h-3 w-3" />
                      Chưa tóm tắt — bấm tiếp tục để trò chuyện và lưu trí nhớ phiên
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onResumeSession(sess)}
                  className="shrink-0 self-start rounded-xl border border-[#DFD5C5] px-3.5 py-2 text-xs font-semibold text-[#1E1B18] transition-colors hover:bg-[#F3EDE2] sm:self-center cursor-pointer"
                >
                  Tiếp tục phiên
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

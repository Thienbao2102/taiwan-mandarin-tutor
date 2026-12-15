"use client";

import { useState } from "react";
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Sparkles,
  Volume2,
} from "lucide-react";
import { speakChinese } from "@/lib/speech/web-speech";
import type { GrammarFeedback, VoiceAccent } from "@/types/tutor";

interface GrammarFeedbackCardProps {
  feedback: GrammarFeedback;
  accent: VoiceAccent;
  speed: number;
  savedHanziSet: Set<string>;
  onSaveVocab: (item: { hanzi: string; meaningVi: string; example?: string }) => void;
}

export function GrammarFeedbackCard({
  feedback,
  accent,
  speed,
  savedHanziSet,
  onSaveVocab,
}: GrammarFeedbackCardProps) {
  const [expanded, setExpanded] = useState(!feedback.isNatural);

  const scoreTone =
    feedback.score >= 85
      ? "bg-[#2B6B57]/12 text-[#2B6B57]"
      : feedback.score >= 65
      ? "bg-[#C4842E]/14 text-[#8C5B18]"
      : "bg-[#C2412D]/12 text-[#A53322]";

  return (
    <div className="mt-2 max-w-[92%] self-end rounded-2xl border border-[#E6DDD0] bg-[#FFFDFA] text-xs shadow-[0_2px_8px_rgba(30,27,24,0.03)]">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${scoreTone}`}>
            {feedback.score}/100
          </span>
          <span className="truncate font-medium text-[#4A423A]">
            {feedback.isNatural
              ? "Tự nhiên! Xem gợi ý nói chuẩn Đài Loan"
              : "Gợi ý sửa câu & cách người Đài nói"}
          </span>
        </div>
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#8B7F71]" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8B7F71]" />
        )}
      </button>

      {expanded && (
        <div className="space-y-2.5 border-t border-[#EFE7DB] px-3.5 py-3">
          {feedback.correctedTraditional && (
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[#8B7F71]">
                  Câu chuẩn Phồn thể
                </span>
                <p className="mt-0.5 font-tc text-sm font-medium text-[#1E1B18]">
                  {feedback.correctedTraditional}
                </p>
              </div>
              <button
                type="button"
                onClick={() => speakChinese(feedback.correctedTraditional, accent, speed)}
                className="rounded-lg p-1.5 text-[#6E6358] hover:bg-[#F3EDE2] cursor-pointer"
                aria-label="Nghe câu chuẩn"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {feedback.taiwanNaturalAlternative &&
            feedback.taiwanNaturalAlternative !== feedback.correctedTraditional && (
              <div className="flex items-start justify-between gap-2 rounded-xl bg-[#F4F8F6] px-3 py-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2B6B57]">
                    <Sparkles className="h-3 w-3" />
                    Người Đài Loan hay nói (地道說法)
                  </span>
                  <p className="mt-0.5 font-tc text-sm font-medium text-[#1E1B18]">
                    {feedback.taiwanNaturalAlternative}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speakChinese(feedback.taiwanNaturalAlternative, accent, speed)
                  }
                  className="rounded-lg p-1.5 text-[#2B6B57] hover:bg-[#2B6B57]/10 cursor-pointer"
                  aria-label="Nghe cách nói tự nhiên Đài Loan"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

          {feedback.explanationVi && (
            <p className="leading-relaxed text-[#4A423A]">{feedback.explanationVi}</p>
          )}

          {feedback.grammarTip && (
            <div className="flex items-start gap-2 rounded-xl bg-[#FDF6EB] px-3 py-2 text-[#7C5014]">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C4842E]" />
              <span className="leading-relaxed">{feedback.grammarTip}</span>
            </div>
          )}

          {feedback.implicitIntentNote && (
            <p className="rounded-xl bg-[#F8F4EE] px-3 py-2 text-[#5B5147]">
              <span className="font-semibold text-[#C2412D]">Sắc thái / Ý ngầm (委婉語): </span>
              {feedback.implicitIntentNote}
            </p>
          )}

          {feedback.extractedVocab.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {feedback.extractedVocab.map((v) => {
                const alreadySaved = savedHanziSet.has(v.hanzi);
                return (
                  <button
                    key={v.hanzi}
                    type="button"
                    disabled={alreadySaved}
                    onClick={() => onSaveVocab(v)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      alreadySaved
                        ? "border-[#2B6B57]/30 bg-[#2B6B57]/10 text-[#2B6B57]"
                        : "border-[#DFD5C5] bg-white text-[#1E1B18] hover:border-[#C2412D] hover:text-[#C2412D]"
                    }`}
                  >
                    {alreadySaved ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <BookmarkPlus className="h-3 w-3" />
                    )}
                    <span className="font-tc">{v.hanzi}</span>
                    <span className="text-[#7C7063]">· {v.meaningVi}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

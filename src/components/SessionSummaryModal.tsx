"use client";

import { BookmarkPlus, CheckCircle2, Sparkles, X } from "lucide-react";
import type { SessionSummary } from "@/types/tutor";

interface SessionSummaryModalProps {
  summary: SessionSummary;
  onSaveAllAndClose: () => void;
  onClose: () => void;
}

export function SessionSummaryModal({
  summary,
  onSaveAllAndClose,
  onClose,
}: SessionSummaryModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B18]/45 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-label="Tổng kết phiên hội thoại"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E6DDD0] bg-[#FFFFFF] p-6 shadow-[0_24px_60px_rgba(30,27,24,0.22)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#2B6B57]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#2B6B57]">
              <Sparkles className="h-3 w-3" />
              Session Memory Đã Tạo
            </span>
            <h2 className="mt-2 font-tc-serif text-xl font-bold text-[#1E1B18]">
              Tổng kết phiên luyện nói
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tổng kết"
            className="rounded-lg p-1.5 text-[#6E6358] hover:bg-[#F3EDE2] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          <div className="rounded-2xl bg-[#FBF8F3] p-4">
            <p className="font-tc text-sm font-medium text-[#1E1B18]">
              {summary.summaryTraditional}
            </p>
            <p className="mt-1.5 leading-relaxed text-[#5B5147]">{summary.summaryVi}</p>
          </div>

          {summary.strengths.length > 0 && (
            <div>
              <h3 className="font-bold text-[#2B6B57]">Điểm làm rất tốt</h3>
              <ul className="mt-1.5 space-y-1 text-[#352F29]">
                {summary.strengths.map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2B6B57]" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {summary.weaknesses.length > 0 && (
            <div>
              <h3 className="font-bold text-[#8C5B18]">Điểm cần ôn buổi tới</h3>
              <ul className="mt-1.5 space-y-1 text-[#4A423A]">
                {summary.weaknesses.map((w, i) => (
                  <li key={i} className="rounded-xl bg-[#FDF6EB] px-3 py-2">
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-[#E6DDD0] bg-[#FFFDFA] p-3.5">
            <span className="text-[11px] font-semibold text-[#C2412D]">
              Câu mở lời Tiểu Mỹ sẽ nhớ cho buổi học sau:
            </span>
            <p className="mt-1 font-tc text-sm text-[#1E1B18]">
              「{summary.nextSessionHook}」
            </p>
          </div>

          {summary.suggestedFlashcards.length > 0 && (
            <div>
              <h3 className="font-bold text-[#1E1B18]">
                Từ vựng trích xuất sang Flashcard SRS ({summary.suggestedFlashcards.length})
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {summary.suggestedFlashcards.map((f) => (
                  <div
                    key={f.hanzi}
                    className="rounded-xl border border-[#E6DDD0] bg-[#FBF8F3] px-3 py-1.5"
                  >
                    <span className="font-tc font-bold text-[#1E1B18]">{f.hanzi}</span>
                    <span className="ml-1.5 text-[#6E6358]">· {f.meaningVi}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DFD5C5] px-4 py-2.5 text-xs font-semibold text-[#5B5147] hover:bg-[#F3EDE2] cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={onSaveAllAndClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C2412D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#A53322] cursor-pointer"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            Lưu Trí nhớ & {summary.suggestedFlashcards.length} Flashcards
          </button>
        </div>
      </div>
    </div>
  );
}

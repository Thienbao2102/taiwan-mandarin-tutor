"use client";

import { BookmarkPlus, Check, Loader2, Volume2, X } from "lucide-react";
import { speakChinese } from "@/lib/speech/web-speech";
import type { VoiceAccent } from "@/types/tutor";

export interface LookupResult {
  hanzi: string;
  pinyin: string;
  zhuyin: string;
  meaningVi: string;
  partOfSpeech: string;
  taiwanNote?: string;
  example?: string;
}

interface WordLookupPopoverProps {
  loading: boolean;
  word: string;
  result: LookupResult | null;
  accent: VoiceAccent;
  speed: number;
  saved: boolean;
  onSaveFlashcard: (entry: LookupResult) => void;
  onClose: () => void;
}

export function WordLookupPopover({
  loading,
  word,
  result,
  accent,
  speed,
  saved,
  onSaveFlashcard,
  onClose,
}: WordLookupPopoverProps) {
  return (
    <div
      role="dialog"
      aria-label="Tra cứu từ vựng tiếng Trung Phồn thể"
      className="fixed inset-x-4 bottom-24 z-[60] mx-auto max-w-md rounded-2xl border border-[#DFD5C5] bg-[#FFFFFF] p-4 shadow-[0_18px_40px_rgba(30,27,24,0.14)] sm:bottom-8"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-tc-serif text-2xl font-bold text-[#1E1B18]">
              {result?.hanzi || word}
            </span>
            {result?.partOfSpeech && (
              <span className="rounded-md bg-[#F3EDE2] px-2 py-0.5 text-[11px] font-medium text-[#6E6358]">
                {result.partOfSpeech}
              </span>
            )}
          </div>
          {result && (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#6E6358]">
              <span className="font-medium text-[#C2412D]">{result.pinyin}</span>
              <span className="text-[#D2C7B8]">•</span>
              <span className="font-tc">{result.zhuyin}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => speakChinese(result?.hanzi || word, accent, speed)}
            aria-label="Nghe phát âm từ"
            className="rounded-lg p-2 text-[#6E6358] transition-colors hover:bg-[#F3EDE2] hover:text-[#1E1B18] cursor-pointer"
          >
            <Volume2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp tra cứu"
            className="rounded-lg p-2 text-[#6E6358] transition-colors hover:bg-[#F3EDE2] hover:text-[#1E1B18] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="mt-3 flex items-center gap-2 py-3 text-sm text-[#6E6358]">
          <Loader2 className="h-4 w-4 animate-spin text-[#C2412D]" />
          <span>Đang tra nghĩa tiếng Đài theo ngữ cảnh...</span>
        </div>
      ) : result ? (
        <div className="mt-3 space-y-2.5">
          <p className="text-sm font-medium text-[#1E1B18]">{result.meaningVi}</p>

          {result.taiwanNote && (
            <div className="rounded-xl bg-[#FDF6EB] px-3 py-2 text-xs leading-relaxed text-[#8C5B18]">
              <span className="font-semibold">Ghi chú Đài Loan: </span>
              {result.taiwanNote}
            </div>
          )}

          {result.example && (
            <p className="font-tc text-xs text-[#6E6358]">
              Ví dụ: <span className="text-[#1E1B18]">{result.example}</span>
            </p>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={saved}
              onClick={() => onSaveFlashcard(result)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                saved
                  ? "bg-[#2B6B57]/12 text-[#2B6B57]"
                  : "bg-[#C2412D] text-white hover:bg-[#A53322]"
              }`}
            >
              {saved ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Đã lưu vào Flashcard
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Lưu vào Flashcard SRS
                </>
              )}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

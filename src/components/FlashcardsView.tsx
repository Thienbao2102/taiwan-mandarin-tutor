"use client";

import { useState } from "react";
import {
  Brain,
  CheckCircle2,
  Plus,
  RotateCw,
  Trash2,
  Volume2,
} from "lucide-react";
import { speakChinese } from "@/lib/speech/web-speech";
import type { SrsRating } from "@/lib/tutor/srs";
import type { FlashcardItem, LearnerMemoryItem, VoiceAccent } from "@/types/tutor";

interface FlashcardsViewProps {
  flashcards: FlashcardItem[];
  memories: LearnerMemoryItem[];
  nowMs: number;
  accent: VoiceAccent;
  speed: number;
  onReviewCard: (cardId: string, rating: SrsRating) => void;
  onDeleteCard: (cardId: string) => void;
  onAddMemory: (type: LearnerMemoryItem["memoryType"], content: string) => void;
  onDeleteMemory: (id: string) => void;
}

export function FlashcardsView({
  flashcards,
  memories,
  nowMs,
  accent,
  speed,
  onReviewCard,
  onDeleteCard,
  onAddMemory,
  onDeleteMemory,
}: FlashcardsViewProps) {
  const [flipped, setFlipped] = useState(false);
  const [newMemoryText, setNewMemoryText] = useState("");
  const [newMemoryType, setNewMemoryType] =
    useState<LearnerMemoryItem["memoryType"]>("fact");

  const dueCards = flashcards.filter(
    (c) => new Date(c.nextReviewAt).getTime() <= nowMs
  );
  const activeCard = dueCards[0] ?? null;

  const handleRate = (rating: SrsRating) => {
    if (!activeCard) return;
    setFlipped(false);
    onReviewCard(activeCard.id, rating);
  };

  const handleAddMemorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newMemoryText.trim();
    if (!cleaned) return;
    onAddMemory(newMemoryType, cleaned);
    setNewMemoryText("");
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-tc-serif text-2xl font-bold text-[#1E1B18]">
            Flashcard SRS & Trí nhớ Tiểu Mỹ
          </h1>
          <p className="mt-1 text-xs text-[#6E6358] sm:text-sm">
            Từ vựng trích xuất từ chính cuộc trò chuyện của bạn, ôn lại theo thuật toán lặp lại ngắt quãng SM-2.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="rounded-full bg-[#C2412D]/12 px-3 py-1 text-[#A53322]">
            {dueCards.length} thẻ cần ôn
          </span>
          <span className="rounded-full bg-[#F3EDE2] px-3 py-1 text-[#5B5147]">
            Tổng {flashcards.length} thẻ
          </span>
        </div>
      </div>

      {/* Interactive SRS Review Card */}
      <section className="mt-6">
        {activeCard ? (
          <div className="rounded-3xl border border-[#E6DDD0] bg-white p-6 shadow-[0_12px_30px_rgba(30,27,24,0.05)] sm:p-8">
            <div className="flex items-center justify-between text-xs text-[#8B7F71]">
              <span>Thẻ cần ôn ({dueCards.length} còn lại)</span>
              <button
                type="button"
                onClick={() => speakChinese(activeCard.hanzi, accent, speed)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FBF8F3] px-3 py-1.5 font-medium text-[#1E1B18] hover:bg-[#F3EDE2] cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#C2412D]" />
                Nghe giọng {accent === "zh-TW" ? "Đài Loan" : "Bắc Kinh"}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFlipped((prev) => !prev)}
              className="mt-6 flex min-h-44 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#DFD5C5] bg-[#FBF8F3] p-6 text-center transition-colors hover:border-[#C2412D]/40 cursor-pointer"
            >
              <span className="font-tc-serif text-4xl font-bold tracking-wide text-[#1E1B18] sm:text-5xl">
                {activeCard.hanzi}
              </span>

              {!flipped ? (
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#8B7F71]">
                  <RotateCw className="h-3.5 w-3.5" />
                  Chạm để lật xem Pinyin, 注音 và nghĩa tiếng Việt
                </span>
              ) : (
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-center gap-2 text-sm">
                    <span className="font-semibold text-[#C2412D]">
                      {activeCard.pinyin}
                    </span>
                    <span className="text-[#D2C7B8]">•</span>
                    <span className="font-tc text-[#5B5147]">
                      {activeCard.zhuyin}
                    </span>
                  </div>
                  <p className="text-base font-semibold text-[#1E1B18]">
                    {activeCard.meaningVi}
                  </p>
                  {activeCard.exampleSentence && (
                    <p className="mt-2 max-w-md font-tc text-xs leading-relaxed text-[#6E6358]">
                      Ngữ cảnh: 「{activeCard.exampleSentence}」
                    </p>
                  )}
                </div>
              )}
            </button>

            {flipped && (
              <div className="mt-5 grid grid-cols-4 gap-2">
                {(
                  [
                    {
                      id: "again",
                      label: "Quên",
                      sub: "10 phút",
                      cls: "border-[#C2412D]/30 bg-[#C2412D]/8 text-[#A53322] hover:bg-[#C2412D]/15",
                    },
                    {
                      id: "hard",
                      label: "Khó",
                      sub: "Ngắn",
                      cls: "border-[#C4842E]/35 bg-[#FDF6EB] text-[#8C5B18] hover:bg-[#F9EAD0]",
                    },
                    {
                      id: "good",
                      label: "Tốt",
                      sub: "Chuẩn SRS",
                      cls: "border-[#2B6B57]/30 bg-[#F4F8F6] text-[#2B6B57] hover:bg-[#E4F0EB]",
                    },
                    {
                      id: "easy",
                      label: "Rất dễ",
                      sub: "Giãn xa",
                      cls: "border-[#DFD5C5] bg-white text-[#1E1B18] hover:bg-[#F3EDE2]",
                    },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => handleRate(btn.id)}
                    className={`rounded-xl border px-2 py-2.5 text-center transition-colors cursor-pointer ${btn.cls}`}
                  >
                    <div className="text-xs font-bold">{btn.label}</div>
                    <div className="mt-0.5 text-[10px] opacity-80">{btn.sub}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-3xl border border-[#E6DDD0] bg-white px-6 py-10 text-center">
            <CheckCircle2 className="h-9 w-9 text-[#2B6B57]" />
            <h2 className="mt-3 text-base font-bold text-[#1E1B18]">
              Bạn đã hoàn thành hết thẻ cần ôn hôm nay!
            </h2>
            <p className="mt-1 max-w-md text-xs text-[#6E6358]">
              Quay lại trò chuyện cùng Tiểu Mỹ và chạm vào bất kỳ chữ Phồn thể nào để lưu thêm từ mới vào bộ thẻ SRS.
            </p>
          </div>
        )}
      </section>

      {/* Saved Vocabulary Grid */}
      {flashcards.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-bold text-[#1E1B18]">
            Kho từ vựng đã lưu ({flashcards.length})
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {flashcards.map((card) => (
              <div
                key={card.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-[#E6DDD0] bg-white p-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="shrink-0 whitespace-nowrap font-tc text-lg font-bold text-[#1E1B18]">
                      {card.hanzi}
                    </span>
                    <span className="text-xs font-medium text-[#C2412D]">
                      {card.pinyin}
                    </span>
                    <span className="font-tc text-[11px] text-[#8B7F71]">
                      {card.zhuyin}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#4A423A]">
                    {card.meaningVi}
                  </p>
                  {card.exampleSentence && (
                    <p className="mt-1 line-clamp-1 font-tc text-[11px] text-[#8B7F71]">
                      {card.exampleSentence}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => speakChinese(card.hanzi, accent, speed)}
                    className="rounded-lg p-1.5 text-[#6E6358] hover:bg-[#F3EDE2] cursor-pointer"
                    aria-label={`Nghe phát âm ${card.hanzi}`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCard(card.id)}
                    className="rounded-lg p-1.5 text-[#8B7F71] hover:bg-[#C2412D]/10 hover:text-[#C2412D] cursor-pointer"
                    aria-label={`Xóa thẻ ${card.hanzi}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Long-Term Memory & Error Bank */}
      <section className="mt-9 rounded-3xl border border-[#E6DDD0] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Brain className="h-4 w-4 text-[#C2412D]" />
          <h2 className="text-sm font-bold text-[#1E1B18]">
            Trí nhớ dài hạn của Tiểu Mỹ (Session Memory & Error Bank)
          </h2>
        </div>
        <p className="mt-1 text-xs text-[#6E6358]">
          Những ghi chú này được nạp tự động vào System Prompt mỗi khi bạn trò chuyện với OmniRoute để AI nhớ sở thích, chuyện cũ và lỗi sai cần ôn lại.
        </p>

        <form
          onSubmit={handleAddMemorySubmit}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <select
            value={newMemoryType}
            onChange={(e) =>
              setNewMemoryType(e.target.value as LearnerMemoryItem["memoryType"])
            }
            className="rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] px-3 py-2 text-xs font-medium text-[#1E1B18] focus:border-[#C2412D] focus:outline-none"
          >
            <option value="fact">Thông tin cá nhân</option>
            <option value="preference">Sở thích / mục tiêu</option>
            <option value="weakness">Lỗi hay mắc (Error Bank)</option>
          </select>
          <input
            type="text"
            value={newMemoryText}
            onChange={(e) => setNewMemoryText(e.target.value)}
            placeholder="Vd: Sắp đi du lịch Đài Bắc tháng sau, hay nhầm thanh 2 và thanh 3..."
            className="flex-1 rounded-xl border border-[#DFD5C5] bg-white px-3.5 py-2 text-xs text-[#1E1B18] placeholder:text-[#A4988B] focus:border-[#C2412D] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#1E1B18] px-4 py-2 text-xs font-semibold text-white hover:bg-[#352F29] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Ghi nhớ
          </button>
        </form>

        <div className="mt-4 space-y-2">
          {memories.length === 0 ? (
            <p className="text-xs italic text-[#8B7F71]">
              Chưa có trí nhớ dài hạn nào. Hãy kết thúc một phiên hội thoại hoặc tự thêm mục tiêu học của bạn ở trên!
            </p>
          ) : (
            memories.map((mem) => (
              <div
                key={mem.id}
                className="flex items-start justify-between gap-3 rounded-xl bg-[#FBF8F3] px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 shrink-0 rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-[#6E6358] border border-[#E6DDD0]">
                    {mem.memoryType === "weakness"
                      ? "Lỗi cần ôn"
                      : mem.memoryType === "session_summary"
                      ? "Phiên trước"
                      : mem.memoryType === "preference"
                      ? "Sở thích"
                      : "Cá nhân"}
                  </span>
                  <span className="leading-relaxed text-[#352F29]">{mem.content}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteMemory(mem.id)}
                  className="shrink-0 text-[#9B8F82] hover:text-[#C2412D] cursor-pointer"
                  aria-label="Xóa trí nhớ"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

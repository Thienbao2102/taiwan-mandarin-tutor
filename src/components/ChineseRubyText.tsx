"use client";

import { useMemo } from "react";
import { annotateTraditionalChinese } from "@/lib/chinese/phonetics";
import type { PhoneticMode } from "@/types/tutor";

interface ChineseRubyTextProps {
  text: string;
  phoneticMode: PhoneticMode;
  onCharacterClick?: (char: string, index: number, fullText: string) => void;
  className?: string;
}

export function ChineseRubyText({
  text,
  phoneticMode,
  onCharacterClick,
  className = "",
}: ChineseRubyTextProps) {
  const tokens = useMemo(() => annotateTraditionalChinese(text), [text]);

  return (
    <span className={`font-tc leading-[2.15] tracking-[0.02em] ${className}`}>
      {tokens.map((token, idx) => {
        if (!token.isHanzi) {
          return (
            <span key={`${idx}-${token.char}`} className="inline">
              {token.char}
            </span>
          );
        }

        const annotation =
          phoneticMode === "pinyin"
            ? token.pinyin
            : phoneticMode === "zhuyin"
            ? token.zhuyin
            : "";

        const content =
          phoneticMode === "none" ? (
            token.char
          ) : (
            <ruby className="tc-ruby mx-[1px]">
              {token.char}
              <rt>{annotation}</rt>
            </ruby>
          );

        if (!onCharacterClick) {
          return (
            <span key={`${idx}-${token.char}`} className="inline-block">
              {content}
            </span>
          );
        }

        return (
          <button
            key={`${idx}-${token.char}`}
            type="button"
            onClick={() => onCharacterClick(token.char, idx, text)}
            title="Chạm để tra nghĩa & lưu Flashcard"
            className="inline-block rounded px-[1px] transition-colors hover:bg-[#C2412D]/12 hover:text-[#9A2E1D] focus:outline-none focus:ring-1 focus:ring-[#C2412D]/40 cursor-pointer"
          >
            {content}
          </button>
        );
      })}
    </span>
  );
}

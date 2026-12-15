"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ClipboardCheck,
  Compass,
  Languages,
  Loader2,
  MessageCircle,
  PhoneCall,
  RotateCcw,
  Settings,
  Type,
  X,
} from "lucide-react";
import { getAndroidBridge } from "@/lib/speech/web-speech";
import type { PhoneticMode } from "@/types/tutor";

export type AppNavTab = "chat" | "scenarios" | "flashcards";

interface AssistiveHomeMenuProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  activeTab: AppNavTab;
  phoneticMode: PhoneticMode;
  autoTranslate: boolean;
  dueFlashcardCount: number;
  omniConfigured: boolean;
  omniModelLabel: string;
  summarizing: boolean;
  avatarSrc?: string;
  onSelectTab: (tab: AppNavTab) => void;
  onStartVoiceCall: () => void;
  onCyclePhonetic: () => void;
  onToggleTranslate: () => void;
  onSummarize: () => void;
  onResetScenario: () => void;
  onOpenSettings: () => void;
}

const BTN_SIZE = 54;
const EDGE_MARGIN = 14;

export function AssistiveHomeMenu({
  open,
  onOpenChange,
  activeTab,
  phoneticMode,
  autoTranslate,
  dueFlashcardCount,
  omniConfigured,
  omniModelLabel,
  summarizing,
  avatarSrc = "./images/tutor-xiaomei.jpg",
  onSelectTab,
  onStartVoiceCall,
  onCyclePhonetic,
  onToggleTranslate,
  onSummarize,
  onResetScenario,
  onOpenSettings,
}: AssistiveHomeMenuProps) {
  // Position in viewport pixels (null until mounted -> anchored cleanly right-bottom above composer)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const dragStartRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const computeDefault = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setPos((prev) => {
        if (!prev) {
          return {
            x: Math.max(EDGE_MARGIN, w - BTN_SIZE - EDGE_MARGIN),
            y: Math.max(88, h - BTN_SIZE - 86),
          };
        }
        // Keep clamped cleanly on resize / keyboard open
        const clampedX =
          prev.x > w / 2
            ? Math.max(EDGE_MARGIN, w - BTN_SIZE - EDGE_MARGIN)
            : EDGE_MARGIN;
        const clampedY = Math.min(
          Math.max(76, prev.y),
          Math.max(76, h - BTN_SIZE - 76)
        );
        return { x: clampedX, y: clampedY };
      });
    };

    const timer = window.setTimeout(computeDefault, 0);
    window.addEventListener("resize", computeDefault);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", computeDefault);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pos) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) > 8) {
      drag.moved = true;
      setDragging(true);
    }

    if (drag.moved) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const nextX = Math.min(
        Math.max(8, drag.origX + dx),
        w - BTN_SIZE - 8
      );
      const nextY = Math.min(
        Math.max(64, drag.origY + dy),
        h - BTN_SIZE - 68
      );
      setPos({ x: nextX, y: nextY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    const wasDragged = drag.moved;
    dragStartRef.current = null;
    setDragging(false);

    if (wasDragged && pos) {
      // Snap neatly to left or right edge like iPhone AssistiveTouch
      const w = window.innerWidth;
      const snapRight = pos.x + BTN_SIZE / 2 >= w / 2;
      setPos({
        x: snapRight ? w - BTN_SIZE - EDGE_MARGIN : EDGE_MARGIN,
        y: pos.y,
      });
    } else {
      getAndroidBridge()?.vibrateLight();
      onOpenChange(!open);
    }
  };

  const runAndClose = (fn: () => void) => {
    getAndroidBridge()?.vibrateLight();
    onOpenChange(false);
    fn();
  };

  const runKeepOpen = (fn: () => void) => {
    getAndroidBridge()?.vibrateLight();
    fn();
  };

  const phoneticLabel =
    phoneticMode === "pinyin"
      ? "Pinyin"
      : phoneticMode === "zhuyin"
      ? "注音"
      : "Đang ẩn";

  const showAlertDot = !omniConfigured || dueFlashcardCount > 0;

  return (
    <>
      {/* Draggable iPhone AssistiveTouch-Style Floating Home Button */}
      {!open && (
        <button
          id="assistive-home-btn"
          type="button"
          aria-label="Mở Menu chính (Nút Home)"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={
            pos
              ? {
                  left: `${pos.x}px`,
                  top: `${pos.y}px`,
                  touchAction: "none",
                }
              : {
                  right: `${EDGE_MARGIN}px`,
                  bottom: "86px",
                  touchAction: "none",
                }
          }
          className={`fixed z-40 flex h-[54px] w-[54px] items-center justify-center rounded-[18px] border border-white/20 bg-[#1E1B18]/84 shadow-[0_10px_28px_rgba(30,27,24,0.34)] backdrop-blur-md cursor-pointer select-none ${
            dragging ? "scale-105 opacity-100" : "transition-all duration-200 hover:scale-105 active:scale-95"
          }`}
        >
          {/* Classic iPhone AssistiveTouch concentric rings */}
          <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#FBF8F3]/40 bg-[#FBF8F3]/14">
            <span className="h-5 w-5 rounded-full bg-[#FBF8F3]/92 shadow-[0_0_8px_rgba(255,255,255,0.45)]" />
          </span>

          {/* Subtle Status / Notification Badge */}
          {showAlertDot && (
            <span
              className={`absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-[#FBF8F3] px-1 text-[9px] font-bold text-white ${
                !omniConfigured ? "bg-[#C4842E]" : "bg-[#C2412D]"
              }`}
            >
              {!omniConfigured ? "!" : dueFlashcardCount}
            </span>
          )}
        </button>
      )}

      {/* Expanded iPhone AssistiveTouch Grid Menu Overlay */}
      {open && (
        <div
          role="dialog"
          aria-label="Menu tính năng Tiểu Mỹ"
          onClick={() => onOpenChange(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B18]/42 p-4 backdrop-blur-[3px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[344px] rounded-[28px] border border-white/15 bg-[#1E1B18]/94 p-4 text-[#FBF8F3] shadow-[0_24px_64px_rgba(0,0,0,0.42)] backdrop-blur-xl"
          >
            {/* Menu Header */}
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-white/25">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={avatarSrc}
                    alt="Tiểu Mỹ"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="font-tc-serif text-sm font-bold leading-tight text-white">
                    小美華語 · Menu chính
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#CFC4B4]">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        omniConfigured ? "bg-[#4AC09A]" : "bg-[#E2A84E]"
                      }`}
                    />
                    <span className="truncate">
                      {omniConfigured
                        ? `OmniRoute (${omniModelLabel})`
                        : "Chưa nạp API Key"}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Đóng Menu"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[#E6DDD0] hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 3x3 iPhone AssistiveTouch Control Grid */}
            <div className="mt-3.5 grid grid-cols-3 gap-2.5">
              {/* 1. Chat */}
              <button
                type="button"
                onClick={() => runAndClose(() => onSelectTab("chat"))}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center transition-all active:scale-95 cursor-pointer ${
                  activeTab === "chat"
                    ? "bg-[#C2412D] text-white shadow-sm"
                    : "bg-white/8 text-[#EFE7DB] hover:bg-white/14"
                }`}
              >
                <MessageCircle className="h-5 w-5" />
                <span className="text-[11px] font-semibold leading-tight">
                  Trò chuyện
                </span>
              </button>

              {/* 2. Continuous Voice Call */}
              <button
                id="menu-voice-call-btn"
                type="button"
                onClick={() => runAndClose(onStartVoiceCall)}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#2B6B57] px-2 py-3 text-center text-white shadow-sm transition-all hover:bg-[#337D66] active:scale-95 cursor-pointer"
              >
                <PhoneCall className="h-5 w-5" />
                <span className="text-[11px] font-semibold leading-tight">
                  Gọi liên tục
                </span>
              </button>

              {/* 3. Scenarios */}
              <button
                type="button"
                onClick={() => runAndClose(() => onSelectTab("scenarios"))}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center transition-all active:scale-95 cursor-pointer ${
                  activeTab === "scenarios"
                    ? "bg-[#C2412D] text-white shadow-sm"
                    : "bg-white/8 text-[#EFE7DB] hover:bg-white/14"
                }`}
              >
                <Compass className="h-5 w-5" />
                <span className="text-[11px] font-semibold leading-tight">
                  Kịch bản
                </span>
              </button>

              {/* 4. Flashcards SRS */}
              <button
                type="button"
                onClick={() => runAndClose(() => onSelectTab("flashcards"))}
                className={`relative flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center transition-all active:scale-95 cursor-pointer ${
                  activeTab === "flashcards"
                    ? "bg-[#C2412D] text-white shadow-sm"
                    : "bg-white/8 text-[#EFE7DB] hover:bg-white/14"
                }`}
              >
                <BookOpen className="h-5 w-5" />
                <span className="text-[11px] font-semibold leading-tight">
                  Flashcards
                </span>
                {dueFlashcardCount > 0 && (
                  <span className="absolute right-2 top-2 rounded-full bg-[#C2412D] px-1.5 text-[9px] font-bold text-white ring-1 ring-white/30">
                    {dueFlashcardCount}
                  </span>
                )}
              </button>

              {/* 5. Phonetic Mode Toggle (stays open so user sees cycle immediately) */}
              <button
                type="button"
                onClick={() => runKeepOpen(onCyclePhonetic)}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-white/8 px-2 py-3 text-center text-[#EFE7DB] transition-all hover:bg-white/14 active:scale-95 cursor-pointer"
              >
                <Type className="h-5 w-5 text-[#F5C17B]" />
                <span className="text-[11px] font-semibold leading-tight">
                  Phiên âm
                </span>
                <span className="text-[10px] font-medium text-[#F5C17B]">
                  {phoneticLabel}
                </span>
              </button>

              {/* 6. Vietnamese Translation Toggle */}
              <button
                type="button"
                onClick={() => runKeepOpen(onToggleTranslate)}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-3 text-center transition-all active:scale-95 cursor-pointer ${
                  autoTranslate
                    ? "bg-[#2B6B57]/35 text-[#BCE8D9] ring-1 ring-[#4AC09A]/35"
                    : "bg-white/8 text-[#EFE7DB] hover:bg-white/14"
                }`}
              >
                <Languages className="h-5 w-5" />
                <span className="text-[11px] font-semibold leading-tight">
                  Dịch Việt
                </span>
                <span className="text-[10px] opacity-85">
                  {autoTranslate ? "Đang bật" : "Đang tắt"}
                </span>
              </button>

              {/* 7. Session Summary */}
              <button
                type="button"
                onClick={() => runAndClose(onSummarize)}
                disabled={summarizing}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white/8 px-2 py-3 text-center text-[#EFE7DB] transition-all hover:bg-white/14 active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                {summarizing ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#F5C17B]" />
                ) : (
                  <ClipboardCheck className="h-5 w-5 text-[#E6DDD0]" />
                )}
                <span className="text-[11px] font-semibold leading-tight">
                  Tổng kết
                </span>
              </button>

              {/* 8. Reset Scenario */}
              <button
                type="button"
                onClick={() => runAndClose(onResetScenario)}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white/8 px-2 py-3 text-center text-[#EFE7DB] transition-all hover:bg-white/14 active:scale-95 cursor-pointer"
              >
                <RotateCcw className="h-5 w-5 text-[#E6DDD0]" />
                <span className="text-[11px] font-semibold leading-tight">
                  Học lại
                </span>
              </button>

              {/* 9. Settings & OmniRoute Key */}
              <button
                id="menu-settings-btn"
                type="button"
                onClick={() => runAndClose(onOpenSettings)}
                className="relative flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-white/8 px-2 py-3 text-center text-[#EFE7DB] transition-all hover:bg-white/14 active:scale-95 cursor-pointer"
              >
                <Settings className="h-5 w-5 text-[#E6DDD0]" />
                <span className="text-[11px] font-semibold leading-tight">
                  Cài đặt
                </span>
                {!omniConfigured && (
                  <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-[#E2A84E]" />
                )}
              </button>
            </div>

            <p className="mt-3 text-center text-[10px] text-[#A89C8E]">
              Kéo nút Home để di chuyển sang cạnh trái / phải màn hình
            </p>
          </div>
        </div>
      )}
    </>
  );
}

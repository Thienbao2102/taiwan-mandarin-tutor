import { pinyin } from "pinyin-pro";
import { toSimplifiedForPinyinLookup } from "@/lib/chinese/taiwan-guard";
import type { PhoneticToken } from "@/types/tutor";

const HANZI_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/;

/**
 * Taiwan Mandarin pronunciation nuances and common modal particles.
 */
const TAIWAN_PHRASE_PINYIN_OVERRIDES: Record<string, string[]> = {
  垃圾: ["lè", "sè"],
  星期: ["xīng", "qí"],
  什麼: ["shén", "me"],
  怎麼: ["zěn", "me"],
  這麼: ["zhè", "me"],
  那麼: ["nà", "me"],
  珍珠奶茶: ["zhēn", "zhū", "nǎi", "chá"],
  計程車: ["jì", "chéng", "chē"],
  捷運: ["jié", "yùn"],
  微微: ["wéi", "wéi"],
  微糖: ["wéi", "táng"],
  少冰: ["shǎo", "bīng"],
  去冰: ["qù", "bīng"],
};

const TAIWAN_CHAR_PINYIN_OVERRIDES: Record<string, { pinyin: string; tone: number }> = {
  嗎: { pinyin: "ma", tone: 0 },
  喔: { pinyin: "o", tone: 0 },
  啦: { pinyin: "la", tone: 0 },
  嘛: { pinyin: "ma", tone: 0 },
  耶: { pinyin: "ye", tone: 0 },
  呢: { pinyin: "ne", tone: 0 },
  吧: { pinyin: "ba", tone: 0 },
  呀: { pinyin: "ya", tone: 0 },
  啊: { pinyin: "a", tone: 0 },
  的: { pinyin: "de", tone: 0 },
  了: { pinyin: "le", tone: 0 },
};

const TONE_VOWEL_MAP: Record<string, [string, number]> = {
  ā: ["a", 1],
  á: ["a", 2],
  ǎ: ["a", 3],
  à: ["a", 4],
  ē: ["e", 1],
  é: ["e", 2],
  ě: ["e", 3],
  è: ["e", 4],
  ī: ["i", 1],
  í: ["i", 2],
  ǐ: ["i", 3],
  ì: ["i", 4],
  ō: ["o", 1],
  ó: ["o", 2],
  ǒ: ["o", 3],
  ò: ["o", 4],
  ū: ["u", 1],
  ú: ["u", 2],
  ǔ: ["u", 3],
  ù: ["u", 4],
  ǖ: ["ü", 1],
  ǘ: ["ü", 2],
  ǚ: ["ü", 3],
  ǜ: ["ü", 4],
  ń: ["n", 2],
  ň: ["n", 3],
  ǹ: ["n", 4],
};

const INITIAL_TO_ZHUYIN: Record<string, string> = {
  b: "ㄅ",
  p: "ㄆ",
  m: "ㄇ",
  f: "ㄈ",
  d: "ㄉ",
  t: "ㄊ",
  n: "ㄋ",
  l: "ㄌ",
  g: "ㄍ",
  k: "ㄎ",
  h: "ㄏ",
  j: "ㄐ",
  q: "ㄑ",
  x: "ㄒ",
  zh: "ㄓ",
  ch: "ㄔ",
  sh: "ㄕ",
  r: "ㄖ",
  z: "ㄗ",
  c: "ㄘ",
  s: "ㄙ",
};

const FINAL_TO_ZHUYIN: Record<string, string> = {
  a: "ㄚ",
  o: "ㄛ",
  e: "ㄜ",
  ê: "ㄝ",
  ai: "ㄞ",
  ei: "ㄟ",
  ao: "ㄠ",
  ou: "ㄡ",
  an: "ㄢ",
  en: "ㄣ",
  ang: "ㄤ",
  eng: "ㄥ",
  er: "ㄦ",
  i: "ㄧ",
  ia: "ㄧㄚ",
  io: "ㄧㄛ",
  ie: "ㄧㄝ",
  iai: "ㄧㄞ",
  iao: "ㄧㄠ",
  iu: "ㄧㄡ",
  iou: "ㄧㄡ",
  ian: "ㄧㄢ",
  in: "ㄧㄣ",
  iang: "ㄧㄤ",
  ing: "ㄧㄥ",
  u: "ㄨ",
  ua: "ㄨㄚ",
  uo: "ㄨㄛ",
  uai: "ㄨㄞ",
  ui: "ㄨㄟ",
  uei: "ㄨㄟ",
  uan: "ㄨㄢ",
  un: "ㄨㄣ",
  uen: "ㄨㄣ",
  uang: "ㄨㄤ",
  ong: "ㄨㄥ",
  ueng: "ㄨㄥ",
  ü: "ㄩ",
  v: "ㄩ",
  üe: "ㄩㄝ",
  ve: "ㄩㄝ",
  üan: "ㄩㄢ",
  van: "ㄩㄢ",
  ün: "ㄩㄣ",
  vn: "ㄩㄣ",
  iong: "ㄩㄥ",
};

const STANDALONE_SYLLABLES: Record<string, string> = {
  zhi: "ㄓ",
  chi: "ㄔ",
  shi: "ㄕ",
  ri: "ㄖ",
  zi: "ㄗ",
  ci: "ㄘ",
  si: "ㄙ",
  yi: "ㄧ",
  ya: "ㄧㄚ",
  yo: "ㄧㄛ",
  ye: "ㄧㄝ",
  yao: "ㄧㄠ",
  you: "ㄧㄡ",
  yan: "ㄧㄢ",
  yin: "ㄧㄣ",
  yang: "ㄧㄤ",
  ying: "ㄧㄥ",
  yong: "ㄩㄥ",
  wu: "ㄨ",
  wa: "ㄨㄚ",
  wo: "ㄨㄛ",
  wai: "ㄨㄞ",
  wei: "ㄨㄟ",
  wan: "ㄨㄢ",
  wen: "ㄨㄣ",
  wang: "ㄨㄤ",
  weng: "ㄨㄥ",
  yu: "ㄩ",
  yue: "ㄩㄝ",
  yuan: "ㄩㄢ",
  yun: "ㄩㄣ",
  er: "ㄦ",
};

function stripToneAndExtract(syllable: string): { base: string; tone: number } {
  let tone = 0;
  let base = "";
  for (const ch of syllable.toLowerCase()) {
    if (TONE_VOWEL_MAP[ch]) {
      const [plain, detectedTone] = TONE_VOWEL_MAP[ch];
      base += plain;
      tone = detectedTone;
    } else {
      base += ch;
    }
  }
  return { base, tone };
}

/**
 * Deterministically converts a tone-marked Pinyin syllable into Taiwan Zhuyin (注音符號).
 */
export function pinyinSyllableToZhuyin(syllable: string, explicitTone?: number): string {
  if (!syllable) return "";
  const { base, tone: extractedTone } = stripToneAndExtract(syllable.trim());
  const tone = explicitTone ?? extractedTone;

  let body = "";

  if (STANDALONE_SYLLABLES[base]) {
    body = STANDALONE_SYLLABLES[base];
  } else {
    let initial = "";
    let finalPart = base;

    for (const twoChar of ["zh", "ch", "sh"]) {
      if (base.startsWith(twoChar)) {
        initial = twoChar;
        finalPart = base.slice(2);
        break;
      }
    }

    if (!initial && base.length > 0 && INITIAL_TO_ZHUYIN[base[0]]) {
      initial = base[0];
      finalPart = base.slice(1);
    }

    // j, q, x followed by u actually represent ü
    if ((initial === "j" || initial === "q" || initial === "x") && finalPart.startsWith("u")) {
      finalPart = "ü" + finalPart.slice(1);
    }

    // bo, po, mo, fo use ㄛ; others with uo use ㄨㄛ
    const zhInitial = initial ? INITIAL_TO_ZHUYIN[initial] ?? "" : "";
    const zhFinal = FINAL_TO_ZHUYIN[finalPart] ?? "";

    if (zhInitial || zhFinal) {
      body = zhInitial + zhFinal;
    } else {
      return syllable;
    }
  }

  if (tone === 2) return `${body}ˊ`;
  if (tone === 3) return `${body}ˇ`;
  if (tone === 4) return `${body}ˋ`;
  if (tone === 0 || tone === 5) return `˙${body}`;
  return body;
}

/**
 * Tokenizes Traditional Chinese text into per-character Pinyin & Zhuyin tokens
 * using Simplified context mapping for accurate polyphonic disambiguation
 * plus Taiwan pronunciation overrides.
 */
export function annotateTraditionalChinese(text: string): PhoneticToken[] {
  if (!text) return [];

  const chars = Array.from(text);
  const simplifiedTwin = toSimplifiedForPinyinLookup(text);
  const simplifiedChars = Array.from(simplifiedTwin);

  const lookupSource =
    simplifiedChars.length === chars.length ? simplifiedTwin : text;

  const rawItems = pinyin(lookupSource, { type: "all" });

  const tokens: PhoneticToken[] = chars.map((char, idx) => {
    const isHanzi = HANZI_REGEX.test(char);
    if (!isHanzi) {
      return {
        char,
        pinyin: "",
        zhuyin: "",
        tone: 0,
        isHanzi: false,
      };
    }

    const overrideChar = TAIWAN_CHAR_PINYIN_OVERRIDES[char];
    if (overrideChar) {
      return {
        char,
        pinyin: overrideChar.pinyin,
        zhuyin: pinyinSyllableToZhuyin(overrideChar.pinyin, overrideChar.tone),
        tone: overrideChar.tone,
        isHanzi: true,
      };
    }

    const item = rawItems[idx];
    const py = item?.pinyin || pinyin(char);
    const toneNum = typeof item?.num === "number" ? item.num : stripToneAndExtract(py).tone;

    return {
      char,
      pinyin: py,
      zhuyin: pinyinSyllableToZhuyin(py, toneNum),
      tone: toneNum,
      isHanzi: true,
    };
  });

  // Apply multi-character Taiwan Mandarin phrase pronunciation overrides
  for (const [phrase, readings] of Object.entries(TAIWAN_PHRASE_PINYIN_OVERRIDES)) {
    let searchFrom = 0;
    while (true) {
      const idx = text.indexOf(phrase, searchFrom);
      if (idx === -1) break;
      const charIndex = Array.from(text.slice(0, idx)).length;
      readings.forEach((reading, offset) => {
        const target = tokens[charIndex + offset];
        if (target && target.isHanzi) {
          const { tone } = stripToneAndExtract(reading);
          target.pinyin = reading;
          target.tone = tone;
          target.zhuyin = pinyinSyllableToZhuyin(reading, tone);
        }
      });
      searchFrom = idx + phrase.length;
    }
  }

  return tokens;
}

export function getPinyinAndZhuyin(text: string): { pinyin: string; zhuyin: string } {
  const tokens = annotateTraditionalChinese(text);
  const hanziTokens = tokens.filter((t) => t.isHanzi);
  return {
    pinyin: hanziTokens.map((t) => t.pinyin).join(" "),
    zhuyin: hanziTokens.map((t) => t.zhuyin).join(" "),
  };
}

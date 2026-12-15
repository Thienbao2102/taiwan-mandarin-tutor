import * as OpenCC from "opencc-js";

const cnToTwp = OpenCC.Converter({ from: "cn", to: "twp" });
const twToCn = OpenCC.Converter({ from: "tw", to: "cn" });

/**
 * Curated Mainland -> Taiwan everyday vocabulary safeguards.
 * Ensures authentic Taiwanese Mandarin phrasing even if OmniRoute falls back
 * across different upstream providers.
 */
const TAIWAN_LEXICON_OVERRIDES: Array<[RegExp, string]> = [
  [/出租車/g, "計程車"],
  [/公交車/g, "公車"],
  [/地鐵/g, "捷運"],
  [/服務員/g, "店員"],
  [/早上好/g, "早安"],
  [/晚上好/g, "晚安"],
  [/土豆/g, "馬鈴薯"],
  [/西紅柿/g, "番茄"],
  [/酸奶/g, "優格"],
  [/冰淇淋/g, "冰淇淋"],
  [/視頻/g, "影片"],
  [/打印/g, "列印"],
  [/軟件/g, "軟體"],
  [/硬件/g, "硬體"],
  [/網絡/g, "網路"],
  [/信息/g, "訊息"],
  [/手機號/g, "手機號碼"],
  [/買單/g, "結帳"],
  [/衛生間/g, "洗手間"],
  [/充電寶/g, "行動電源"],
  [/快遞/g, "宅配"],
  [/外賣/g, "外送"],
  [/優盤/g, "隨身碟"],
  [/掃碼/g, "掃描 QR Code"],
];

/**
 * Converts any Chinese text into Taiwan Traditional Chinese (繁體中文 · 台灣用語).
 */
export function enforceTaiwanTraditional(text: string): string {
  if (!text) return text;
  let result = cnToTwp(text);
  for (const [pattern, replacement] of TAIWAN_LEXICON_OVERRIDES) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

/**
 * Helper used internally to map Traditional Chinese to Simplified purely for
 * phrase-aware pinyin lookup (never displayed to the learner).
 */
export function toSimplifiedForPinyinLookup(text: string): string {
  if (!text) return text;
  return twToCn(text);
}

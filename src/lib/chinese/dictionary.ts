export interface PocketDictEntry {
  hanzi: string;
  meaningVi: string;
  partOfSpeech: string;
  taiwanNote?: string;
  example?: string;
}

/**
 * Fast local Taiwan Traditional Chinese -> Vietnamese pocket dictionary
 * for instant zero-latency tap-to-lookup on common everyday words.
 */
export const POCKET_TAIWAN_DICTIONARY: Record<string, PocketDictEntry> = {
  你好: {
    hanzi: "你好",
    meaningVi: "Xin chào",
    partOfSpeech: "Lời chào",
    example: "你好！很高興認識你。",
  },
  早安: {
    hanzi: "早安",
    meaningVi: "Chào buổi sáng",
    partOfSpeech: "Lời chào",
    taiwanNote: "Người Đài Loan dùng 早安 thay cho 早上好.",
  },
  謝謝: {
    hanzi: "謝謝",
    meaningVi: "Cảm ơn",
    partOfSpeech: "Động từ",
    example: "謝謝你喔！",
  },
  不好意思: {
    hanzi: "不好意思",
    meaningVi: "Xin lỗi / Làm phiền một chút / Ngại quá",
    partOfSpeech: "Cụm lịch sự",
    taiwanNote: "Cụm từ cửa miệng siêu phổ biến tại Đài Loan khi muốn gọi nhân viên hoặc hỏi đường.",
    example: "不好意思，請問捷運站怎麼走？",
  },
  請問: {
    hanzi: "請問",
    meaningVi: "Xin hỏi",
    partOfSpeech: "Động từ",
    example: "請問這碗牛肉麵多少錢？",
  },
  珍珠奶茶: {
    hanzi: "珍珠奶茶",
    meaningVi: "Trà sữa trân châu",
    partOfSpeech: "Danh từ",
    taiwanNote: "Thường gọi tắt là 珍奶 (zhēn nǎi).",
    example: "我要一杯珍珠奶茶，微糖少冰。",
  },
  微糖: {
    hanzi: "微糖",
    meaningVi: "Ít đường (khoảng 30% đường)",
    partOfSpeech: "Thuật ngữ gọi đồ uống",
    taiwanNote: "Mức đường chuẩn ở quán trà sữa Đài Loan: 全糖 / 少糖 / 半糖 / 微糖 / 無糖.",
  },
  無糖: {
    hanzi: "無糖",
    meaningVi: "Không đường (0%)",
    partOfSpeech: "Thuật ngữ gọi đồ uống",
  },
  半糖: {
    hanzi: "半糖",
    meaningVi: "Nửa đường (50%)",
    partOfSpeech: "Thuật ngữ gọi đồ uống",
  },
  少冰: {
    hanzi: "少冰",
    meaningVi: "Ít đá",
    partOfSpeech: "Thuật ngữ gọi đồ uống",
  },
  去冰: {
    hanzi: "去冰",
    meaningVi: "Không đá (bỏ đá)",
    partOfSpeech: "Thuật ngữ gọi đồ uống",
  },
  內用: {
    hanzi: "內用",
    meaningVi: "Ăn / uống tại chỗ",
    partOfSpeech: "Động từ",
    taiwanNote: "Nhân viên quán Đài Loan luôn hỏi: 「內用還是外帶？」",
  },
  外帶: {
    hanzi: "外帶",
    meaningVi: "Mang đi (take away)",
    partOfSpeech: "Động từ",
  },
  牛肉麵: {
    hanzi: "牛肉麵",
    meaningVi: "Mì bò Đài Loan",
    partOfSpeech: "Danh từ",
  },
  夜市: {
    hanzi: "夜市",
    meaningVi: "Chợ đêm",
    partOfSpeech: "Danh từ",
    example: "晚上我們去饒河夜市吃小吃吧！",
  },
  小吃: {
    hanzi: "小吃",
    meaningVi: "Đồ ăn vặt / món ăn đường phố",
    partOfSpeech: "Danh từ",
  },
  老闆: {
    hanzi: "老闆",
    meaningVi: "Ông chủ / Cô chủ (cách gọi chủ quán thân mật)",
    partOfSpeech: "Danh từ",
  },
  不要蔥: {
    hanzi: "不要蔥",
    meaningVi: "Không hành lá",
    partOfSpeech: "Cụm động từ",
  },
  小辣: {
    hanzi: "小辣",
    meaningVi: "Ít cay (cay nhẹ)",
    partOfSpeech: "Tính từ",
  },
  結帳: {
    hanzi: "結帳",
    meaningVi: "Thanh toán / tính tiền",
    partOfSpeech: "Động từ",
    taiwanNote: "Đài Loan thường dùng 結帳 thay cho 買單.",
  },
  多少錢: {
    hanzi: "多少錢",
    meaningVi: "Bao nhiêu tiền?",
    partOfSpeech: "Cụm nghi vấn",
  },
  捷運: {
    hanzi: "捷運",
    meaningVi: "Tàu điện ngầm (MRT)",
    partOfSpeech: "Danh từ",
    taiwanNote: "Từ chuẩn của Đài Loan (Đại lục dùng 地鐵).",
  },
  悠遊卡: {
    hanzi: "悠遊卡",
    meaningVi: "Thẻ EasyCard (thẻ giao thông & thanh toán ở Đài Loan)",
    partOfSpeech: "Danh từ",
  },
  計程車: {
    hanzi: "計程車",
    meaningVi: "Xe taxi",
    partOfSpeech: "Danh từ",
    taiwanNote: "Đài Loan còn gọi thân mật là 小黃 (xe màu vàng).",
  },
  公車: {
    hanzi: "公車",
    meaningVi: "Xe buýt",
    partOfSpeech: "Danh từ",
  },
  方便: {
    hanzi: "方便",
    meaningVi: "Tiện lợi / có tiện không",
    partOfSpeech: "Tính từ",
  },
  還好: {
    hanzi: "還好",
    meaningVi: "Cũng tạm / không sao đâu (đôi khi là cách nói giảm của 'không thích lắm')",
    partOfSpeech: "Cụm biểu đạt",
    taiwanNote: "Ẩn ý (委婉語) rất hay gặp trong giao tiếp người Đài Loan.",
  },
  考慮看看: {
    hanzi: "考慮看看",
    meaningVi: "Để tôi suy nghĩ thêm xem sao (thường là cách từ chối khéo)",
    partOfSpeech: "Cụm biểu đạt",
    taiwanNote: "Cách nói uyển chuyển đặc trưng (委婉語) để giữ thể diện cho đối phương.",
  },
  加油: {
    hanzi: "加油",
    meaningVi: "Cố lên!",
    partOfSpeech: "Cảm thán",
  },
  不錯: {
    hanzi: "不錯",
    meaningVi: "Khá tốt / không tệ đâu",
    partOfSpeech: "Tính từ",
  },
  好吃: {
    hanzi: "好吃",
    meaningVi: "Ngon",
    partOfSpeech: "Tính từ",
  },
  好喝: {
    hanzi: "好喝",
    meaningVi: "Uống ngon",
    partOfSpeech: "Tính từ",
  },
  台灣: {
    hanzi: "台灣",
    meaningVi: "Đài Loan",
    partOfSpeech: "Địa danh",
  },
  台北: {
    hanzi: "台北",
    meaningVi: "Đài Bắc",
    partOfSpeech: "Địa danh",
  },
  遠距工作: {
    hanzi: "遠距工作",
    meaningVi: "Làm việc từ xa (remote work)",
    partOfSpeech: "Danh từ",
  },
  效率: {
    hanzi: "效率",
    meaningVi: "Hiệu suất / hiệu quả công việc",
    partOfSpeech: "Danh từ",
  },
  喔: {
    hanzi: "喔",
    meaningVi: "Nhé / nha / đấy (tiểu từ ngữ khí mềm mại kiểu Đài Loan)",
    partOfSpeech: "Tiểu từ ngữ khí",
    taiwanNote: "Làm câu nói thân thiện, dịu dàng hơn rất nhiều.",
  },
  啦: {
    hanzi: "啦",
    meaningVi: "Thôi mà / nha / đó (tiểu từ ngữ khí thân mật)",
    partOfSpeech: "Tiểu từ ngữ khí",
  },
  嘛: {
    hanzi: "嘛",
    meaningVi: "Mà / đấy chứ (thể hiện sự hiển nhiên hoặc nũng nịu nhẹ)",
    partOfSpeech: "Tiểu từ ngữ khí",
  },
  耶: {
    hanzi: "耶",
    meaningVi: "Ấy / kìa / ghê (bày tỏ ngạc nhiên nhẹ hoặc hào hứng)",
    partOfSpeech: "Tiểu từ ngữ khí",
  },
};

/**
 * Finds the best matching word from the pocket dictionary around a clicked character index.
 */
export function lookupLocalTaiwanWord(
  fullText: string,
  clickedIndex: number
): PocketDictEntry | null {
  const chars = Array.from(fullText);
  // Try longest match (4 -> 1 chars) overlapping clickedIndex
  for (let len = 4; len >= 1; len--) {
    const startMin = Math.max(0, clickedIndex - len + 1);
    const startMax = Math.min(clickedIndex, chars.length - len);
    for (let start = startMin; start <= startMax; start++) {
      const candidate = chars.slice(start, start + len).join("");
      if (POCKET_TAIWAN_DICTIONARY[candidate]) {
        return POCKET_TAIWAN_DICTIONARY[candidate];
      }
    }
  }
  return null;
}

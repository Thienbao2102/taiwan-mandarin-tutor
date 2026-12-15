import type { Scenario } from "@/types/tutor";

export const SCENARIOS: Scenario[] = [
  {
    id: "free-talk-taipei",
    titleVi: "Trò chuyện tự do cùng Tiểu Mỹ",
    titleTraditional: "台北咖啡廳自由聊",
    subtitleVi:
      "Tán gẫu đời thường như bạn thân ở Đài Bắc. Tiểu Mỹ nhớ câu chuyện các buổi trước và khéo léo chỉnh câu cho bạn.",
    locationTraditional: "台北大安區咖啡廳",
    tocflLevel: "beginner",
    mode: "free_talk",
    tutorRoleTraditional: "住在台北的語言交換好友「小美」",
    tutorRoleVi: "Bạn trao đổi ngôn ngữ sống tại Đài Bắc",
    openingTraditional:
      "哈囉！好久不見耶，今天過得還好嗎？我剛剛在台北買了一杯微糖少冰的珍珠奶茶，你今天想聊什麼呢？",
    openingVi:
      "Chào bạn! Lâu rồi không gặp nha, hôm nay của bạn ổn chứ? Mình vừa mua một ly trà sữa trân châu ít đường ít đá ở Đài Bắc, hôm nay bạn muốn tán gẫu chuyện gì nào?",
    missions: [
      {
        id: "ft-1",
        labelVi: "Chào hỏi và kể 1 việc bạn đã làm hôm nay",
        hintTraditional: "我今天上班／上課很忙，但是還不錯！",
      },
      {
        id: "ft-2",
        labelVi: "Đặt ngược lại 1 câu hỏi cho Tiểu Mỹ",
        hintTraditional: "你今天有什麼計畫嗎？",
      },
      {
        id: "ft-3",
        labelVi: "Dùng ít nhất 1 tiểu từ ngữ khí Đài Loan (喔 / 啦 / 吧 / 耶)",
        hintTraditional: "聽起來很棒耶！",
      },
    ],
    starterVocab: [
      { hanzi: "珍珠奶茶", meaningVi: "Trà sữa trân châu" },
      { hanzi: "微糖", meaningVi: "Ít đường (30%)" },
      { hanzi: "還好", meaningVi: "Cũng tạm / ổn" },
    ],
  },
  {
    id: "boba-shop-taipei",
    titleVi: "Gọi trà sữa chuẩn vị Đài Bắc",
    titleTraditional: "手搖飲料店點餐",
    subtitleVi:
      "Luyện cách chọn loại trà, mức đường/đá (微糖少冰), chọn mang đi hay uống tại chỗ và hỏi giá.",
    locationTraditional: "台北西門町手搖飲料店",
    tocflLevel: "beginner",
    mode: "roleplay",
    tutorRoleTraditional: "親切的手搖飲料店店員「小美」",
    tutorRoleVi: "Nhân viên tiệm trà sữa thân thiện ở Tây Môn Đình",
    openingTraditional:
      "歡迎光臨！請問今天想喝點什麼呢？我們招牌的珍珠奶茶跟四季春茶都很受歡迎喔！",
    openingVi:
      "Hoan nghênh quý khách! Cho hỏi hôm nay bạn muốn uống gì ạ? Trà sữa trân châu đặc trưng và trà Tứ Quý Xuân của quán đều rất được ưa chuộng đó!",
    missions: [
      {
        id: "boba-1",
        labelVi: "Gọi đồ uống và chọn kích cỡ (大杯 / 中杯)",
        hintTraditional: "不好意思，我要一杯大杯的珍珠奶茶。",
      },
      {
        id: "boba-2",
        labelVi: "Chọn mức đường và mức đá chuẩn Đài Loan",
        hintTraditional: "幫我做微糖少冰，謝謝！",
      },
      {
        id: "boba-3",
        labelVi: "Hỏi tổng số tiền và nói cách thanh toán (悠遊卡 / 現金)",
        hintTraditional: "請問這樣多少錢？可以用悠遊卡結帳嗎？",
      },
    ],
    starterVocab: [
      { hanzi: "珍珠奶茶", meaningVi: "Trà sữa trân châu" },
      { hanzi: "微糖", meaningVi: "Ít đường" },
      { hanzi: "少冰", meaningVi: "Ít đá" },
      { hanzi: "結帳", meaningVi: "Thanh toán" },
    ],
  },
  {
    id: "raohe-night-market",
    titleVi: "Ăn mì bò tại chợ đêm Raohe",
    titleTraditional: "饒河夜市吃牛肉麵",
    subtitleVi:
      "Thực hành gọi món, dặn không hành / ít cay, chọn ăn tại chỗ (內用) và khen món ăn như người bản xứ.",
    locationTraditional: "台北饒河街觀光夜市",
    tocflLevel: "beginner",
    mode: "roleplay",
    tutorRoleTraditional: "熱情健談的夜市牛肉麵攤老闆娘「小美」",
    tutorRoleVi: "Cô chủ quán mì bò nhiệt tình ở chợ đêm Raohe",
    openingTraditional:
      "來喔來喔！坐這邊！請問是一位嗎？內用還是外帶？今天我們的紅燒牛肉麵剛煮好，超香的喔！",
    openingVi:
      "Vào đây vào đây! Ngồi bên này nhé! Đi một mình à? Ăn tại chỗ hay mang đi? Hôm nay mì bò kho tàu vừa nấu xong, siêu thơm luôn đó!",
    missions: [
      {
        id: "nm-1",
        labelVi: "Chọn ăn tại chỗ (內用) và gọi 1 bát mì bò",
        hintTraditional: "老闆，我要內用，來一碗紅燒牛肉麵。",
      },
      {
        id: "nm-2",
        labelVi: "Dặn khẩu vị riêng (ít cay / không hành)",
        hintTraditional: "請問可以做小辣、不要蔥嗎？",
      },
      {
        id: "nm-3",
        labelVi: "Khen món ăn ngon và tính tiền",
        hintTraditional: "這碗牛肉麵真的好好吃喔！老闆，結帳謝謝。",
      },
    ],
    starterVocab: [
      { hanzi: "牛肉麵", meaningVi: "Mì bò" },
      { hanzi: "內用", meaningVi: "Ăn tại chỗ" },
      { hanzi: "小辣", meaningVi: "Ít cay" },
      { hanzi: "不要蔥", meaningVi: "Không hành" },
    ],
  },
  {
    id: "taipei-mrt-easycard",
    titleVi: "Hỏi đường & nạp thẻ EasyCard ở ga MRT",
    titleTraditional: "台北捷運站問路與加值",
    subtitleVi:
      "Tình huống trung cấp: hỏi cách đổi tuyến MRT đi Đài Bắc 101, nạp tiền thẻ EasyCard và hỏi thời gian di chuyển.",
    locationTraditional: "台北車站捷運大廳",
    tocflLevel: "intermediate",
    mode: "roleplay",
    tutorRoleTraditional: "熱心的台北捷運站務員「小美」",
    tutorRoleVi: "Nhân viên ga MRT Đài Bắc nhiệt tình",
    openingTraditional:
      "你好！我看你在看路線圖，需要幫忙嗎？請問你要去哪一站呢？",
    openingVi:
      "Xin chào! Mình thấy bạn đang xem bản đồ tuyến, có cần giúp gì không? Bạn định đi đến ga nào thế?",
    missions: [
      {
        id: "mrt-1",
        labelVi: "Hỏi đường đi đến Đài Bắc 101 hoặc chợ đêm Sĩ Lâm",
        hintTraditional: "不好意思，請問從這裡搭捷運去台北101要怎麼轉車？",
      },
      {
        id: "mrt-2",
        labelVi: "Hỏi chỗ mua hoặc nạp tiền thẻ 悠遊卡 (EasyCard)",
        hintTraditional: "順便請問一下，悠遊卡要在哪裡加值呢？",
      },
      {
        id: "mrt-3",
        labelVi: "Hỏi mất khoảng bao lâu và cảm ơn lịch sự",
        hintTraditional: "大概需要搭幾分鐘？太感謝你了！",
      },
    ],
    starterVocab: [
      { hanzi: "捷運", meaningVi: "Tàu điện ngầm (MRT)" },
      { hanzi: "悠遊卡", meaningVi: "Thẻ EasyCard" },
      { hanzi: "不好意思", meaningVi: "Xin lỗi / Làm phiền" },
    ],
  },
  {
    id: "taiwan-office-lunch",
    titleVi: "Giao tiếp ý ngầm với đồng nghiệp Đài Loan",
    titleTraditional: "台灣辦公室午休聊天（委婉語練習）",
    subtitleVi:
      "Học cách nhận biết ẩn ý lịch sự (委婉語 như 還好, 考慮看看) khi rủ đồng nghiệp đi ăn trưa và từ chối khéo.",
    locationTraditional: "台北信義區辦公室茶水間",
    tocflLevel: "intermediate",
    mode: "roleplay",
    tutorRoleTraditional: "客氣又友善的台灣同事「小美」",
    tutorRoleVi: "Đồng nghiệp người Đài Loan lịch sự và thân thiện",
    openingTraditional:
      "欸，快中午了耶！你今天有帶便當嗎？還是等一下要不要一起去樓下吃新開的那家拉麵店？不過聽說最近排隊蠻久的...",
    openingVi:
      "Này, sắp trưa rồi đó! Hôm nay bạn có mang cơm hộp không? Hay lát nữa cùng xuống lầu ăn quán ramen mới mở nhé? Cơ mà nghe nói dạo này xếp hàng hơi lâu...",
    missions: [
      {
        id: "off-1",
        labelVi: "Phản hồi lời mời đi ăn trưa một cách tự nhiên",
        hintTraditional: "我今天沒帶便當，一起去吃飯很不錯啊！",
      },
      {
        id: "off-2",
        labelVi: "Đề xuất phương án thay thế một cách khéo léo (委婉)",
        hintTraditional: "如果拉麵店要排很久，我們要不要改吃附近的自助餐？",
      },
      {
        id: "off-3",
        labelVi: "Hỏi ý kiến đồng nghiệp và chốt giờ đi",
        hintTraditional: "你覺得這樣方便嗎？那我們十二點在電梯口見喔！",
      },
    ],
    starterVocab: [
      { hanzi: "還好", meaningVi: "Cũng tạm / không sao" },
      { hanzi: "方便", meaningVi: "Tiện lợi" },
      { hanzi: "考慮看看", meaningVi: "Để suy nghĩ xem sao (từ chối khéo)" },
    ],
  },
  {
    id: "remote-work-debate",
    titleVi: "Tranh luận: Làm việc từ xa vs. Lên văn phòng",
    titleTraditional: "深度討論：遠距工作與職場文化",
    subtitleVi:
      "Cấp độ Nâng cao (TOCFL C): Tiểu Mỹ hóa thân đồng nghiệp phản biện, rèn lập luận sắc sảo và dùng thành ngữ.",
    locationTraditional: "台北線上讀書會討論室",
    tocflLevel: "advanced",
    mode: "debate",
    tutorRoleTraditional: "思維敏銳的台灣產品經理「小美」",
    tutorRoleVi: "Product Manager người Đài Loan sắc sảo, thích phản biện",
    openingTraditional:
      "老實說，我覺得完全遠距工作雖然省了通勤時間，但長期下來團隊的默契跟溝通效率其實會大打折扣。你自己是比較支持混合辦公，還是完全遠距呢？",
    openingVi:
      "Nói thật nhé, mình thấy làm việc từ xa hoàn toàn tuy tiết kiệm thời gian đi lại, nhưng về lâu dài sự ăn ý và hiệu suất giao tiếp của nhóm thực ra giảm sút đáng kể. Bản thân bạn ủng hộ mô hình hybrid hay remote hoàn toàn hơn?",
    missions: [
      {
        id: "deb-1",
        labelVi: "Nêu rõ lập trường cá nhân kèm ít nhất 2 luận điểm",
        hintTraditional: "我認為混合辦公最能兼顧專注度與團隊合作。",
      },
      {
        id: "deb-2",
        labelVi: "Phản biện lại một quan điểm của Tiểu Mỹ một cách lịch sự",
        hintTraditional: "你說的有道理，不過從另一個角度來看...",
      },
      {
        id: "deb-3",
        labelVi: "Dùng ít nhất 1 thành ngữ hoặc cụm cao cấp (如：利大於弊 / 因地制宜)",
        hintTraditional: "整體而言，我還是覺得遠距工作利大於弊。",
      },
    ],
    starterVocab: [
      { hanzi: "遠距工作", meaningVi: "Làm việc từ xa" },
      { hanzi: "效率", meaningVi: "Hiệu suất" },
      { hanzi: "不錯", meaningVi: "Khá tốt" },
    ],
  },
];

export function getScenarioById(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
}

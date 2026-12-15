# 小美華語 (Xiǎoměi AI) — Ứng dụng Học Trò chuyện 1-vs-1 Tiếng Trung Phồn thể

Ứng dụng web học hội thoại **Tiếng Trung Phồn thể chuẩn Đài Loan (繁體中文 / 台灣華語)** giống con người theo phong cách **Air Learn & Pingo**, kết nối **OmniRoute AI Gateway (`model: auto`)** và **Supabase (Auth + PostgreSQL + pgvector)**.

## Tính năng đã có ở MVP (V1)
- **Hội thoại 1-vs-1 Streaming qua OmniRoute:** Hỗ trợ 6 kịch bản thực tế tại Đài Loan theo 3 cấp độ TOCFL (A / B / C), kèm Mission Checklist tự động tích hoàn thành.
- **Lớp bảo vệ Tiếng Trung Phồn thể Đài Loan (`opencc-js` `s2twp` + từ điển Đài Loan):** Chống lệch chữ Giản thể / từ vựng Đại lục ngay cả khi OmniRoute tự động fallback qua nhiều model.
- **Phiên âm linh hoạt:** Chuyển đổi tức thì giữa **Pinyin**, **Zhuyin (注音符號)** chuẩn Đài Loan và chế độ ẩn phiên âm.
- **Chạm để tra từ (Tap-to-Lookup):** Chạm vào bất kỳ chữ Hán nào trong lời Tiểu Mỹ để tra nghĩa tiếng Việt, ghi chú cách dùng Đài Loan, nghe giọng mẫu và lưu ngay vào Flashcard SRS.
- **Thẻ Sửa lỗi & Sắc thái Đài Loan (Inline Feedback):** Chạy song song sau mỗi câu học viên gửi — chấm điểm tự nhiên, gợi ý **cách người Đài hay nói (`地道說法`)**, nhận diện ý ngầm (`委婉語`), và hỗ trợ chêm tiếng Việt khi bí từ.
- **Trí nhớ theo phiên & Dài hạn (Session Memory + Error Bank):** Tự động tóm tắt phiên học, tạo câu mở lời cho buổi sau, trích xuất Flashcard SM-2 SRS và đồng bộ qua Supabase RLS.
- **Chế độ Đối thoại Giọng nói Liên tục (Hands-Free Voice Call — v1.1.0):** Tự động nghe (`SpeechRecognizer` ngầm không popup trên Android / Web Speech trên trình duyệt) → gửi AI → tự động phát âm tiếng Trung Đài Loan (`TextToSpeech` `zh-TW`) → tự động mở lại micro cho lượt nói tiếp theo, hỗ trợ **Ngắt lời (Barge-in)**, **Ẩn phụ đề luyện nghe**, và **Nghe chậm 0.72x**.
- **Ứng dụng Android APK độc lập (`android/build-apk.sh`):** Biên dịch ra file `XiaoMei-AI-v1.1.0.apk` chạy trực tiếp trên Android 8.0+ không cần server trung gian.

## Cấu hình & Chạy ứng dụng

### 1. Biến môi trường (`.env.local`)
Sao chép `.env.example` thành `.env.local` và điền `OMNIROUTE_API_KEY` (tạo trong **API Manager** trên trang Dashboard OmniRoute Railway của bạn):

```bash
OMNIROUTE_BASE_URL=https://omniroute-production-840d4e3e.up.railway.app/v1
OMNIROUTE_API_KEY=<key_tu_omniroute_dashboard>
OMNIROUTE_MODEL=auto

NEXT_PUBLIC_SUPABASE_URL=https://keixexwjlcvkchqxugqf.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase_publishable_key>
```

> **Bảo mật:** `OMNIROUTE_API_KEY` chỉ được dùng ở các Route Handlers phía server (`/api/*`), tuyệt đối không gửi xuống trình duyệt.

### 2. Áp dụng Migration Database trên Supabase
Chạy tệp SQL trong `supabase/migrations/20261215000001_initial_schema.sql` trên Supabase SQL Editor (hoặc qua `supabase db push`) để tạo các bảng:
- `learner_profiles`
- `chat_sessions`
- `chat_messages`
- `learner_memories` (có `pgvector` HNSW index & RPC `match_learner_memories`)
- `flashcards` (kèm SM-2 SRS)

Tất cả bảng đều bật **Row Level Security (RLS)** theo `auth.uid()`.

### 3. Khởi chạy
```bash
npm install
npm run dev
```
Mở `http://localhost:3000`.

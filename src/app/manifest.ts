import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "小美華語 · AI Trò chuyện Tiếng Trung Phồn thể",
    short_name: "小美華語",
    description:
      "Ứng dụng học hội thoại 1-vs-1 Tiếng Trung Phồn thể chuẩn Đài Loan kết nối OmniRoute & Supabase.",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF8F3",
    theme_color: "#C2412D",
    orientation: "portrait",
    icons: [
      {
        src: "/images/tutor-xiaomei.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "any",
      },
    ],
  };
}

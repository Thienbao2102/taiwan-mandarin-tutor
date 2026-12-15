import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_TC, Noto_Serif_TC } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-ui-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

const notoSansTC = Noto_Sans_TC({
  variable: "--font-tc-sans",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const notoSerifTC = Noto_Serif_TC({
  variable: "--font-tc-serif",
  subsets: ["latin"],
  weight: ["500", "700"],
});

export const viewport: Viewport = {
  themeColor: "#C2412D",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "小美華語 · AI Trò chuyện 1-vs-1 Tiếng Trung Phồn thể",
  description:
    "Ứng dụng luyện hội thoại Tiếng Trung Phồn thể chuẩn Đài Loan (台灣華語) giống con người, kết nối OmniRoute AI Gateway & Supabase Memory.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "小美華語",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${plusJakarta.variable} ${notoSansTC.variable} ${notoSerifTC.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#FBF8F3] text-[#1E1B18] selection:bg-[#C2412D]/15 selection:text-[#1E1B18]">
        {children}
      </body>
    </html>
  );
}

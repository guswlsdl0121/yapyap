import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "산타크로스 | 크리스마스 선물 교환",
  description: "취향에 맞는 선물을 찾고 서로의 산타가 되어 보세요.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}

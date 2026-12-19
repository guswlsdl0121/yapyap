import type { Metadata, Viewport } from "next";
import "./landing.css";

export const metadata: Metadata = {
  title: "SantaSwap | 혼자라서, 트리 앞에 갈 이유가 생겼어요",
  description: "크리스마스를 혼자 보내는 솔로가 트리 명소에서 만나 선물을 맞바꾸는 서비스, SantaSwap 소개",
  icons: { icon: "/assets/hat.svg" },
};
export const viewport: Viewport = { themeColor: "#dff0ff" };

// 데모(/)는 정적 HTML이라 레이아웃이 없다. 소개 페이지만 쓰는 루트 레이아웃이다
export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}

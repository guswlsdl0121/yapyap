import type { Metadata, Viewport } from "next";
import "./landing.css";

export const metadata: Metadata = {
  title: "산타크로스(SantaCross) | 크리스마스에 서로의 산타가 돼요",
  description: "크리스마스를 혼자 보내는 솔로끼리 취향이 통하는 산타를 찾아 트리 앞에서 또는 비대면으로 비밀 선물을 주고받는 산타크로스 데모예요.",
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

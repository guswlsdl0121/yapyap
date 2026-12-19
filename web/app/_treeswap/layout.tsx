import type { Metadata } from "next";
import "./swap.css";

export const metadata: Metadata = {
  title: "트리 앞 솔로 산타 | 크리스마스 선물 교환",
  description: "혼자 보내는 크리스마스, 같은 가격대 선물을 준비한 솔로 산타와 트리 앞에서 맞바꿔요",
};

// 산타크로스 화면((santaswap))과 전역 스타일이 섞이지 않도록 루트 레이아웃을 따로 둔다
export default function SwapLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}

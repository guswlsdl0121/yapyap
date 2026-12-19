import "./map.css";

export const metadata = { title: "전국 트리 지도 · 산타크로스" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body>{children}</body></html>;
}

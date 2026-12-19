// 서비스에 처음 들어온 방문자는 소개 페이지(/landing)를 먼저 본다.
// 소개 페이지를 한 번 열면 쿠키가 남아, 그 뒤로 /는 바로 서비스 화면을 연다.
import { NextResponse, type NextRequest } from "next/server";

const SEEN = "santa_landing";

export function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === "/landing") {
    const res = NextResponse.next();
    res.cookies.set(SEEN, "1", { path: "/", maxAge: 60 * 60 * 24 * 180, sameSite: "lax", httpOnly: true });
    return res;
  }
  if (req.cookies.get(SEEN)?.value === "1") return NextResponse.next();
  const res = NextResponse.redirect(new URL("/landing", req.url));
  // 방문자마다 결과가 다르므로 CDN이 이 이동을 기억하면 안 된다
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

export const config = { matcher: ["/", "/landing"] };

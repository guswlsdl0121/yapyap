// 얇은 라우트: 내 관심사를 찾고 연관어를 붙인다. 조회와 캐시는 src/server/tree.ts에 있다.
import { NextRequest, NextResponse } from "next/server";
import { myInterests, relatedFor } from "@/src/server/tree";

export async function GET(req: NextRequest) {
  const { tags, stored } = await myInterests(req);
  const { source, related } = await relatedFor(tags);
  return NextResponse.json({ tags, stored, source, related }, { headers: { "Cache-Control": "private, no-store" } });
}

// 얇은 라우트: 한 명소 트리의 선물을 내 관심사와 닮은 순서로. 순위 규칙은 src/domain/recommend.ts
import { NextRequest, NextResponse } from "next/server";
import { myInterests, relatedFor, sessionToken, treeGifts } from "@/src/server/tree";
import { SpotSchema, rankGifts } from "@/src/server/openGifts";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(req: NextRequest, ctx: RouteContext<"/api/trees/[id]/recommendations">) {
  const parsed = SpotSchema.safeParse((await ctx.params).id);
  if (!parsed.success) return NextResponse.json({ error: 400 }, { status: 400, headers });
  const spot = parsed.data;
  const me = await myInterests(req);
  const [links, lookup] = await Promise.all([relatedFor(me.tags), treeGifts(sessionToken(req), spot)]);
  if (!lookup.ok) return NextResponse.json({ error: lookup.status }, { status: lookup.status, headers });
  const ranked = rankGifts(req.nextUrl.searchParams, me, links.related, lookup.gifts);
  return NextResponse.json({ spot, tags: me.tags, stored: me.stored, source: links.source, ...ranked }, { headers });
}

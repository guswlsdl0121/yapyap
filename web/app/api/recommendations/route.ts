// 얇은 라우트: 여러 트리의 선물을 내 관심사와 닮은 순서로. tree_open_gifts가 없으면 명소별로 모아 본다.
import { NextRequest, NextResponse } from "next/server";
import { myInterests, relatedFor, sessionToken, treeGifts } from "@/src/server/tree";
import { openGifts, rankGifts, spotsParam } from "@/src/server/openGifts";
import type { TreeGift } from "@/src/domain/recommend";

const headers = { "Cache-Control": "private, no-store" };
const fail = (status: number) => NextResponse.json({ error: status }, { status, headers });

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const asked = spotsParam(params);
  if (!asked) return fail(400);
  const token = sessionToken(req);
  const me = await myInterests(req);
  const [links, open] = await Promise.all([relatedFor(me.tags), openGifts(token)]);

  let scope: "all" | "spots", spots: string[], gifts: TreeGift[];
  if (open) {
    scope = "all";
    gifts = open;
    spots = [...new Set(open.map(gift => gift.spot))];
  } else {
    scope = "spots";
    spots = asked.length ? asked : [...new Set(me.gifts.map(gift => gift.spot))].slice(0, 5);
    const lookups = await Promise.all(spots.map(spot => treeGifts(token, spot)));
    const failed = lookups.find(lookup => !lookup.ok);
    if (failed && !failed.ok) return fail(failed.status);
    gifts = lookups.flatMap(lookup => (lookup.ok ? lookup.gifts : []));
  }
  const ranked = rankGifts(params, me, links.related, gifts);
  return NextResponse.json(
    { scope, spots, tags: me.tags, stored: me.stored, source: links.source, ...ranked },
    { headers },
  );
}

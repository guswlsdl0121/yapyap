// 추천 라우트 두 곳이 같이 쓰는 도우미: 전체 트리 조회(tree_open_gifts), 명소 파라미터, 순위와 응답 모양.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { treeWraps } from "@/src/config/santa";
import { recommendGifts, type TreeGift } from "@/src/domain/recommend";
import type { Related } from "@/src/domain/similarity";

// 두 추천 조회 경로 모두 포장은 유지하고 상품명, 금액, 요청 ID, 배치 좌표는 제외한다.
export const GiftSchema = z.object({
  id: z.string().min(1),
  spot: z.string().min(1),
  name: z.string(),
  tags: z.array(z.string()),
  day: z.iso.date(),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
  band: z.number().int().min(0),
  mine: z.boolean(),
  model: z.enum(treeWraps.map(([code]) => code)).optional(),
});

/** 모든 명소의 열린 선물. 함수가 아직 없거나 실패하면 null을 돌려 명소별 조회로 넘긴다 */
export async function openGifts(token: string | null, fetcher: typeof fetch = fetch): Promise<TreeGift[] | null> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetcher(new URL("/rest/v1/rpc/tree_open_gifts", url), {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_token: token ?? randomBytes(32).toString("hex"), p_limit: 200 }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const items: unknown = await res.json();
    if (!Array.isArray(items)) return null;
    return items.flatMap(item => {
      const parsed = GiftSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return null;
  }
}

export const SpotSchema = z.string().trim().min(1).max(80);
const MAX_SPOTS = 5;

/** ?spots=a,b 를 정리한다. 없으면 [], 비었거나 80자를 넘거나 5개를 넘으면 null */
export function spotsParam(params: URLSearchParams): string[] | null {
  const raw = params.getAll("spots").flatMap(v => v.split(","));
  const spots: string[] = [];
  for (const value of raw) {
    const parsed = SpotSchema.safeParse(value);
    if (!parsed.success) return null;
    if (!spots.includes(parsed.data)) spots.push(parsed.data);
  }
  return spots.length > MAX_SPOTS ? null : spots;
}

/**
 * 후보를 순위대로 자른다. 내 선물이 있으면 그 가격대만 남기고, ?band=all 이면 거르지 않는다.
 * total은 limit로 자르기 전 후보 수다. 응답에는 mine을 싣지 않는다.
 */
export function rankGifts(
  params: URLSearchParams,
  me: { tags: readonly string[]; gifts: readonly TreeGift[] },
  related: Related,
  gifts: readonly TreeGift[],
) {
  const bands = params.get("band") === "all" ? [] : [...new Set(me.gifts.map(gift => gift.band))];
  const limit = params.has("limit") ? Number(params.get("limit")) : undefined;
  const total = gifts.filter(gift => !gift.mine && (!bands.length || bands.includes(gift.band))).length;
  const recommendations = recommendGifts(me.tags, related, gifts, { limit, bands })
    .map(({ mine: _mine, ...rest }) => rest);
  return { total, recommendations };
}

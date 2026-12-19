// 서버 추천 API가 같이 쓰는 도우미: 익명 세션, 트리 선물 조회, 관심사 연관어 캐시.
import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { generateJson } from "@/src/ai/generate";
import { NO_LINKS, RelatedSchema, relatedPrompt } from "@/src/ai/interests";
import { AI_MODEL, LIMITS } from "@/src/config/event";
import type { TreeGift } from "@/src/domain/recommend";
import { santaInterests } from "@/src/domain/santa";
import { relatedInterests } from "@/src/domain/similarity";

export const SESSION_COOKIE = "tree_guest";

/** 쿠키의 익명 세션 토큰. 64자리 16진수가 아니면 null */
export function sessionToken(req: NextRequest): string | null {
  const value = req.cookies.get(SESSION_COOKIE)?.value;
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

// title과 amount는 내 선물에만 오지만 추천에는 쓰지 않으므로 버린다.
const GiftSchema = z.object({
  id: z.string().min(1),
  spot: z.string().min(1),
  name: z.string(),
  tags: z.array(z.string()),
  day: z.iso.date(),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
  band: z.number().int().min(0),
  mine: z.boolean(),
});

export type Lookup = { ok: true; gifts: TreeGift[] } | { ok: false; status: 400 | 503 };

/** spot이 null이면 내 선물, 아니면 그 명소의 열린 선물. token이 null이면 저장하지 않는 일회용 토큰으로 조회한다 */
export async function treeGifts(token: string | null, spot: string | null, fetcher: typeof fetch = fetch): Promise<Lookup> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { ok: false, status: 503 };
  try {
    const res = await fetcher(new URL("/rest/v1/rpc/tree_exchange", url), {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_token: token ?? randomBytes(32).toString("hex"), p_spot: spot, p_gift: null }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { ok: false, status: res.status === 400 ? 400 : 503 };
    const items: unknown = await res.json();
    if (!Array.isArray(items)) return { ok: false, status: 503 };
    const gifts = items.flatMap(item => {
      const parsed = GiftSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
    return { ok: true, gifts };
  } catch {
    return { ok: false, status: 503 };
  }
}

export type Links = { source: "ai" | "cache" | "fallback"; related: Record<string, string[]> };

const CACHE_MAX = 500;
const cache = new Map<string, string[]>();

/** 관심사의 연관 낱말. 인스턴스 메모리에 낱말별로 캐시한다 */
export async function relatedFor(
  tags: readonly string[],
  deps: { fetch?: typeof fetch; apiKey?: string } = {},
): Promise<Links> {
  const clean = santaInterests(tags);
  if (!clean.length) return { source: "fallback", related: {} };
  const missing = clean.filter(tag => !cache.has(tag));
  let source: Links["source"] = "cache";
  if (missing.length) {
    const r = await generateJson(relatedPrompt(missing), RelatedSchema, NO_LINKS, {
      fetch: deps.fetch ?? fetch,
      apiKey: deps.apiKey ?? process.env.GEMINI_API_KEY,
      model: AI_MODEL,
      timeoutMs: LIMITS.aiTimeoutMs,
    });
    if (r.source === "ai") {
      const answer = relatedInterests(r.data.links, missing);
      for (const tag of missing) {
        if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
        cache.set(tag, answer[tag] ?? []);
      }
      source = "ai";
    } else {
      console.warn("[ai] interests fallback:", r.reason);
      source = "fallback";
    }
  }
  const related: Record<string, string[]> = {};
  for (const tag of clean) {
    const words = cache.get(tag);
    if (words?.length) related[tag] = words;
  }
  return { source, related };
}

/** ?tags=아이폰,커피 를 프로필 규칙으로 정리한다 */
export function tagsParam(req: NextRequest): string[] {
  return santaInterests(req.nextUrl.searchParams.getAll("tags").flatMap(v => v.split(",")));
}

export type Me = { tags: string[]; stored: boolean; gifts: TreeGift[] };

/** 내 관심사. DB에 선물을 등록한 적이 있으면 저장된 태그(stored: true), 없으면 ?tags= 값 */
export async function myInterests(req: NextRequest, fetcher: typeof fetch = fetch): Promise<Me> {
  const token = sessionToken(req);
  const lookup = token ? await treeGifts(token, null, fetcher) : null;
  const gifts = lookup?.ok ? lookup.gifts.filter(gift => gift.mine) : [];
  if (gifts.length) return { tags: santaInterests(gifts[0].tags), stored: true, gifts };
  return { tags: tagsParam(req), stored: false, gifts };
}

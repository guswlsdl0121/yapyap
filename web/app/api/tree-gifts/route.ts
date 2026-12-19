import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const spot = z.string().trim().min(1).max(80);
const gift = z.object({
  requestId: z.uuid(),
  name: z.string().trim().min(1).max(8),
  tags: z.array(z.string().regex(/^[가-힣a-zA-Z0-9 ]{1,8}$/)).max(3),
  title: z.string().trim().min(1).max(20),
  amount: z.number().int().min(1).max(9999999),
  day: z.iso.date(),
  start: z.iso.time({ precision: -1 }),
  end: z.iso.time({ precision: -1 }),
}).refine(v => v.start < v.end);
const cookie = "tree_guest";
const headers = { "Cache-Control": "private, no-store" };
const fail = (status: number) => NextResponse.json({ error: status }, { status, headers });

async function exchange(req: NextRequest, place: string | null, data?: z.infer<typeof gift>) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return fail(503);
  const existing = req.cookies.get(cookie)?.value;
  const session = existing && /^[a-f0-9]{64}$/.test(existing) ? existing : null;
  if (!session && data) return fail(401);
  const token = session || randomBytes(32).toString("hex");
  try {
    const res = await fetch(new URL("/rest/v1/rpc/tree_exchange", url), {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_token: token, p_spot: place, p_gift: data ?? null }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return fail(res.status === 400 ? 400 : 503);
    const gifts = await res.json();
    if (!Array.isArray(gifts)) return fail(503);
    const response = NextResponse.json({ gifts }, { headers });
    // 예전 경로(/api/tree-gifts) 쿠키를 가진 방문자도 추천 API가 읽도록 매번 /api로 다시 심는다.
    response.cookies.set(cookie, token, {
      httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax",
      path: "/api", maxAge: 60 * 60 * 24 * 180,
    });
    return response;
  } catch {
    return fail(503);
  }
}

export async function GET(req: NextRequest) {
  const parsed = spot.nullable().safeParse(req.nextUrl.searchParams.get("spot"));
  return parsed.success ? exchange(req, parsed.data) : fail(400);
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || URL.parse(origin)?.host !== req.headers.get("host") ||
      req.headers.get("content-type")?.split(";")[0] !== "application/json") return fail(403);
  const parsed = z.object({ spot, gift }).safeParse(await req.json().catch(() => null));
  return parsed.success ? exchange(req, parsed.data.spot, parsed.data.gift) : fail(400);
}

// 얇은 라우트: 낱말 검증과 정리는 src/domain, 호출과 fallback은 src/ai 에 있다. 키는 서버에만 둔다.
import { NextResponse } from "next/server";
import { generateJson } from "@/src/ai/generate";
import { NO_LINKS, RelatedSchema, relatedPrompt } from "@/src/ai/interests";
import { santaInterests } from "@/src/domain/santa";
import { relatedInterests } from "@/src/domain/similarity";
import { AI_MODEL, LIMITS } from "@/src/config/event";

export async function POST(req: Request) {
  const { tags: input } = (await req.json().catch(() => ({}))) as { tags?: unknown };
  const tags = santaInterests(input);
  if (!tags.length) return NextResponse.json({ source: "fallback", related: {} });

  const r = await generateJson(relatedPrompt(tags), RelatedSchema, NO_LINKS, {
    fetch,
    apiKey: process.env.GEMINI_API_KEY,
    model: AI_MODEL,
    timeoutMs: LIMITS.aiTimeoutMs,
  });
  if (r.source === "fallback") console.warn("[ai] interests fallback:", r.reason);
  return NextResponse.json({ source: r.source, related: relatedInterests(r.data.links, tags) });
}

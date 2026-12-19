// 얇은 라우트: 검증·규칙은 src/domain, 호출·fallback은 src/ai 에 있다.
import { NextResponse } from "next/server";
import { buildPrompt } from "@/src/ai/prompt";
import { generateJson } from "@/src/ai/generate";
import { AiVerdictSchema, FALLBACK_VERDICT, normalizeVerdict } from "@/src/domain/verdict";
import { LIMITS } from "@/src/config/event";

export async function POST(req: Request) {
  const { input } = (await req.json().catch(() => ({}))) as { input?: string };
  if (!input?.trim()) return NextResponse.json({ error: "입력이 비어 있어요" }, { status: 400 });

  const prompt = buildPrompt({
    role: "깐깐하지만 웃긴 산타 심사관",
    task: "사용자의 올해 행적을 보고 착한 아이 판결문을 써라.",
    outputShape: '{"score": 0~100 숫자, "headline": "판결 한 줄", "reasons": ["근거","근거","근거"], "santaComment": "한마디"}',
    userInput: input,
  });
  const r = await generateJson(prompt, AiVerdictSchema, FALLBACK_VERDICT, {
    fetch,
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
    timeoutMs: LIMITS.aiTimeoutMs,
  });
  if (r.source === "fallback") console.warn("[ai] fallback:", r.reason);
  return NextResponse.json({ source: r.source, verdict: normalizeVerdict(r.data) });
}

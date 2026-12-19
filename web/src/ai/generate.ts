// Gemini 호출. 어떤 실패든 fallback을 돌려 데모가 멈추지 않게 한다.
import type { ZodType } from "zod";

export type FallbackReason = "no_api_key" | "timeout" | "network" | "http_error" | "bad_json" | "invalid_schema";
export type GenerateResult<T> =
  | { source: "ai"; data: T }
  | { source: "fallback"; data: T; reason: FallbackReason };

export type GenerateDeps = {
  fetch: typeof fetch;
  apiKey?: string;
  model: string;
  timeoutMs: number;
};

export function extractJsonText(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (fenced ? fenced[1] : text).trim();
}

export async function generateJson<T>(
  prompt: string,
  schema: ZodType<T>,
  fallback: T,
  deps: GenerateDeps,
): Promise<GenerateResult<T>> {
  const fb = (reason: FallbackReason): GenerateResult<T> => ({ source: "fallback", data: fallback, reason });
  if (!deps.apiKey) return fb("no_api_key");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), deps.timeoutMs);
  let res: Response;
  try {
    res = await deps.fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${deps.model}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": deps.apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
        }),
        signal: ctrl.signal,
      },
    );
  } catch (e) {
    return fb(ctrl.signal.aborted ? "timeout" : "network");
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) return fb("http_error");

  let parsed: unknown;
  try {
    const body = (await res.json()) as any;
    const text: string = body?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
    parsed = JSON.parse(extractJsonText(text));
  } catch {
    return fb("bad_json");
  }
  const checked = schema.safeParse(parsed);
  return checked.success ? { source: "ai", data: checked.data } : fb("invalid_schema");
}

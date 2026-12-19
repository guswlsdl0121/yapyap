import { describe, it, expect, vi } from "vitest";
import { z } from "zod";
import { generateJson, extractJsonText } from "./generate";

const Schema = z.object({ msg: z.string() });
const FALLBACK = { msg: "fallback" };
const geminiBody = (text: string) => ({ candidates: [{ content: { parts: [{ text }] } }] });
const okFetch = (text: string) =>
  vi.fn(async () => new Response(JSON.stringify(geminiBody(text)), { status: 200 })) as unknown as typeof fetch;
const deps = (f: typeof fetch, over = {}) => ({ fetch: f, apiKey: "test-key", model: "m", timeoutMs: 50, ...over });

describe("generateJson", () => {
  it("정상 응답이면 source=ai", async () => {
    const r = await generateJson("p", Schema, FALLBACK, deps(okFetch('{"msg":"hi"}')));
    expect(r).toEqual({ source: "ai", data: { msg: "hi" } });
  });
  it("```json 코드펜스로 감싸도 파싱", async () => {
    const r = await generateJson("p", Schema, FALLBACK, deps(okFetch('```json\n{"msg":"hi"}\n```')));
    expect(r.source).toBe("ai");
  });
  it("API 키가 없으면 호출하지 않고 fallback", async () => {
    const f = okFetch("{}");
    const r = await generateJson("p", Schema, FALLBACK, deps(f, { apiKey: undefined }));
    expect(r).toMatchObject({ source: "fallback", reason: "no_api_key", data: FALLBACK });
    expect(f).not.toHaveBeenCalled();
  });
  it("HTTP 에러 → fallback", async () => {
    const f = vi.fn(async () => new Response("quota", { status: 429 })) as unknown as typeof fetch;
    expect(await generateJson("p", Schema, FALLBACK, deps(f))).toMatchObject({ reason: "http_error" });
  });
  it("네트워크 에러 → fallback", async () => {
    const f = vi.fn(async () => { throw new TypeError("offline"); }) as unknown as typeof fetch;
    expect(await generateJson("p", Schema, FALLBACK, deps(f))).toMatchObject({ reason: "network" });
  });
  it("타임아웃 → fallback", async () => {
    const f = vi.fn((_u: any, init: any) => new Promise<Response>((_, rej) => {
      init.signal.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")));
    })) as unknown as typeof fetch;
    expect(await generateJson("p", Schema, FALLBACK, deps(f, { timeoutMs: 10 }))).toMatchObject({ reason: "timeout" });
  });
  it("JSON이 아니면 bad_json", async () => {
    expect(await generateJson("p", Schema, FALLBACK, deps(okFetch("죄송하지만...")))).toMatchObject({ reason: "bad_json" });
  });
  it("스키마 불일치면 invalid_schema", async () => {
    expect(await generateJson("p", Schema, FALLBACK, deps(okFetch('{"wrong":1}')))).toMatchObject({ reason: "invalid_schema" });
  });
});

describe("extractJsonText", () => {
  it("펜스 없으면 그대로 trim", () => expect(extractJsonText("  {}  ")).toBe("{}"));
  it("펜스 안쪽만", () => expect(extractJsonText("앞\n```\n{\"a\":1}\n```뒤")).toBe('{"a":1}'));
  it("빈 문자열", () => expect(extractJsonText("")).toBe(""));
});

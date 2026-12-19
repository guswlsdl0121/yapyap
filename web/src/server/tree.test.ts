import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { myInterests, relatedFor, sessionToken, tagsParam, treeGifts } from "./tree";

const TOKEN = "a".repeat(64);
const gift = (over: Record<string, unknown> = {}) => ({
  id: "6f0c1f9e-0000-4000-8000-000000000001", spot: "제주 탐라광장", name: "산타", tags: ["커피"],
  day: "2026-12-24", start: "18:00", end: "20:00", band: 1, mine: false, ...over,
});
const json = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
const gemini = (links: unknown) => json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ links }) }] } }] });
const request = (query = "", cookie?: string) =>
  new NextRequest(`http://localhost/api/users/me/interests${query}`, cookie ? { headers: { cookie } } : {});

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://db.example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "pk");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("sessionToken", () => {
  it("64자리 16진수 쿠키를 돌려준다", () => {
    expect(sessionToken(request("", `tree_guest=${TOKEN}`))).toBe(TOKEN);
  });
  it("한 자리 모자라거나 대문자면 null", () => {
    expect(sessionToken(request("", `tree_guest=${"a".repeat(63)}`))).toBeNull();
    expect(sessionToken(request("", `tree_guest=${"A".repeat(64)}`))).toBeNull();
  });
  it("쿠키가 없으면 null", () => {
    expect(sessionToken(request())).toBeNull();
  });
});

describe("treeGifts", () => {
  it("명소 조회에서 포장을 유지하고 배치 좌표와 요청 ID를 제외한다", async () => {
    const items = [gift({ model: "09", x: 1, z: 0, order: 2, requestId: "private" }), gift({ model: "05" })];
    expect(await treeGifts(TOKEN, "제주 탐라광장", json(items))).toEqual({ ok: true, gifts: [gift({ model: "09" })] });
  });
  it("RPC 응답을 TreeGift로 바꾸고 제목과 금액은 버린다", async () => {
    const f = json([gift({ mine: true, title: "목도리", amount: 15000 })]);
    const r = await treeGifts(TOKEN, null, f);
    expect(r).toEqual({ ok: true, gifts: [gift({ mine: true })] });
    const [url, init] = f.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toBe("https://db.example.test/rest/v1/rpc/tree_exchange");
    expect(JSON.parse(init.body as string)).toEqual({ p_token: TOKEN, p_spot: null, p_gift: null });
    expect(init).toMatchObject({ cache: "no-store", redirect: "error" });
  });
  it("토큰이 없으면 일회용 64자리 토큰으로 조회한다", async () => {
    const f = json([]);
    await treeGifts(null, "제주 탐라광장", f);
    const body = JSON.parse((f.mock.calls[0] as [URL, RequestInit])[1].body as string);
    expect(body.p_token).toMatch(/^[a-f0-9]{64}$/);
    expect(body.p_spot).toBe("제주 탐라광장");
  });
  it("형식이 틀린 항목만 버린다", async () => {
    const r = await treeGifts(TOKEN, "제주 탐라광장", json([gift(), gift({ band: "1" }), { id: "x" }, null]));
    expect(r).toEqual({ ok: true, gifts: [gift()] });
  });
  it("업스트림 400은 400, 500은 503", async () => {
    expect(await treeGifts(TOKEN, null, json({}, 400))).toEqual({ ok: false, status: 400 });
    expect(await treeGifts(TOKEN, null, json({}, 500))).toEqual({ ok: false, status: 503 });
  });
  it("배열이 아닌 응답과 네트워크 오류는 503", async () => {
    expect(await treeGifts(TOKEN, null, json({ gifts: [] }))).toEqual({ ok: false, status: 503 });
    const broken = vi.fn(async () => { throw new TypeError("network"); }) as unknown as typeof fetch;
    expect(await treeGifts(TOKEN, null, broken)).toEqual({ ok: false, status: 503 });
  });
  it("환경변수가 없으면 호출하지 않고 503", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    const f = json([]);
    expect(await treeGifts(TOKEN, null, f)).toEqual({ ok: false, status: 503 });
    expect(f).not.toHaveBeenCalled();
  });
});

describe("relatedFor", () => {
  it("AI 답을 정리하고 두 번째는 캐시에서 준다", async () => {
    const f = gemini([{ tag: "아이폰", related: ["애플", "아이폰", "<b>"] }]);
    expect(await relatedFor(["아이폰"], { fetch: f, apiKey: "k" })).toEqual({ source: "ai", related: { 아이폰: ["애플"] } });
    expect(await relatedFor(["#아이폰"], { fetch: f, apiKey: "k" })).toEqual({ source: "cache", related: { 아이폰: ["애플"] } });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("캐시에 없는 낱말만 AI에게 묻는다", async () => {
    await relatedFor(["보드게임"], { fetch: gemini([{ tag: "보드게임", related: ["카탄"] }]), apiKey: "k" });
    const f = gemini([{ tag: "등산", related: ["캠핑"] }]);
    const r = await relatedFor(["보드게임", "등산"], { fetch: f, apiKey: "k" });
    expect(r).toEqual({ source: "ai", related: { 보드게임: ["카탄"], 등산: ["캠핑"] } });
    const prompt = JSON.parse((f.mock.calls[0] as [string, RequestInit])[1].body as string).contents[0].parts[0].text;
    expect(prompt).toContain("등산");
    expect(prompt).not.toContain("보드게임");
  });
  it("키가 없으면 fallback이고 캐시하지 않는다", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const f = gemini([]);
    expect(await relatedFor(["뜨개질"], { fetch: f })).toEqual({ source: "fallback", related: {} });
    expect(f).not.toHaveBeenCalled();
    const ok = gemini([{ tag: "뜨개질", related: ["털실"] }]);
    expect(await relatedFor(["뜨개질"], { fetch: ok, apiKey: "k" })).toEqual({ source: "ai", related: { 뜨개질: ["털실"] } });
  });
  it("관심사가 없거나 모두 틀리면 AI를 부르지 않는다", async () => {
    const f = gemini([]);
    expect(await relatedFor([], { fetch: f, apiKey: "k" })).toEqual({ source: "fallback", related: {} });
    expect(await relatedFor(["<script>", "아주아주긴관심사이름"], { fetch: f, apiKey: "k" })).toEqual({ source: "fallback", related: {} });
    expect(f).not.toHaveBeenCalled();
  });
});

describe("tagsParam", () => {
  it("쉼표로 나누고 프로필 규칙으로 정리한다", () => {
    expect(tagsParam(request(`?tags=${encodeURIComponent("#아이폰, 커피,커피,<b>,여행,독서")}`))).toEqual(["아이폰", "커피", "여행"]);
  });
  it("없거나 비어 있으면 빈 배열", () => {
    expect(tagsParam(request())).toEqual([]);
    expect(tagsParam(request("?tags="))).toEqual([]);
  });
});

describe("myInterests", () => {
  it("등록한 선물이 있으면 저장된 태그를 쓴다", async () => {
    const mine = gift({ mine: true, tags: ["아이폰", "커피"] });
    const f = json([mine]);
    const me = await myInterests(request("?tags=여행", `tree_guest=${TOKEN}`), f);
    expect(me).toEqual({ tags: ["아이폰", "커피"], stored: true, gifts: [mine] });
  });
  it("세션은 있지만 선물이 없으면 쿼리 태그를 쓴다", async () => {
    const me = await myInterests(request("?tags=여행", `tree_guest=${TOKEN}`), json([]));
    expect(me).toEqual({ tags: ["여행"], stored: false, gifts: [] });
  });
  it("세션이 없으면 DB를 부르지 않는다", async () => {
    const f = json([]);
    expect(await myInterests(request("?tags=여행"), f)).toEqual({ tags: ["여행"], stored: false, gifts: [] });
    expect(f).not.toHaveBeenCalled();
  });
  it("DB가 실패하면 쿼리 태그로 돌아간다", async () => {
    const me = await myInterests(request("?tags=여행", `tree_guest=${TOKEN}`), json({}, 500));
    expect(me).toEqual({ tags: ["여행"], stored: false, gifts: [] });
  });
});

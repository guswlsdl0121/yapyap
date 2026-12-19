import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TreeGift } from "@/src/domain/recommend";
import { openGifts, rankGifts, spotsParam } from "./openGifts";

const gift = (over: Partial<TreeGift> = {}): TreeGift => ({
  id: "g1", spot: "강릉 월화거리", name: "루돌프", tags: ["커피"],
  day: "2026-12-24", start: "10:00", end: "11:00", band: 1, mine: false, ...over,
});
const reply = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
const token = "a".repeat(64);

describe("openGifts", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://db.example.com");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "pk");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("tree_open_gifts를 토큰과 함께 부르고 선물을 돌려준다", async () => {
    const f = reply([{ ...gift(), title: "비밀", amount: 15000 }]);
    expect(await openGifts(token, f)).toEqual([gift()]);
    const [url, init] = (f as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(String(url)).toBe("https://db.example.com/rest/v1/rpc/tree_open_gifts");
    expect(JSON.parse(init.body)).toEqual({ p_token: token, p_limit: 200 });
  });
  it("전체 추천에서도 저장한 포장을 노출하되 상품 정보는 노출하지 않는다", async () => {
    const row = gift({ model: "10" });
    const gifts = await openGifts(token, reply([{ ...row, title: "비밀", amount: 15000, requestId: "private" }]));
    expect(gifts).toEqual([row]);
    expect(rankGifts(new URLSearchParams(), { tags: [], gifts: [] }, {}, gifts!).recommendations[0].model).toBe("10");
  });
  it("토큰이 없으면 일회용 토큰으로 부른다", async () => {
    const f = reply([]);
    expect(await openGifts(null, f)).toEqual([]);
    const body = JSON.parse((f as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].body);
    expect(body.p_token).toMatch(/^[a-f0-9]{64}$/);
  });
  it("함수가 아직 없으면(404) null로 명소별 조회를 알린다", async () => {
    const f = reply({ code: "PGRST202", message: "Could not find the function" }, 404);
    expect(await openGifts(token, f)).toBeNull();
  });
  it("네트워크 오류, 배열이 아닌 응답, 환경변수 누락은 모두 null", async () => {
    const offline = vi.fn(async () => { throw new TypeError("offline"); }) as unknown as typeof fetch;
    expect(await openGifts(token, offline)).toBeNull();
    expect(await openGifts(token, reply({ gifts: [] }))).toBeNull();
    vi.stubEnv("SUPABASE_URL", "");
    const f = reply([gift()]);
    expect(await openGifts(token, f)).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
  it("모양이 틀린 항목만 버린다", async () => {
    const f = reply([gift(), { ...gift({ id: "g2" }), band: "1" }, { id: "g3" }, null]);
    expect(await openGifts(token, f)).toEqual([gift()]);
  });
});

describe("spotsParam", () => {
  const params = (query: string) => new URLSearchParams(query);
  it("쉼표로 나누고 앞뒤 공백과 중복을 정리한다", () => {
    expect(spotsParam(params("spots= 강릉 월화거리 ,제주 탐라광장,강릉 월화거리"))).toEqual(["강릉 월화거리", "제주 탐라광장"]);
  });
  it("없으면 빈 배열, 5개까지는 받는다", () => {
    expect(spotsParam(params(""))).toEqual([]);
    expect(spotsParam(params("spots=a,b,c,d,e"))).toHaveLength(5);
  });
  it("빈 이름, 80자 초과, 6개 이상은 null", () => {
    expect(spotsParam(params("spots=a,,b"))).toBeNull();
    expect(spotsParam(params(`spots=${"가".repeat(81)}`))).toBeNull();
    expect(spotsParam(params("spots=a,b,c,d,e,f"))).toBeNull();
  });
});

describe("rankGifts", () => {
  const gifts = [
    gift({ id: "mine", mine: true, band: 1 }),
    gift({ id: "far", tags: ["등산"], band: 1 }),
    gift({ id: "near", tags: ["커피"], band: 1 }),
    gift({ id: "rich", tags: ["커피"], band: 3 }),
  ];
  const me = { tags: ["커피"], gifts: [gifts[0]] };

  it("내 선물의 가격대만 남기고 mine 없이 닮은 순서로 돌려준다", () => {
    const r = rankGifts(new URLSearchParams(), me, {}, gifts);
    expect(r.total).toBe(2);
    expect(r.recommendations.map(x => x.id)).toEqual(["near", "far"]);
    expect(r.recommendations[0]).not.toHaveProperty("mine");
    expect(r.recommendations[0]).toMatchObject({ shared: ["커피"], score: 1 });
  });
  it("band=all이면 가격대를 거르지 않고, total은 limit 전 후보 수다", () => {
    const r = rankGifts(new URLSearchParams("band=all&limit=1"), me, {}, gifts);
    expect(r.total).toBe(3);
    expect(r.recommendations).toHaveLength(1);
  });
  it("내 선물이 없으면 모든 가격대, 숫자가 아닌 limit은 기본값", () => {
    const r = rankGifts(new URLSearchParams("limit=많이"), { tags: ["커피"], gifts: [] }, {}, gifts);
    expect(r.total).toBe(3);
    expect(r.recommendations).toHaveLength(3);
  });
});

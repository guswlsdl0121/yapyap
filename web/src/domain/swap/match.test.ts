import { describe, it, expect } from "vitest";
import { matchGifts } from "./match";
import type { Gift } from "./gift";

const gift = (id: string, price: number, createdAt = 1, ownerId = `u-${id}`): Gift => ({
  id, owner: "산타", ownerId, name: id, price, createdAt,
});
const mine = gift("내 선물", 11200, 1, "me");

describe("matchGifts", () => {
  it("같은 가격대가 먼저, 그 안에서는 차액이 작은 순", () => {
    const r = matchGifts(mine, [gift("목도리", 32000), gift("향초", 18000), gift("머그컵", 12300), gift("양말", 8900)]);
    expect(r.map((m) => m.gift.id)).toEqual(["머그컵", "향초", "양말", "목도리"]);
    expect(r.map((m) => m.sameBand)).toEqual([true, true, false, false]);
  });
  it("9,900원과 10,000원은 가격대가 다르다", () => {
    const r = matchGifts(gift("내 선물", 9900, 1, "me"), [gift("만원", 10000), gift("오천원", 5000)]);
    expect(r.map((m) => [m.gift.id, m.sameBand])).toEqual([["오천원", true], ["만원", false]]);
  });
  it("차액이 같으면 최신 등록순", () => {
    const r = matchGifts(mine, [gift("옛것", 12200, 1), gift("새것", 10200, 9)]);
    expect(r.map((m) => m.gift.id)).toEqual(["새것", "옛것"]);
  });
  it("내 선물은 목록에서 뺀다", () => {
    expect(matchGifts(mine, [mine, gift("또 내 것", 12000, 2, "me")])).toEqual([]);
  });
  it("선물이 없으면 빈 목록", () => expect(matchGifts(mine, [])).toEqual([]));
});

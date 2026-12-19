import { describe, it, expect } from "vitest";
import { GiftSchema, priceBandOf, priceGap, type Gift } from "./gift";

const gift = (over: Partial<Gift> = {}): Gift => ({
  id: "g1", owner: "하늘 산타", ownerId: "u1", name: "드립백 세트", price: 11200, createdAt: 1, ...over,
});

describe("priceBandOf", () => {
  it.each([
    [0, "under10k"], [9_900, "under10k"], [10_000, "10k"], [11_200, "10k"], [19_999, "10k"],
    [20_000, "20k"], [29_999, "20k"], [30_000, "30kPlus"], [500_000, "30kPlus"],
  ] as const)("%i원 → %s", (price, band) => expect(priceBandOf(price)).toBe(band));
  it("숫자가 아니거나 음수면 가장 낮은 구간", () => {
    expect(priceBandOf(Number.NaN)).toBe("under10k");
    expect(priceBandOf(-1)).toBe("under10k");
  });
});

describe("priceGap", () => {
  it("두 금액의 차이", () => expect(priceGap(gift(), gift({ price: 12300 }))).toBe(1100));
  it("순서를 바꿔도 같다", () => expect(priceGap(gift({ price: 12300 }), gift())).toBe(1100));
  it("같은 금액이면 0", () => expect(priceGap(gift(), gift())).toBe(0));
});

describe("GiftSchema", () => {
  it("정상 선물은 통과", () => expect(GiftSchema.safeParse(gift({ emoji: "☕" })).success).toBe(true));
  it("빈 이름, 21자 이름, 소수 금액, 음수 금액은 실패", () => {
    expect(GiftSchema.safeParse(gift({ name: "" })).success).toBe(false);
    expect(GiftSchema.safeParse(gift({ name: "가".repeat(21) })).success).toBe(false);
    expect(GiftSchema.safeParse(gift({ price: 100.5 })).success).toBe(false);
    expect(GiftSchema.safeParse(gift({ price: -1 })).success).toBe(false);
  });
});

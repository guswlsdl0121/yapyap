import { describe, it, expect } from "vitest";
import { ProposalSchema, canPropose, ornamentFor, santaNameFor, treesOpenAt } from "./exchange";
import type { Gift } from "./gift";

const gift = (over: Partial<Gift> = {}): Gift => ({
  id: "g1", owner: "하늘 산타", ownerId: "u1", name: "드립백 세트", price: 11200, createdAt: 1, ...over,
});
const theirs = gift({ id: "g2", owner: "별 산타", ownerId: "u2", name: "머그컵", price: 12300 });

describe("canPropose", () => {
  it("다른 사람의 선물에는 제안할 수 있다", () => expect(canPropose(gift(), theirs)).toBe(true));
  it("가격대가 달라도 제안할 수 있다", () => expect(canPropose(gift({ price: 9900 }), theirs)).toBe(true));
  it("내 선물에는 제안할 수 없다", () => expect(canPropose(gift(), gift({ id: "g3" }))).toBe(false));
});

describe("treesOpenAt", () => {
  const trees = [{ id: "a", opens: "10:00", closes: "22:00" }, { id: "b", opens: "09:00", closes: "18:00" }];
  it("약속 시각에 열려 있는 트리만", () => expect(treesOpenAt(trees, "18:20").map((t) => t.id)).toEqual(["a"]));
  it("여는 시각 정각은 포함, 닫는 시각 정각은 제외", () => {
    expect(treesOpenAt(trees, "10:00").map((t) => t.id)).toEqual(["a", "b"]);
    expect(treesOpenAt(trees, "18:00").map((t) => t.id)).toEqual(["a"]);
  });
  it("모두 닫혀 있거나 시각 형식이 틀리면 빈 목록", () => {
    expect(treesOpenAt(trees, "23:00")).toEqual([]);
    expect(treesOpenAt(trees, "25:00")).toEqual([]);
    expect(treesOpenAt(trees, "저녁")).toEqual([]);
  });
});

describe("ornamentFor", () => {
  it("같은 키면 같은 표시", () => expect(ornamentFor("p1")).toBe(ornamentFor("p1")));
  it("오너먼트 이름과 1~99 번호 형태", () => {
    for (const key of ["p1", "p2", "", "아주 긴 약속 키 ".repeat(20)]) {
      const m = ornamentFor(key).match(/^(.+) (\d+)$/);
      expect(m).not.toBeNull();
      expect(Number(m![2])).toBeGreaterThanOrEqual(1);
      expect(Number(m![2])).toBeLessThanOrEqual(99);
    }
  });
  it("키가 다르면 대체로 다른 표시", () => {
    expect(new Set(Array.from({ length: 50 }, (_, i) => ornamentFor(`p${i}`))).size).toBeGreaterThan(30);
  });
});

describe("santaNameFor", () => {
  it("같은 키면 같은 이름", () => expect(santaNameFor("device-1")).toBe(santaNameFor("device-1")));
  it("'○○ 산타' 형태이고 닉네임 길이 제한 12자 안", () => {
    for (const key of ["device-1", "", "x".repeat(200)]) {
      expect(santaNameFor(key)).toMatch(/^.+ 산타$/);
      expect(santaNameFor(key).length).toBeLessThanOrEqual(12);
    }
  });
  it("키가 다르면 이름이 여러 가지로 나온다", () => {
    expect(new Set(Array.from({ length: 40 }, (_, i) => santaNameFor(`d${i}`))).size).toBeGreaterThan(4);
  });
});

describe("ProposalSchema", () => {
  const base = { id: "p1", offer: gift(), want: theirs, treeId: "plaza", meetAt: "18:00" };
  it("정상 제안은 통과", () => expect(ProposalSchema.safeParse(base).success).toBe(true));
  it("시각 형식이 틀리거나 트리가 없으면 실패", () => {
    expect(ProposalSchema.safeParse({ ...base, meetAt: "6시" }).success).toBe(false);
    expect(ProposalSchema.safeParse({ ...base, treeId: "" }).success).toBe(false);
  });
});

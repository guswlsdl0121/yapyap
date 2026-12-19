import { describe, expect, it } from "vitest";
import { fallingHeight, settleGifts, treeWrapModel } from "./santa";

describe("트리의 공개 포장", () => {
  it.each(["01", "02", "03", "04", "07", "08", "09", "10"])("선물 ID와 관계없이 선택한 %s번을 쓴다", code => {
    expect(treeWrapModel(code, "local")).toBe(code);
    expect(treeWrapModel(code, "remote")).toBe(code);
  });
  it("포장이 없거나 지원하지 않는 번호면 같은 ID에 같은 기본 포장을 쓴다", () => {
    const ids = ["gift-1", "gift-2", "gift-3"];
    const models = ids.map(id => treeWrapModel(null, id));
    expect(new Set(models).size).toBe(3);
    expect(ids.reverse().map(id => treeWrapModel("05", id))).toEqual(models.reverse());
  });
  it("ID까지 비어 있거나 잘못되면 첫 번째 포장으로 표시한다", () => {
    expect(treeWrapModel(9, "")).toBe("01");
    expect(treeWrapModel("<img>", null)).toBe("01");
  });
});

describe("대면 트리의 선물 배치", () => {
  it("먼저 지정한 위치를 비워 두고 앞쪽부터 자동 배치한다", () => {
    const items = Array.from({ length: 8 }, (_, i) => ({ id: String(i) }));
    const placed = settleGifts([{ ...items[0], x: -0.55, z: 0.8 }, ...items.slice(1)]);
    expect(placed.map(p => p.id)).toEqual(items.map(p => p.id));
    expect(placed.every(p => p.y === 0 && p.z > 0)).toBe(true);
  });

  it("겹치는 선물은 가장 높은 선물 위에 쌓고 받침이 사라지면 내린다", () => {
    const items = ["a", "b", "c"].map(id => ({ id, x: 0, z: 1 }));
    expect(settleGifts(items).map(p => p.y)).toEqual([0, 0.51, 1.02]);
    expect(settleGifts(items.slice(1)).map(p => p.y)).toEqual([0, 0.51]);
  });

  it("나무 기둥과 지면 가장자리에 닿으면 반경을 제한한다", () => {
    expect(settleGifts([{ id: "a", x: 0, z: 0 }, { id: "b", x: -5, z: 0 }])).toEqual([
      { id: "a", x: 0, z: 0.54, y: 0 }, { id: "b", x: -1.68, z: 0, y: 0 },
    ]);
    expect(settleGifts([])).toEqual([]);
  });

  it("중심 간 거리가 지름과 같으면 두 선물 모두 바닥에 놓인다", () => {
    const placed = settleGifts([{ id: "a", x: 0, z: 0.55 }, { id: "b", x: 0.45, z: 0.55 }]);
    expect(placed.map(p => p.y)).toEqual([0, 0]);
  });

  it("가장 가까운 상자 중심에 맞추고 각 포장 높이를 반영한다", () => {
    const placed = settleGifts([
      { id: "a", model:"04", x:0, z:1 }, { id:"b", model:"08", x:0.6, z:1 },
      { id: "c", model:"01", x:0.32, z:1 }, { id:"d", x:0.61, z:1.1 },
    ]);
    expect(placed[2]).toMatchObject({ x:0.6, z:1 });
    expect(placed[2].y).toBeCloseTo(0.466 * 0.91);
    expect(placed[3].y).toBeCloseTo((0.466 + 0.569) * 0.91);
  });

  it("빈 ID와 중복은 건너뛰고 잘못된 좌표는 자동 배치한다", () => {
    expect(settleGifts([{ id: "" }, { id: "a", x: NaN, z: Infinity }, { id: "a" }]))
      .toEqual(settleGifts([{ id: "a" }]));
  });
});

describe("선물 낙하", () => {
  it("중력으로 가속하고 한 번 작게 튀어 착지한다", () => {
    expect(fallingHeight(5.9, 1, 0.5)).toBeCloseTo(4.675);
    expect(fallingHeight(5.9, 1, 1)).toBe(1);
    expect(fallingHeight(5.9, 1, 1.16)).toBeCloseTo(1.12544);
    expect(fallingHeight(5.9, 1, 1.32)).toBe(1);
  });

  it("시작 전 또는 이미 착지했을 때는 이동하지 않는다", () => {
    expect(fallingHeight(1, 0, 0)).toBe(1);
    expect(fallingHeight(1, 1, 0.1)).toBe(1);
    expect(fallingHeight(0, 0.51, 0.2)).toBe(0.51);
  });

  it("잘못된 시간과 높이에서도 유효한 좌표를 준다", () => {
    expect(fallingHeight(2, 1, NaN)).toBe(2);
    expect(fallingHeight(NaN, 1, 0)).toBe(1);
    expect(fallingHeight(2, NaN, 0)).toBe(0);
  });
});

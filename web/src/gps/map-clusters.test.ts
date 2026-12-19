import { describe, expect, it } from "vitest";
import { mapPinGroups } from "./map-clusters";

const pins = [
  { index: 0, x: 0.2, y: 0.3 },
  { index: 1, x: 0.4, y: 0.3 },
  { index: 2, x: 0.8, y: 0.8 },
];

describe("지도 마커 묶음", () => {
  it("축소 시 가까운 장소만 묶고 개별 위치는 유지한다", () => {
    const groups = mapPinGroups(pins, 400, 400, 100);
    expect(groups.map(group => group.indexes)).toEqual([[0, 1], [2]]);
    expect(groups[0].x).toBeCloseTo(0.3);
    expect(groups[1]).toEqual({ indexes: [2], x: 0.8, y: 0.8 });
  });

  it("확대 시 같은 포인트를 실제 장소 단위로 나눈다", () => {
    expect(mapPinGroups(pins, 800, 800, 100)).toEqual(
      pins.map(pin => ({ indexes: [pin.index], x: pin.x, y: pin.y })),
    );
    expect(mapPinGroups(pins.slice(0, 2), 500, 400, 100)[0].indexes).toEqual([0, 1]);
  });

  it("잘못된 크기와 좌표는 표시하지 않는다", () => {
    expect(mapPinGroups(pins, 0, 400, 100)).toEqual([]);
    expect(mapPinGroups([{ index: 3, x: NaN, y: 0 }], 400, 400, 100)).toEqual([]);
  });
});

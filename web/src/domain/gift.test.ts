import { expect, it } from "vitest";
import { band, difference, browse, type Gift } from "./gift";

const gift: Gift = {
  name: "머그",
  price: 12300,
  tags: ["커피"],
  owner: "별",
  method: "디지털",
  photo: "mug",
  story: "겨울",
};
const other: Gift = {
  ...gift,
  name: "장갑",
  price: 9900,
  method: "직접",
  tags: [],
  area: "성수동",
};
const filters = {
  tags: ["커피"],
  method: "",
  area: "",
  band: "",
  latest: false,
};
it.each([
  [9900, "1만 원 미만"],
  [10000, "1만 원대"],
  [12300, "1만 원대"],
  [20000, "2만 원대"],
  [30000, "3만 원 이상"],
  [-1, ""],
  [NaN, ""],
])("가격 %s", (amount, expected) =>
  expect(band(Number(amount))).toBe(expected),
);
it("공개된 두 가격만 비교한다", () => {
  expect(difference(gift, { ...gift, price: 11200 })).toBe(1100);
  expect(difference(gift, gift)).toBe(0);
  expect(difference(gift, { ...gift, hidden: true })).toBeNull();
  expect(difference(gift, { ...gift, price: NaN })).toBeNull();
});
it("관심사 순으로 정렬하고 동점은 기존 최신순 유지", () => {
  expect(browse([other, gift], filters)).toEqual([gift, other]);
  expect(browse([other, gift], { ...filters, tags: [] })).toEqual([
    other,
    gift,
  ]);
  expect(browse([other, gift], { ...filters, latest: true })).toEqual([
    other,
    gift,
  ]);
});
it("동네와 유형, 가격 필터를 함께 적용한다", () => {
  expect(
    browse([other, gift], {
      ...filters,
      method: "직접",
      area: "성수동",
      band: "1만 원 미만",
    }),
  ).toEqual([other]);
  expect(browse([gift], { ...filters, band: "없는 구간" })).toEqual([]);
  expect(browse([], filters)).toEqual([]);
});

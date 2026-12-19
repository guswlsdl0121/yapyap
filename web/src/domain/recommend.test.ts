import { describe, expect, it } from "vitest";
import { recommendGifts, type TreeGift } from "./recommend";
import { interestMatch, interestWeights } from "./similarity";

const gift = (id: string, tags: unknown, extra: Partial<TreeGift> = {}): TreeGift =>
  ({id, spot:"서울역", name:`산타${id}`, tags: tags as string[], day:"2026-12-24",
    start:"18:00", end:"19:00", band:1, mine:false, ...extra});
const ids = (list: {id: string}[]) => list.map(g => g.id);

describe("recommendGifts: 관심사 유사도로 교환 후보 정렬", () => {
  it("관심사가 닮은 선물부터 돌려주고 같은 말과 닮은 말을 붙인다", () => {
    const list = recommendGifts(["커피", "독서"], {}, [
      gift("a", ["캠핑"]), gift("b", ["커피", "홈카페"]), gift("c", ["커피", "독서"]),
    ]);
    expect(ids(list)).toEqual(["c", "b", "a"]);
    expect(list[0]).toMatchObject({score:1, shared:["커피", "독서"], similar:[]});
    expect(list[1].similar).toEqual(["홈카페"]);
  });
  it("AI가 이어 준 말이 상대의 관심사와 같으면 그 선물이 올라간다", () => {
    const gifts = [gift("a", ["여행"]), gift("b", ["애플"])];
    expect(ids(recommendGifts(["아이폰"], {}, gifts))).toEqual(["a", "b"]);
    const list = recommendGifts(["아이폰"], {아이폰:["애플"]}, gifts);
    expect(ids(list)).toEqual(["b", "a"]);
    expect(list[0].similar).toEqual(["애플"]);
  });
  it("동점은 들어온 순서를 지키고 0점도 남긴다", () => {
    const list = recommendGifts(["커피"], {}, [gift("a", ["낚시"]), gift("b", ["캠핑"]), gift("c", ["뜨개질"])]);
    expect(ids(list)).toEqual(["a", "b", "c"]);
    expect(list.every(g => g.score === 0)).toBe(true);
  });
  it("가격대를 주면 그 가격대 선물만 남기고, 빈 배열이면 거르지 않는다", () => {
    const gifts = [gift("a", ["커피"], {band:0}), gift("b", ["커피"], {band:2}), gift("c", ["커피"], {band:3})];
    expect(ids(recommendGifts(["커피"], {}, gifts, {bands:[2, 3]}))).toEqual(["b", "c"]);
    expect(ids(recommendGifts(["커피"], {}, gifts, {bands:[]}))).toEqual(["a", "b", "c"]);
  });
  it("내 선물은 뺀다", () => {
    const gifts = [gift("a", ["커피"], {mine:true}), gift("b", ["캠핑"])];
    expect(ids(recommendGifts(["커피"], {}, gifts))).toEqual(["b"]);
  });
  it("같은 사람의 선물 두 개는 가중치를 한 번만 센다", () => {
    const owner = {name:"루돌프"};
    const gifts = [gift("a", ["커피", "독서"], owner), gift("b", ["독서", "커피"], owner), gift("c", ["캠핑"])];
    const weight = interestWeights([["커피", "독서"], ["캠핑"]]);
    const want = interestMatch(["커피", "캠핑"], ["캠핑"], weight).score;
    const list = recommendGifts(["커피", "캠핑"], {}, gifts);
    expect(list.find(g => g.id === "c")?.score).toBe(want);
    const doubled = interestMatch(["커피", "캠핑"], ["캠핑"],
      interestWeights([["커피", "독서"], ["커피", "독서"], ["캠핑"]])).score;
    expect(want).not.toBe(doubled);
  });
  it("개수는 기본 20개이고 1~50으로 자르며 정수가 아니면 20개다", () => {
    const many = Array.from({length:60}, (_, i) => gift(String(i), ["커피"]));
    expect(recommendGifts(["커피"], {}, many)).toHaveLength(20);
    expect(recommendGifts(["커피"], {}, many, {limit:0})).toHaveLength(1);
    expect(recommendGifts(["커피"], {}, many, {limit:51})).toHaveLength(50);
    expect(recommendGifts(["커피"], {}, many, {limit:2.5})).toHaveLength(20);
    expect(recommendGifts(["커피"], {}, many, {limit:Number.NaN})).toHaveLength(20);
    expect(recommendGifts(["커피"], {}, many, {limit:3})).toHaveLength(3);
  });
  it("내 관심사가 비었으면 모두 0점이고 순서는 그대로다", () => {
    const list = recommendGifts([], {}, [gift("a", ["커피"]), gift("b", ["독서"])]);
    expect(ids(list)).toEqual(["a", "b"]);
    expect(list.map(g => g.score)).toEqual([0, 0]);
  });
  it("관심사가 잘못된 선물은 빈 관심사로 보고 던지지 않는다", () => {
    const gifts = [gift("a", null), gift("b", "커피"), gift("c", [3, "커피", null]), gift("d", {})];
    const list = recommendGifts(["커피"], {}, gifts);
    expect(ids(list)).toEqual(["c", "a", "b", "d"]);
    expect(list[0].tags).toEqual(["커피"]);
    expect(list.slice(1).every(g => g.score === 0 && g.tags.length === 0)).toBe(true);
  });
  it("입력을 바꾸지 않는다", () => {
    const tags = ["커피"], related = {커피:["카페"]};
    const gifts = [gift("a", ["캠핑"]), gift("b", ["커피"], {mine:true}), gift("c", ["커피"])];
    const before = structuredClone({tags, related, gifts});
    const list = recommendGifts(tags, related, gifts, {bands:[1]});
    expect({tags, related, gifts}).toEqual(before);
    expect(list[0]).not.toBe(gifts[2]);
  });
});

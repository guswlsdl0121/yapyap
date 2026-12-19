import { describe, expect, it } from "vitest";
import { textSimilarity, interestSimilarity, interestWeights, interestMatch } from "./similarity";

describe("textSimilarity: 자모 2글자 묶음의 Dice 계수", () => {
  it("같은 말은 1이다", () => expect(textSimilarity("커피", "커피")).toBe(1));
  it("한쪽이 다른 쪽을 품으면 높다", () => {
    expect(textSimilarity("카페", "홈카페")).toBeCloseTo(0.67, 2);
    expect(textSimilarity("커피", "커피숍")).toBeCloseTo(0.67, 2);
    expect(textSimilarity("독서", "독서모임")).toBeGreaterThan(0.6);
  });
  it("한 글자만 틀린 오타도 잡는다", () => {
    expect(textSimilarity("까페", "카페")).toBeCloseTo(0.67, 2);
  });
  it("첫 글자만 같은 다른 말은 낮다", () => {
    expect(textSimilarity("사진", "산책")).toBeLessThan(0.5);
    expect(textSimilarity("여행", "영화")).toBeLessThan(0.5);
  });
  it("영문은 대소문자와 공백을 무시한다", () => {
    expect(textSimilarity("Board Game", "boardgame")).toBe(1);
  });
  it("빈 값과 한 글자 영문은 0이다", () => {
    expect(textSimilarity("", "커피")).toBe(0);
    expect(textSimilarity("a", "a")).toBe(0);
  });
});

describe("interestSimilarity: 글자 닮음과 뜻 묶음 중 큰 값", () => {
  it("같은 말은 1", () => expect(interestSimilarity("커피", "커피")).toBe(1));
  it("글자가 닮으면 Dice 계수를 쓴다", () => {
    expect(interestSimilarity("카페", "홈카페")).toBeCloseTo(0.67, 2);
    expect(interestSimilarity("홈카페", "카페")).toBeCloseTo(0.67, 2);
  });
  it("글자가 달라도 같은 묶음이면 0.4", () => {
    expect(interestSimilarity("커피", "디저트")).toBe(0.4);
    expect(interestSimilarity("캠핑", "산책")).toBe(0.4);
  });
  it("직접 입력한 말과 오타도 묶음을 찾는다", () => {
    expect(interestSimilarity("러닝크루", "산책")).toBe(0.4);
    expect(interestSimilarity("까페", "디저트")).toBe(0.4);
  });
  it("산책과 책처럼 일부만 겹치는 다른 말은 잇지 않는다", () => {
    expect(textSimilarity("산책", "책")).toBeLessThan(0.6);
    expect(interestSimilarity("산책", "책")).toBe(0);
  });
  it("닮지도 않고 묶음도 다르면 0", () => {
    expect(interestSimilarity("커피", "캠핑")).toBe(0);
    expect(interestSimilarity("낚시", "산책")).toBe(0);
    expect(interestSimilarity("차", "자동차")).toBe(0);
    expect(interestSimilarity("", "커피")).toBe(0);
  });
});

describe("interestWeights: 드문 관심사일수록 무겁다", () => {
  const weight = interestWeights([{}, ["커피"], ["커피", "독서"], ["커피", "뜨개질"], null]);
  it("많이 겹치는 말보다 드문 말이 무겁다", () => {
    expect(weight("뜨개질")).toBeGreaterThan(weight("커피"));
    expect(weight("독서")).toBe(weight("뜨개질"));
  });
  it("아무도 쓰지 않은 말이 가장 무겁고, 모두 쓰는 말도 1 이상이다", () => {
    expect(weight("낚시")).toBeGreaterThan(weight("뜨개질"));
    expect(weight("커피")).toBeGreaterThanOrEqual(1);
  });
});

describe("interestMatch: 두 사람의 관심사 유사도", () => {
  it("관심사가 모두 같으면 1", () => {
    expect(interestMatch(["커피", "독서"], ["독서", "커피"])).toEqual({score:1, shared:["독서", "커피"], similar:[]});
  });
  it("같은 말과 닮은 말을 나눠 돌려준다", () => {
    const m = interestMatch(["커피", "독서"], ["커피", "홈카페", "독서"]);
    expect(m.shared).toEqual(["커피", "독서"]);
    expect(m.similar).toEqual(["홈카페"]);
    expect(m.score).toBeGreaterThan(0.8);
    expect(m.score).toBeLessThan(1);
  });
  it("같은 말이 없어도 닮은 말이 있으면 0보다 크다", () => {
    const m = interestMatch(["카페"], ["홈카페", "디저트"]);
    expect(m.shared).toEqual([]);
    expect(m.similar).toEqual(["홈카페", "디저트"]);
    expect(m.score).toBeGreaterThan(0.5);
  });
  it("순서를 바꿔도 점수가 같다", () => {
    expect(interestMatch(["카페", "여행"], ["홈카페", "사진", "커피"]).score)
      .toBe(interestMatch(["홈카페", "사진", "커피"], ["카페", "여행"]).score);
  });
  it("겹치는 것이 없거나 한쪽이 비었거나 잘못된 값이면 0", () => {
    expect(interestMatch(["낚시"], ["커피"])).toEqual({score:0, shared:[], similar:[]});
    expect(interestMatch([], ["커피"]).score).toBe(0);
    expect(interestMatch(["커피"], null).score).toBe(0);
    expect(interestMatch(["커피"], [3, "", null]).score).toBe(0);
  });
  it("가중치를 주면 드문 관심사가 겹치는 상대가 더 높다", () => {
    const weight = interestWeights([["커피"], ["커피"], ["커피", "뜨개질"]]);
    const rare = interestMatch(["커피", "뜨개질"], ["뜨개질", "여행"], weight).score;
    const common = interestMatch(["커피", "뜨개질"], ["커피", "여행"], weight).score;
    expect(rare).toBeGreaterThan(common);
    expect(interestMatch(["커피", "뜨개질"], ["뜨개질", "여행"]).score)
      .toBe(interestMatch(["커피", "뜨개질"], ["커피", "여행"]).score);
  });
});

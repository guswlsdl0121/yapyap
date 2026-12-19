import { describe, it, expect } from "vitest";
import { clampScore, gradeFromScore, normalizeVerdict, AiVerdictSchema, FALLBACK_VERDICT } from "./verdict";

describe("clampScore", () => {
  it("0~100 범위의 정수로 만든다", () => {
    expect(clampScore(72.6)).toBe(73);
  });
  it("범위를 벗어나면 경계값으로 자른다", () => {
    expect(clampScore(-5)).toBe(0);
    expect(clampScore(140)).toBe(100);
  });
  it("숫자가 아니면 0", () => {
    expect(clampScore(Number.NaN)).toBe(0);
    expect(clampScore(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe("gradeFromScore", () => {
  it.each([
    [100, "gold"], [80, "gold"], [79, "silver"], [50, "silver"], [49, "coal"], [0, "coal"],
  ] as const)("%i점 → %s", (score, grade) => {
    expect(gradeFromScore(score)).toBe(grade);
  });
  it("범위 밖 점수도 clamp 후 판정", () => {
    expect(gradeFromScore(999)).toBe("gold");
    expect(gradeFromScore(-1)).toBe("coal");
  });
});

describe("normalizeVerdict", () => {
  const base = { headline: " 판결 ", reasons: ["a", "b", "c"], santaComment: " 허허 " };

  it("AI가 등급을 잘못 말해도 등급은 점수로 다시 계산한다", () => {
    const v = normalizeVerdict({ ...base, score: 95 });
    expect(v.grade).toBe("gold");
    expect(v.headline).toBe("판결");
  });
  it("근거가 3개보다 많으면 자르고, 적으면 채운다", () => {
    expect(normalizeVerdict({ ...base, score: 10, reasons: ["1", "2", "3", "4"] }).reasons).toHaveLength(3);
    expect(normalizeVerdict({ ...base, score: 10, reasons: ["1"] }).reasons).toHaveLength(3);
  });
  it("공백뿐인 근거는 버린다", () => {
    const v = normalizeVerdict({ ...base, score: 10, reasons: ["  ", "진짜 근거"] });
    expect(v.reasons[0]).toBe("진짜 근거");
  });
});

describe("AiVerdictSchema", () => {
  it("fallback 데이터는 스키마를 통과해야 한다", () => {
    expect(AiVerdictSchema.safeParse(FALLBACK_VERDICT).success).toBe(true);
  });
  it("필수 필드가 없으면 실패", () => {
    expect(AiVerdictSchema.safeParse({ score: 10 }).success).toBe(false);
  });
});

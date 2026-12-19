// [예시] "착한 아이 심사국"의 핵심 규칙. 아이디어가 정해지면 이 파일을 교체하되 패턴은 유지한다.
// 원칙: AI는 문장을 쓰고, 점수/등급은 코드가 결정한다.
import { z } from "zod";

export const GRADES = ["gold", "silver", "coal"] as const;
export type Grade = (typeof GRADES)[number];

/** AI가 돌려줘야 하는 형태 (계약) */
export const AiVerdictSchema = z.object({
  score: z.number(),
  headline: z.string().min(1),
  reasons: z.array(z.string().min(1)).min(1),
  santaComment: z.string().min(1),
});
export type AiVerdict = z.infer<typeof AiVerdictSchema>;

export type Verdict = Omit<AiVerdict, "score"> & { score: number; grade: Grade };

export function clampScore(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

/** 80 이상 gold, 50 이상 silver, 그 외 coal */
export function gradeFromScore(score: number): Grade {
  const s = clampScore(score);
  if (s >= 80) return "gold";
  if (s >= 50) return "silver";
  return "coal";
}

/** AI 응답에 규칙을 다시 적용한다. 근거는 정확히 3개로 맞춘다. */
export function normalizeVerdict(ai: AiVerdict): Verdict {
  const score = clampScore(ai.score);
  const reasons = ai.reasons.map((r) => r.trim()).filter(Boolean).slice(0, 3);
  while (reasons.length < 3) reasons.push("산타가 추가 조사 중입니다.");
  return {
    headline: ai.headline.trim(),
    santaComment: ai.santaComment.trim(),
    reasons,
    score,
    grade: gradeFromScore(score),
  };
}

export const FALLBACK_VERDICT: AiVerdict = {
  score: 65,
  headline: "야식 과다 섭취에 따른 보호관찰 6개월",
  reasons: ["운동 약속 절반 이행", "새벽 치킨 14회", "책은 샀으나 읽지 않음"],
  santaComment: "허허, 내년엔 치킨 먹을 시간에 잠이나 푹 자거라.",
};

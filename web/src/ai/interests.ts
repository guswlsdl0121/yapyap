// 내 관심사와 이어지는 말을 AI에게 묻는다. "아이폰"과 "애플"처럼 글자가 달라도 같은 취향인 말을 잇기 위해서다.
// AI는 말을 제안만 한다. 받은 말의 검증과 점수는 src/domain/similarity.ts가 맡는다.
import { z } from "zod";
import { buildPrompt } from "./prompt";

export const RelatedSchema = z.object({
  links: z.array(z.object({ tag: z.string(), related: z.array(z.string()) })),
});
export type RelatedLinks = z.infer<typeof RelatedSchema>;

/** AI가 답하지 못하면 이어 준 말 없이 규칙만으로 추천한다 */
export const NO_LINKS: RelatedLinks = { links: [] };

export function relatedPrompt(tags: readonly string[]): string {
  return buildPrompt({
    role: "사람들의 취향을 정리하는 사전 편집자",
    task: "관심사마다 같은 취향으로 볼 수 있는 연관 낱말을 5개까지 고른다. 브랜드, 상위 분류, 흔히 함께 즐기는 것을 넣는다. 예: 아이폰 → 애플, 스마트폰, 전자기기. 낱말은 한글·영문·숫자 8자 이내의 명사만 쓴다.",
    outputShape: '{"links": [{"tag": "입력한 관심사 그대로", "related": ["연관 낱말", "연관 낱말"]}]}',
    userInput: tags.join("\n"),
  });
}

// 교환 제안의 형태와 성립 규칙, 트리 약속과 오너먼트 표시.
import { z } from "zod";
import { GiftSchema, type Gift } from "./gift";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const ProposalSchema = z.object({
  id: z.string().min(1).max(60),
  offer: GiftSchema,
  want: GiftSchema,
  treeId: z.string().min(1).max(30),
  meetAt: z.string().regex(TIME),
});
export type Proposal = z.infer<typeof ProposalSchema>;

/** 내 선물끼리는 교환할 수 없다. 가격대가 달라도 제안할 수 있다 */
export function canPropose(offer: Gift, want: Gift): boolean {
  return offer.ownerId !== want.ownerId;
}

export type TreeHours = { opens: string; closes: string };

/** 약속 시각(HH:MM)에 관람할 수 있는 트리만 남긴다. 닫는 시각 정각은 제외. 시각 형식이 틀리면 빈 목록 */
export function treesOpenAt<T extends TreeHours>(trees: readonly T[], meetAt: string): T[] {
  if (!TIME.test(meetAt)) return [];
  return trees.filter((t) => t.opens <= meetAt && meetAt < t.closes);
}

const ORNAMENTS = ["빨간 장갑", "초록 리본", "금빛 종", "하얀 눈사람", "루돌프 코", "별 장식", "지팡이 사탕", "솔방울"] as const;
const MOODS = ["신난", "졸린", "씩씩한", "수줍은", "배고픈", "반짝이는", "포근한", "용감한"] as const;

function hash(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/** 같은 약속이면 두 사람에게 같은 표시가 나오도록 약속 키에서 오너먼트와 1~99 번호를 정한다 */
export function ornamentFor(key: string): string {
  const h = hash(key);
  return `${ORNAMENTS[h % ORNAMENTS.length]} ${(Math.floor(h / ORNAMENTS.length) % 99) + 1}`;
}

/** 닉네임을 묻지 않고 기기 키에서 "신난 산타" 같은 이름을 정한다 */
export function santaNameFor(key: string): string {
  return `${MOODS[hash(key) % MOODS.length]} 산타`;
}

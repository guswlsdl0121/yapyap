// 서버 추천 API가 쓰는 교환 후보 정렬. 점수는 similarity.ts의 interestMatch를 그대로 쓴다.
import { interestMatch, interestWeights, type Related } from "./similarity";

export type TreeGift = {
  id: string; spot: string; name: string; tags: string[];
  day: string; start: string; end: string;
  band: number;
  mine: boolean;
  model?: string;
};
export type Recommendation = TreeGift & { score: number; shared: string[]; similar: string[] };

const LIMIT = 20, MAX_LIMIT = 50;

const tagsOf = (gift: TreeGift) =>
  Array.isArray(gift.tags) ? gift.tags.filter((t): t is string => typeof t === "string") : [];

/**
 * 내 선물을 빼고, bands가 있으면 그 가격대만 남긴 뒤 관심사 유사도 내림차순으로 돌려준다.
 * 동점은 들어온 순서(최신순)를 지키고 0점도 남긴다. 가중치는 남은 선물의 주인마다 한 번만 센다.
 */
export function recommendGifts(
  tags: readonly string[],
  related: Related,
  gifts: readonly TreeGift[],
  options: { limit?: number; bands?: readonly number[] } = {},
): Recommendation[] {
  const {limit, bands} = options;
  const size = Number.isInteger(limit) ? Math.min(MAX_LIMIT, Math.max(1, limit as number)) : LIMIT;
  const pool = gifts
    .filter(gift => !gift.mine && (!bands?.length || bands.includes(gift.band)))
    .map(gift => ({...gift, tags: tagsOf(gift)}));
  // DB가 주인 ID를 주지 않으므로 이름과 정렬한 관심사로 같은 사람을 가린다.
  const owners = new Map<string, string[]>();
  for (const gift of pool) owners.set(JSON.stringify([gift.name, [...gift.tags].sort()]), gift.tags);
  const weight = interestWeights([...owners.values()]);
  return pool
    .map(gift => ({...gift, ...interestMatch(tags, gift.tags, weight, related)}))
    .sort((a, b) => b.score - a.score)
    .slice(0, size);
}

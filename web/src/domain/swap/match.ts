// 내 선물과 바꿀 만한 선물의 정렬 규칙. 같은 가격대가 먼저, 그다음은 금액이 가까운 순.
import { priceBandOf, priceGap, type Gift } from "./gift";

export type Match = { gift: Gift; sameBand: boolean };

/** 내 선물은 빼고, 같은 가격대 → 차액이 작은 순 → 최신 등록순으로 정렬한다 */
export function matchGifts(mine: Gift, gifts: readonly Gift[]): Match[] {
  const band = priceBandOf(mine.price);
  return gifts
    .filter((gift) => gift.ownerId !== mine.ownerId)
    .map((gift) => ({ gift, sameBand: priceBandOf(gift.price) === band }))
    .sort(
      (a, b) =>
        Number(b.sameBand) - Number(a.sameBand) ||
        priceGap(mine, a.gift) - priceGap(mine, b.gift) ||
        b.gift.createdAt - a.gift.createdAt,
    );
}

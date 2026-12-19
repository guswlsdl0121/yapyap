// 선물 카드의 형태와 가격 규칙. 가격대는 사용자가 고르지 않고 금액에서 코드가 정한다.
import { z } from "zod";

export const PRICE_BANDS = ["under10k", "10k", "20k", "30kPlus"] as const;
export type PriceBand = (typeof PRICE_BANDS)[number];

export const GiftSchema = z.object({
  id: z.string().min(1).max(60),
  owner: z.string().min(1).max(12),
  ownerId: z.string().min(1).max(60),
  name: z.string().min(1).max(20),
  price: z.number().int().min(0).max(1_000_000),
  emoji: z.string().max(8).optional(),
  createdAt: z.number(),
});
export type Gift = z.infer<typeof GiftSchema>;

/** 1만 원 미만, 1만 원대, 2만 원대, 3만 원 이상. 숫자가 아니거나 음수면 가장 낮은 구간 */
export function priceBandOf(price: number): PriceBand {
  if (!Number.isFinite(price) || price < 10_000) return "under10k";
  if (price < 20_000) return "10k";
  if (price < 30_000) return "20k";
  return "30kPlus";
}

/** 두 선물의 차액. 정산은 하지 않고 보여 주기만 한다 */
export function priceGap(a: Gift, b: Gift): number {
  return Math.abs(a.price - b.price);
}

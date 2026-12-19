export type Gift = {
  name: string;
  owner: string;
  story: string;
  photo: string;
  tags: string[];
  price: number;
  hidden?: boolean;
  method: "직접" | "디지털";
  area?: string;
};

export const bands = ["1만 원 미만", "1만 원대", "2만 원대", "3만 원 이상"];

export function band(price: number) {
  if (!Number.isSafeInteger(price) || price < 0) return "";
  return bands[Math.min(3, Math.floor(price / 10000))];
}

export function difference(a: Gift, b: Gift) {
  if (a.hidden || b.hidden || !band(a.price) || !band(b.price)) return null;
  return Math.abs(a.price - b.price);
}

type Filters = {
  method: string;
  area: string;
  band: string;
  tags: string[];
  latest: boolean;
};

// Input is already newest first. Stable sorting keeps ties in that order.
export function browse(gifts: Gift[], filters: Filters) {
  const visible = gifts.filter(
    (g) =>
      (!filters.method || g.method === filters.method) &&
      (!filters.area || g.area === filters.area) &&
      (!filters.band || band(g.price) === filters.band),
  );
  const matches = (g: Gift) =>
    g.tags.filter((t) => filters.tags.includes(t)).length;
  return filters.latest
    ? visible
    : visible.sort((a, b) => matches(b) - matches(a));
}

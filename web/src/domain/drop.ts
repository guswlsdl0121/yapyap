import { treeWraps } from "../config/santa";

type Gift = { id: string; x?: number; z?: number; model?: string };
type PlacedGift = { id: string; x: number; y: number; z: number };

// Heights measured from the eight meshes in snow-tree.glb, including their bows.
export const parcelScale = 0.91;
const heights = new Map([
  ["01", 0.569], ["02", 0.599], ["03", 0.528], ["04", 0.730],
  ["07", 0.484], ["08", 0.466], ["09", 0.485], ["10", 0.685],
]);

// 기존 선물의 기본 포장은 방문자별로 다른 목록 순서에 의존하지 않는다.
export function treeWrapModel(model: unknown, id: unknown) {
  const selected = treeWraps.find(([code]) => code === model);
  if (selected) return selected[0];
  if (typeof id !== "string" || !id.trim()) return treeWraps[0][0];
  let index = 0;
  for (const char of id) index = (index + char.charCodeAt(0)) % treeWraps.length;
  return treeWraps[index][0];
}

const seats = [
  [-0.55, 0.8], [0.55, 0.8], [0, 1.2], [-1.08, 0.55], [1.08, 0.55],
  [-0.74, 1.32], [0.74, 1.32], [0, 0.64], [-1.36, 0], [1.36, 0],
  [-1.1, -0.68], [1.1, -0.68], [-0.55, -1], [0.55, -1], [0, -1.24],
];

export function settleGifts(items: readonly Gift[]): PlacedGift[] {
  const placed: PlacedGift[] = [];
  if (!Array.isArray(items)) return placed;
  const seen = new Set<string>();
  const tops = new Map<string, number>();
  for (const item of items) {
    if (typeof item?.id !== "string" || !item.id.trim() || seen.has(item.id)) continue;
    seen.add(item.id);
    let { x, z } = item;
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(Math.hypot(x, z))) {
      [x, z] = seats.find(([a, b]) =>
        placed.every(p => Math.hypot(a - p.x, b - p.z) >= 0.45)
      ) ?? seats[placed.length % seats.length];
    }
    const radius = Math.hypot(x, z);
    const distance = Math.min(1.68, Math.max(0.54, radius));
    if (distance !== radius) {
      x = radius ? x / radius * distance : 0;
      z = radius ? z / radius * distance : distance;
    }
    let support: PlacedGift | undefined;
    let nearest = 0.45;
    for (const p of placed) {
      const gap = Math.hypot(p.x - x, p.z - z);
      if (gap < nearest || (gap === nearest && support && p.y > support.y)) {
        support = p;
        nearest = gap;
      }
    }
    // A partially overlapping box would appear suspended beyond the edge.
    if (support) ({x,z} = support);
    const y = support ? tops.get(support.id)! : 0;
    const height = heights.get(item.model ?? "");
    tops.set(item.id, y + (height ? height * parcelScale : 0.51));
    placed.push({ id: item.id, x, y, z });
  }
  return placed;
}

export function fallingHeight(from: number, to: number, seconds: number): number {
  if (!Number.isFinite(to)) return 0;
  if (!Number.isFinite(from) || from <= to) return to;
  if (!Number.isFinite(seconds) || seconds <= 0) return from;
  const impact = Math.sqrt((from - to) / 4.9);
  if (seconds < impact) return from - 4.9 * seconds * seconds;
  const elapsed = seconds - impact;
  const bounce = impact * 0.32;
  if (elapsed >= bounce) return to;
  return to + 4.9 * elapsed * (bounce - elapsed);
}

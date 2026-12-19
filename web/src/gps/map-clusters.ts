type MapPin = { index: number; x: number; y: number };
type MapPinGroup = { indexes: number[]; x: number; y: number };

// Display-only clusters use distance in the rendered map, not the number of gifts.
export function mapPinGroups(
  pins: readonly MapPin[],
  width: number,
  height: number,
  radius: number,
): MapPinGroup[] {
  if (![width, height, radius].every(Number.isFinite) || width <= 0 || height <= 0 || radius < 0) return [];

  const groups: MapPinGroup[] = [];
  for (const pin of pins) {
    if (!Number.isFinite(pin.x) || !Number.isFinite(pin.y)) continue;
    const group = radius > 0 && groups.find(item =>
      Math.hypot((pin.x - item.x) * width, (pin.y - item.y) * height) <= radius,
    );
    if (!group) {
      groups.push({ indexes: [pin.index], x: pin.x, y: pin.y });
      continue;
    }
    const count = group.indexes.length;
    group.x += (pin.x - group.x) / (count + 1);
    group.y += (pin.y - group.y) / (count + 1);
    group.indexes.push(pin.index);
  }
  return groups;
}

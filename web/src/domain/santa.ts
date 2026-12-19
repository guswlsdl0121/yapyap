import { ageBands, genders, giftKinds, demoPlaces, nationalTree, topics, demoClock, suggestedTopics, maxInterests } from "../config/santa";
import spots from "../gps/spots.json";
import regional from "../gps/regional.json";
import { interestMatch, interestWeights, interestWord, type Related } from "./similarity";
import { band, bands } from "./gift";
export { settleGifts, fallingHeight, treeWrapModel } from "./drop";
export { treeWraps } from "../config/santa";
export { mapPinGroups } from "../gps/map-clusters";

export { ageBands, genders, giftKinds, nationalTree, topics, demoClock, suggestedTopics, maxInterests, band, bands };
export { textSimilarity, interestSimilarity, interestWeights, interestMatch, interestWord, relatedInterests } from "./similarity";

// Saved gifts refer to a tree by its index. Keep the three original slots first.
type Place = (typeof demoPlaces)[number] & { lat?: number; lng?: number };
const landmarks = new Map([...spots, ...regional].map(({ name, lat, lng }) => [
  JSON.stringify([name, lat, lng]), { name, lat, lng, ...nationalTree },
]));
export const places: Place[] = [...demoPlaces, ...landmarks.values()];

function record(input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === "object";
}

export function santaProfile(input: unknown, id: string) {
  if (!record(input) || typeof input.name !== "string" || !id?.trim()) return null;
  const name = input.name.trim();
  if (!name || name.length > 8) return null;
  const age = typeof input.age === "string" && ageBands.includes(input.age) ? input.age : "";
  const gender = typeof input.gender === "string" && genders.includes(input.gender) ? input.gender : "";
  return {
    id, name, age, gender, shareAge: !!age && input.shareAge === true,
    tags: santaInterests(input.tags),
  };
}

// Interests may be typed in freely, so only plain words survive: no markup can reach a postcard.
export function santaInterests(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const tags: string[] = [];
  for (const raw of input) {
    const tag = interestWord(raw);
    if (tag && !tags.includes(tag)) tags.push(tag);
    if (tags.length === maxInterests) break;
  }
  return tags;
}

export function santaPublicProfile(profile: ReturnType<typeof santaProfile>) {
  if (!profile) return null;
  return {
    name: profile.name, tags: profile.tags,
    ...(profile.shareAge && profile.age ? {ageBand: profile.age} : {}),
  };
}

function knownPlace(place: unknown): place is number {
  return typeof place === "number" && Number.isInteger(place) && !!places[place];
}

export function santaGift(input: unknown) {
  if (!record(input) || typeof input.title !== "string") return null;
  const {mode, amount, image} = input;
  const title = input.title.trim();
  if (!title || title.length > 20 || typeof amount !== "number" ||
      !Number.isInteger(amount) || amount < 1 || amount > 9_999_999 ||
      typeof image !== "number" || !Number.isInteger(image) || !giftKinds[image]) return null;
  if (mode !== "digital" && mode !== "real") return null;
  return {mode, title, amount, image} as const;
}

export function treeGiftCard(input: unknown, place: number) {
  const gift = santaGift(input);
  if (!gift || gift.mode !== "real" || !knownPlace(place) || !record(input) || input.place !== place) return null;
  const {id, peer} = input;
  if (typeof id !== "string" || !id ||
      (peer !== null && (typeof peer !== "number" || !Number.isInteger(peer) || peer < 0))) return null;
  return {id, peer, place, mode: gift.mode, band: band(gift.amount)};
}

type GiftSummary = {mode: string; peer: number | null; band: string; place?: number};

export function canPlaceGift(mine: GiftSummary | null, place: number) {
  return mine?.mode === "real" && mine.peer === null && mine.place === undefined &&
    bands.includes(mine.band) && knownPlace(place);
}

export function canSendGift(mine: GiftSummary | null, other: GiftSummary | null) {
  return !!mine && !!other && mine.peer === null &&
    typeof other.peer === "number" && Number.isInteger(other.peer) && other.peer >= 0 &&
    (mine.mode === "real" || mine.mode === "digital") && mine.mode === other.mode &&
    bands.includes(mine.band) && mine.band === other.band;
}

// My gift must already sit at a tree, but not necessarily at the same one as the other gift.
export function canApplyAtTree(mine: GiftSummary | null, card: ReturnType<typeof treeGiftCard>) {
  return card?.mode === "real" && knownPlace(card.place) && knownPlace(mine?.place) && canSendGift(mine, card);
}

// The two sides confirm independently. An old "opened" flag never counts as receipt.
export function receivedGift(offer: unknown, side: number, product: unknown) {
  if (!record(offer) || !record(product) || (side !== 0 && side !== 1) ||
      (offer.status !== "agreed" && offer.status !== "done" && offer.status !== "issue") ||
      !Array.isArray(offer.received) || offer.received[side] !== true) return null;
  const id = side === 0 ? offer.theirs : offer.mine;
  if (typeof id !== "string" || !id || product.id !== id) return null;
  const gift = santaGift(product);
  if (!gift) return null;
  return {title:gift.title, image:gift.image, kind:giftKinds[gift.image]};
}

export function visitTimes(day: string, place: number, now?: number) {
  if (!knownPlace(place) || (day !== "today" && day !== "tomorrow")) return [];
  let after = demoClock;
  if (now !== undefined && day === "today") {
    const korea = new Date(now + 9 * 3600000);
    if (!Number.isFinite(korea.getTime())) return [];
    const clock = korea.toISOString().slice(11,16);
    if (clock > after) after = clock;
  }
  return Array.from({length:(places[place].closing - 10)*6}, (_,i) =>
    `${10 + Math.floor(i/6)}:${i%6}0`
  ).filter(time => day === "tomorrow" || time > after);
}

export function validVisit(input: unknown, now?: number): input is {day: string; start: string; end: string; place: number} {
  if (!record(input) || !knownPlace(input.place) || typeof input.day !== "string" ||
      typeof input.start !== "string" || typeof input.end !== "string") return false;
  const times = visitTimes(input.day, input.place, now);
  return input.start < input.end && times.includes(input.start) && times.includes(input.end);
}

// The shared tree API accepts today through day 30 in Korea.
export function spotVisitDates(now: number) {
  if (!Number.isFinite(now)) return [];
  const korea = now + 9 * 3600000;
  if (!Number.isFinite(new Date(korea + 30 * 86400000).getTime()) ||
      !Number.isFinite(new Date(korea).getTime())) return [];
  return Array.from({length:31}, (_,i) => new Date(korea + i * 86400000).toISOString().slice(0,10));
}

// A visit belongs to a placement at the open tree, never to the registered product.
export function santaPlacement(mine: GiftSummary | null, place: number, visit: unknown, now?: number) {
  if (!canPlaceGift(mine, place) || !record(visit) || visit.place !== place) return null;
  if (now !== undefined) {
    const {date, start, end} = visit;
    if (typeof date !== "string") return null;
    const offset = spotVisitDates(now).indexOf(date);
    if (offset < 0) return null;
    const slot = {day: offset === 0 ? "today" : "tomorrow", start, end, place};
    if (!validVisit(slot, now)) return null;
    return {...slot, day:offset > 1 ? date : slot.day, date};
  }
  if (!validVisit(visit)) return null;
  const {day, start, end} = visit;
  return {day, start, end, place};
}

export function bySharedInterests<T extends {peer: number | null}>(
  gifts: readonly T[], people: readonly unknown[], interests: readonly string[], related: Related = {},
): T[] {
  const weight = interestWeights(people.map(person => record(person) ? person.tags : null));
  function score(g: T) {
    const person = g.peer === null ? null : people[g.peer];
    return record(person) ? interestMatch(interests, person.tags, weight, related).score : 0;
  }
  return [...gifts].sort((a,b) => score(b) - score(a));
}

// Saved dates are absolute. A proposal described as "tomorrow" must not roll forward on reload.
export function proposalTimes(input: unknown, today: string, tomorrow: string) {
  if (!record(input) || !knownPlace(input.place)) return [];
  const {date,start,end,place} = input;
  const clock = /^(1[0-9]|2[0-3]):[0-5]0$/;
  if (typeof start !== "string" || typeof end !== "string" ||
      !clock.test(start) || !clock.test(end) || start >= end) return [];
  const day = date === today ? "today" : date === tomorrow ? "tomorrow" : "";
  return visitTimes(day,place).filter(time => time >= start && time <= end);
}

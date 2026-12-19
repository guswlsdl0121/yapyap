import { ageBands, genders, giftKinds, places, topics } from "../config/santa";
import { band, bands } from "./gift";

export { ageBands, genders, giftKinds, places, topics, band, bands };

function record(input: unknown): input is Record<string, unknown> {
  return input !== null && typeof input === "object";
}

export function santaProfile(input: unknown, id: string) {
  if (!record(input) || typeof input.name !== "string" || !id?.trim()) return null;
  const name = input.name.trim();
  if (!name || name.length > 8) return null;
  const age = typeof input.age === "string" && ageBands.includes(input.age) ? input.age : "";
  const gender = typeof input.gender === "string" && genders.includes(input.gender) ? input.gender : "";
  const tags = Array.isArray(input.tags) ? input.tags : [];
  return {
    id, name, age, gender, shareAge: !!age && input.shareAge === true,
    tags: topics.filter(tag => tags.includes(tag)),
  };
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
  const {mode, amount, image, place} = input;
  const title = input.title.trim();
  if (!title || title.length > 20 || typeof amount !== "number" ||
      !Number.isInteger(amount) || amount < 1 || amount > 9_999_999 ||
      typeof image !== "number" || !Number.isInteger(image) || !giftKinds[image]) return null;
  if (mode === "digital") return {mode, title, amount, image} as const;
  if (mode !== "real" || !knownPlace(place)) return null;
  return {mode, title, amount, image, place} as const;
}

export function treeGiftCard(input: unknown, place: number) {
  const gift = santaGift(input);
  if (!gift || gift.mode !== "real" || gift.place !== place || !record(input)) return null;
  const {id, peer} = input;
  if (typeof id !== "string" || !id ||
      (peer !== null && (typeof peer !== "number" || !Number.isInteger(peer) || peer < 0))) return null;
  return {
    id, peer, place, mode: gift.mode, title: gift.title, image: gift.image,
    kind: giftKinds[gift.image], band: band(gift.amount),
  };
}

type OwnGift = {mode: string; peer: number | null; band: string};

export function canApplyAtTree(mine: OwnGift | null, card: ReturnType<typeof treeGiftCard>) {
  return mine?.mode === "real" && mine.peer === null && card?.mode === "real" &&
    card.peer !== null && knownPlace(card.place) && bands.includes(mine.band) && mine.band === card.band;
}

// 관심사 추천에 쓰는 유사도. 실행 중 AI를 부르지 않고 세 가지 알려진 방법을 합친다.
// 1) 낱말: 한글을 자모로 풀어 2글자씩 묶은 뒤 Sørensen–Dice 계수를 잰다 (카페·홈카페, 까페·카페).
// 2) 뜻: 글자가 달라도 같은 묶음이면 약하게 잇는다 (커피·디저트).
// 3) 사람: 양방향 Monge–Elkan 평균에 IDF 가중치를 준다. 드문 관심사가 겹치면 더 크게 친다.
import { topicGroups } from "../config/santa";

const CHO = 19, JUNG = 21, JONG = 28, BASE = 0xac00;

// "카" → ["c15", "v0"]. 받침이 있으면 "t{n}"이 붙는다. 한글이 아니면 소문자 한 글자.
function jamo(text: string): string[] {
  const out: string[] = [];
  for (const char of text.toLowerCase().replace(/\s+/g, "")) {
    const code = char.charCodeAt(0) - BASE;
    if (code < 0 || code >= CHO * JUNG * JONG) { out.push(char); continue; }
    out.push(`c${Math.floor(code / (JUNG * JONG))}`, `v${Math.floor(code / JONG) % JUNG}`);
    if (code % JONG) out.push(`t${code % JONG}`);
  }
  return out;
}

function bigrams(text: string): string[] {
  const units = jamo(text);
  return units.slice(1).map((unit, i) => units[i] + unit);
}

/** 자모 2글자 묶음의 Sørensen–Dice 계수. 같은 묶음을 두 번 세지 않는다. 0~1 */
export function textSimilarity(a: string, b: string): number {
  const x = bigrams(a), y = bigrams(b);
  if (!x.length || !y.length) return 0;
  const rest = [...y];
  let common = 0;
  for (const gram of x) {
    const at = rest.indexOf(gram);
    if (at >= 0) { common++; rest.splice(at, 1); }
  }
  return (2 * common) / (x.length + y.length);
}

// 산책과 책(0.57)처럼 뜻이 다른 말을 잇지 않도록 0.6부터 닮았다고 본다.
const CLOSE = 0.6;
const GROUP = 0.4;
// 묶음에 그대로 있는 말이 먼저다. 없으면 글자가 가장 닮은 낱말의 묶음을 쓴다.
function groupOf(tag: string) {
  const exact = topicGroups.findIndex(group => group.includes(tag));
  if (exact >= 0) return exact;
  let best = -1, top = CLOSE;
  topicGroups.forEach((group, i) => {
    for (const word of group) {
      const closeness = textSimilarity(word, tag);
      if (closeness >= top) { top = closeness; best = i; }
    }
  });
  return best;
}

/** 같은 말 1, 글자가 닮으면 Dice 계수(0.6 이상일 때만), 같은 묶음이면 0.4 중 큰 값 */
export function interestSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const dice = textSimilarity(a, b);
  const group = groupOf(a);
  return Math.max(dice >= CLOSE ? dice : 0, group >= 0 && group === groupOf(b) ? GROUP : 0);
}

const clean = (tags: unknown) =>
  Array.isArray(tags) ? [...new Set(tags.filter((t): t is string => typeof t === "string" && !!t))] : [];

/** 여러 사람의 관심사에서 드문 말일수록 큰 가중치를 준다: ln((N+1)/(df+1)) + 1 */
export function interestWeights(community: readonly unknown[]): (tag: string) => number {
  const lists = community.map(clean);
  const df = new Map<string, number>();
  for (const tags of lists) for (const tag of tags) df.set(tag, (df.get(tag) ?? 0) + 1);
  return tag => Math.log((lists.length + 1) / ((df.get(tag) ?? 0) + 1)) + 1;
}

/**
 * 두 사람의 관심사 유사도. 한쪽의 관심사마다 상대 쪽에서 가장 가까운 말을 찾아 가중 평균을 내고(Monge–Elkan),
 * 양쪽에서 잰 값을 평균한다. score는 0~1, shared는 같은 말, similar는 같지는 않지만 이어지는 상대의 말.
 */
export function interestMatch(mine: readonly string[], theirs: unknown, weight: (tag: string) => number = () => 1) {
  const a = clean(mine), b = clean(theirs);
  if (!a.length || !b.length) return {score: 0, shared: [] as string[], similar: [] as string[]};
  const side = (from: string[], to: string[]) => {
    let total = 0, sum = 0;
    for (const tag of from) {
      const w = weight(tag);
      total += w;
      sum += w * Math.max(...to.map(other => interestSimilarity(tag, other)));
    }
    return sum / total;
  };
  const score = Math.round(((side(a, b) + side(b, a)) / 2) * 100) / 100;
  return {
    score,
    shared: b.filter(tag => a.includes(tag)),
    similar: b.filter(tag => !a.includes(tag) && a.some(own => interestSimilarity(own, tag) > 0)),
  };
}

import { z } from "zod";
import { ageBands, genders, places } from "./santa";
import { interestWord } from "./similarity";

const uuid = z.uuid();
const spot = z.string().trim().min(1).max(80);
const clock = z.iso.time({ precision: -1 });
const dateTime = z.iso.datetime({ offset: true });
const visit = { day: z.iso.date(), start: clock, end: clock };
const product = {
  title: z.string().trim().min(1).max(20),
  amount: z.number().int().min(1).max(9999999),
  kind: z.number().int().min(0).max(9).optional(),
};
const profile = z.strictObject({
  name: z.string().trim().min(1).max(8),
  tags: z.array(z.string().transform(v => interestWord(v)).pipe(z.string())).max(3)
    .transform(tags => [...new Set(tags)]).optional(),
  age: z.enum([...ageBands, ""]).optional(),
  gender: z.enum([...genders, ""]).optional(),
  shareAge: z.boolean().optional(),
});
const schedule = { spot: spot.optional(), start: dateTime, end: dateTime };
const point = {
  accuracy: z.number().min(0).max(1000000),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
};
const empty = z.strictObject({});
const nonempty = (v: object) => Object.keys(v).length > 0;
const creation = { ...product, requestId: uuid, draftId: uuid.optional() };
const placement = z.strictObject({
  x: z.number(), z: z.number(), model: z.enum(["01","02","03","04","07","08","09","10"]),
}).refine(p => Math.hypot(p.x,p.z) >= 0.54 - 1e-9 && Math.hypot(p.x,p.z) <= 1.68 + 1e-9);
const operations: Record<string, [string, z.ZodType?]> = {
  "POST users": ["register", profile],
  "GET users/me": ["me"],
  "PATCH users/me": ["profile", profile.partial().refine(nonempty)],
  "DELETE users/me": ["leave"],
  "GET users/:id": ["public"],
  "POST users/:id/block": ["block"],
  "DELETE users/:id/block": ["unblock"],
  "GET trees/counts": ["counts"],
  "POST gifts": ["gift.create", z.union([
    z.strictObject({ ...creation, mode: z.literal("real") }),
    z.strictObject({ ...creation, mode: z.literal("real"), spot, ...visit }),
    z.strictObject({ ...creation, mode: z.literal("digital") }),
  ])],
  "GET gifts/me": ["mine"],
  "GET gifts/digital": ["digital"],
  "GET gifts/received": ["received"],
  "PATCH gifts/:id": ["gift.edit", z.strictObject(product).partial().refine(nonempty)],
  "DELETE gifts/:id": ["gift.delete"],
  "PATCH gifts/:id/placement": ["placement", placement],
  "DELETE gifts/:id/placement": ["placement.delete"],
  "PATCH gifts/:id/visit": ["visit", z.strictObject({ spot: spot.optional(), ...visit, placement: placement.optional() })],
  "GET gifts/drafts": ["drafts"],
  "POST gifts/drafts": ["draft.save", z.strictObject({ ...product, ...visit, spot, id: uuid })
    .partial().extend({ mode: z.enum(["real","digital"]) })],
  "DELETE gifts/drafts/:id": ["draft.delete"],
  "POST exchanges": ["propose", z.strictObject({
    requestId: uuid, mine: uuid, theirs: uuid, spot: spot.optional(),
    lat: point.lat.optional(), lng: point.lng.optional(), accuracy: point.accuracy.optional(),
    start: dateTime.optional(), end: dateTime.optional(),
  }).refine(p => p.mine !== p.theirs && Boolean(p.start) === Boolean(p.end))],
  "GET exchanges": ["exchanges"],
  "GET exchanges/:id": ["exchange"],
  "POST exchanges/:id/accept": ["accept", z.strictObject({ meetingAt: dateTime.optional() })],
  "POST exchanges/:id/counter": ["counter", z.strictObject(schedule)],
  "POST exchanges/:id/reject": ["reject"],
  "POST exchanges/:id/withdraw": ["withdraw"],
  "POST exchanges/:id/cancel": ["cancel", z.strictObject({ decision: z.enum(["request","approve","decline","withdraw"]).optional() })],
  "POST exchanges/:id/confirm": ["confirm"],
  "POST exchanges/:id/code": ["meet.code"],
  "POST exchanges/:id/meet": ["meet.verify", z.strictObject({ code: z.string().regex(/^\d{4}$/) })],
  "POST exchanges/:id/delivery": ["delivery", z.strictObject({ address: z.union([z.literal(0),z.literal(1)]) })],
  "GET exchanges/:id/reveal": ["reveal"],
  "POST nearby/trees": ["nearby", z.strictObject({ ...point, spot: spot.optional() })],
  "POST nearby/arrive": ["arrive", z.strictObject({ ...point, spot, consent: z.literal(true) })],
  "POST nearby/leave": ["depart"],
  "POST reports": ["report", z.strictObject({
    userId: uuid.optional(), exchangeId: uuid.optional(), reason: z.string().trim().min(1).max(500),
  }).refine(r => Boolean(r.userId || r.exchangeId))],
  "GET notifications": ["notifications"],
  "PATCH notifications/:id": ["read"],
};

type Command = { op: string; target: string | null; data: Record<string, unknown> };
export function exchangeCommand(method: string, path: string[], body: unknown): Command | 400 | 404 | 405 {
  if (path[0] === "trees" && path.length === 2 && path[1] !== "counts") {
    if (method !== "GET") return 405;
    const name = /^\d+$/.test(path[1]) ? places[Number(path[1])]?.name : path[1];
    return spot.safeParse(name).success ? { op: "tree", target: null, data: { spot: name } } : 404;
  }
  let target: string | null = null;
  const normalized = path.map(part => {
    if (!uuid.safeParse(part).success) return part;
    target = part;
    return ":id";
  }).join("/");
  if (path.includes(":id")) return 404;
  const spec = operations[method+" "+normalized];
  if (!spec) return Object.keys(operations).some(k => k.split(" ")[1] === normalized) ? 405 : 404;
  const [op, schema = empty] = spec;
  const parsed = schema.safeParse(body);
  if (!parsed.success) return 400;
  const data = parsed.data as Record<string, unknown>;
  if (typeof data.start === "string" && typeof data.end === "string" &&
    (data.day ? data.start >= data.end : Date.parse(data.start) >= Date.parse(data.end))) return 400;
  return { op, target, data };
}

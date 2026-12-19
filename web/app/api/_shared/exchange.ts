import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { exchangeCommand } from "@/src/domain/exchange-api";

const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const fail = (status: number) => NextResponse.json({ error: status }, { status, headers });
const cookie = "tree_guest";
const valid = (key?: string) => key && /^[a-f0-9]{64}$/.test(key) ? key : null;
const writes = new Set(["POST","PATCH","DELETE"]);

function session(req: NextRequest) {
  return valid(req.cookies.get(cookie)?.value);
}

async function bodyOf(req: NextRequest) {
  if (!writes.has(req.method)) return {};
  const origin = req.headers.get("origin");
  if ((origin && URL.parse(origin)?.host !== req.headers.get("host")) ||
      req.headers.get("sec-fetch-site") === "cross-site") return null;
  if (!req.body && !req.headers.get("content-length")) return origin ? {} : null;
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") return null;
  if (Number(req.headers.get("content-length")) > 16384) return null;
  const text = await req.text();
  if (text.length > 16384) return null;
  try { return JSON.parse(text || "{}"); } catch { return null; }
}

async function rpc(token: string, op: string, target: string | null, data: object, signal?: AbortSignal) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return fail(503);
  const timeout = AbortSignal.timeout(8000);
  try {
    const res = await fetch(new URL("/rest/v1/rpc/santa_api",url), {
      method: "POST", headers: { apikey:key, "Content-Type":"application/json" },
      body: JSON.stringify({ p_token:token,p_op:op,p_target:target,p_data:data }),
      cache:"no-store", redirect:"error", signal:signal ? AbortSignal.any([timeout,signal]) : timeout,
    });
    if (!res.ok) {
      const {code} = await res.json().catch(()=>({}));
      if (code === "PT403") return fail(403);
      if (code === "PT404") return fail(404);
      if (code === "PT401") return fail(401);
      if (["PT409","23505","23503","40P01"].includes(code)) return fail(409);
      if (code === "PT400" || /^(22|23)/.test(code || "")) return fail(400);
      return fail(503);
    }
    return NextResponse.json(await res.json(),{headers});
  } catch { return fail(503); }
}

function setSession(req: NextRequest, res: NextResponse, token: string) {
  const flags = {httpOnly:true,secure:req.nextUrl.protocol==="https:",sameSite:"lax" as const};
  res.cookies.set(cookie,token,{...flags,path:"/api",maxAge:token ? 15552000 : 0});
  return res;
}

export async function handle(req: NextRequest) {
  const path = req.nextUrl.pathname.slice(5).split("/").filter(Boolean);
  try { path.forEach((x,i)=>{ path[i]=decodeURIComponent(x); }); } catch { return fail(400); }
  const body = await bodyOf(req);
  if (body === null) return fail(400);
  const cmd = exchangeCommand(req.method,path,body);
  if (typeof cmd === "number") return fail(cmd);
  const token = session(req) || randomBytes(32).toString("hex");
  const response = await rpc(token,cmd.op,cmd.target,cmd.data);
  if (!response.ok) return response;
  if (cmd.op === "leave") return setSession(req,response,"");
  if (cmd.op === "register") return setSession(req,response,token);
  return response;
}

export async function stream(req: NextRequest) {
  const token=session(req);
  if (!token) return fail(401);
  const spot=req.nextUrl.searchParams.get("spot");
  if (spot && spot.length>80) return fail(400);
  const stop=new AbortController();
  const signal=AbortSignal.any([req.signal,stop.signal]);
  const encoder=new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let last=req.headers.get("last-event-id");
      try {
        for (let i=0;i<8 && !signal.aborted;i++) {
          const result=await rpc(token,"changes",null,{spot},signal);
          if (!result.ok || signal.aborted) break;
          const {revision}=await result.json();
          const message=revision===last ? ": keepalive" : "id: "+revision+"\ndata: "+JSON.stringify({revision});
          controller.enqueue(encoder.encode(message+"\n\n"));
          last=revision;
          await new Promise<void>(resolve=>setTimeout(resolve,2500));
        }
      } finally { if (!stop.signal.aborted) controller.close(); }
    },
    cancel() { stop.abort(); },
  });
  return new Response(stream,{headers:{...headers,"Content-Type":"text/event-stream","X-Accel-Buffering":"no"}});
}

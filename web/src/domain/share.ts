// 결과를 서버 저장 없이 URL로 공유하기 위한 인코딩. 깨진/조작된 링크는 null.
import type { ZodType } from "zod";

function toBase64Url(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeShare(data: unknown): string {
  return toBase64Url(JSON.stringify(data));
}

export function decodeShare<T>(token: string | null | undefined, schema: ZodType<T>): T | null {
  if (!token) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(fromBase64Url(token)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

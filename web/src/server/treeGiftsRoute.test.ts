import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, PATCH, POST } from "@/app/api/tree-gifts/route";

const token = "a".repeat(64);
const spot = "제주 탐라광장";
const id = "6f0c1f9e-0000-4000-8000-000000000001";
const gift = {
  requestId: "6f0c1f9e-0000-4000-8000-000000000002", title: "목도리", amount: 15000,
  name: "산타", tags: ["커피"], day: "2026-12-24", start: "18:00", end: "20:00",
};
const placement = { x: 0, z: 0.54, model: "09", order: 0 };
const path = "https://localhost/api/tree-gifts";
const rpc = vi.fn<typeof fetch>();
function write(method: "POST" | "PATCH", body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(path, {
    method, body: JSON.stringify(body),
    headers: {
      host: "localhost", origin: "https://localhost", cookie: `tree_guest=${token}`,
      "content-type": "application/json; charset=utf-8", ...headers,
    },
  });
}

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://db.example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
  vi.stubGlobal("fetch", rpc);
  rpc.mockReset().mockResolvedValue(Response.json([]));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("/api/tree-gifts", () => {
  it("처음 놓을 때 포장과 위치를 선물에 포함한다", async () => {
    const item = { ...gift, placement };
    const result = await POST(write("POST", { spot, gift: item }));
    expect(result.status).toBe(200);
    expect(JSON.parse(rpc.mock.calls[0][1]?.body as string)).toEqual({
      p_spot: spot, p_token: token, p_gift: item,
    });
  });

  it("포장 정보가 없는 이전 버전의 배치도 받는다", async () => {
    expect((await POST(write("POST", { spot, gift }))).status).toBe(200);
  });

  it("다른 사용자가 조회해도 서버의 포장 번호와 위치가 유지된다", async () => {
    const gifts = [{ id, spot, mine: false, ...placement }];
    rpc.mockResolvedValueOnce(Response.json(gifts));
    const result = await GET(new NextRequest(path + "?spot=" + encodeURIComponent(spot)));
    expect(await result.json()).toEqual({ gifts });
    expect(result.headers.get("cache-control")).toBe("private, no-store");
  });

  it("재배치할 때는 기존 선물 ID와 새 배치만 보낸다", async () => {
    const moved = { id, placement: { x: -1.68, z: 0, model: "10", order: 1 } };
    const result = await PATCH(write("PATCH", { spot, ...moved }));
    expect(result.status).toBe(200);
    expect(JSON.parse(rpc.mock.calls[0][1]?.body as string)).toEqual({
      p_spot: spot, p_token: token, p_gift: moved,
    });
  });

  it.each([
    { model: "05" }, { model: 9 }, { x: 1.69 }, { z: 0.53 }, { z: null },
    { order: -1 }, { order: 0.5 }, { order: Number.MAX_SAFE_INTEGER + 1 },
  ])("잘못된 배치는 등록과 수정 모두 거절한다 %j", async (invalid) => {
    const bad = { ...placement, ...invalid };
    expect((await POST(write("POST", { spot, gift: { ...gift, placement: bad } }))).status).toBe(400);
    expect((await PATCH(write("PATCH", { spot, id, placement: bad }))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("재배치에는 올바른 선물 ID와 배치가 필수이며 상품 정보는 변경할 수 없다", async () => {
    for (const body of [{ spot, id }, { spot, id: "bad", placement }, { spot, id, placement, amount: 1 }]) {
      expect((await PATCH(write("PATCH", body))).status).toBe(400);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    [{ cookie: "" }, 401], [{ origin: "https://other.test" }, 403],
    [{ origin: "http://localhost" }, 403], [{ "content-type": "text/plain" }, 403],
  ] as const)("등록과 수정 모두 세션 및 요청 출처를 검사한다 %j", async (headers, status) => {
    expect((await POST(write("POST", { spot, gift }, headers))).status).toBe(status);
    expect((await PATCH(write("PATCH", { spot, id, placement }, headers))).status).toBe(status);
    expect(rpc).not.toHaveBeenCalled();
  });
});

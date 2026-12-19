import { expect, test } from "@playwright/test";
import { keepFailureShot } from "./helpers";

test.afterEach(async ({ page }, info) => keepFailureShot(page, info));

test.describe("처음 온 방문자", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("F-17 첫 진입은 소개 페이지로 넘어가고, 거기서 들어가면 서비스가 열린다", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/landing$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("혼자인 크리스마스");
    await page.getByRole("link", { name: "지금 산타 되어 보기" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "산타 프로필 만들기" })).toBeVisible();
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
  });
});

test("F-17 랜딩 페이지에서 데모로 들어간다", async ({ page }) => {
  const response = await page.goto("/landing");
  expect(response?.status()).toBe(200);
  await expect(page.locator("header a", { hasText: "데모 열기" })).toHaveAttribute("href", "/");
  await page.getByRole("link", { name: "지금 산타 되어 보기" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "산타 프로필 만들기" })).toBeVisible();
});

test("F-18 관심사 연관어 API: 아이폰 → 애플", async ({ request }) => {
  const res = await request.post("/api/interests", { data: { tags: ["아이폰"] } });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.source).toBe("ai");
  expect(body.related["아이폰"]).toContain("애플");
});

test("F-18 읽기 API가 응답한다 (DB 없으면 503)", async ({ request }) => {
  const me = await request.get("/api/users/me/interests");
  expect(me.status()).toBe(200);
  expect(await me.json()).toMatchObject({ tags: [], stored: false });

  const map = await request.get("/api/live-map");
  expect(map.status()).toBe(200);
  expect((await map.json()).spots.length).toBeGreaterThan(0);

  // DB-backed reads: 200 with a list when Supabase is configured, otherwise 503 and the page falls back.
  const spot = encodeURIComponent((await map.json()).spots[0].name);
  const db = [
    ["/api/tree-gifts", "gifts"],
    [`/api/trees/${spot}/recommendations`, "recommendations"],
    [`/api/recommendations?spots=${spot}`, "recommendations"],
  ] as const;
  for (const [path, key] of db) {
    const res = await request.get(path);
    test.info().annotations.push({ type: "db", description: `${path} → ${res.status()}` });
    expect([200, 503]).toContain(res.status());
    if (res.status() === 200) expect(Array.isArray((await res.json())[key])).toBe(true);
  }
});

// Read-only checks against the shared production database. Runs only with E2E_PROD=1.
// Never register gifts or send proposals here: those write to the shared DB.
import { expect, test } from "@playwright/test";
import { createProfile, goHash, keepFailureShot, rowsText, showTreeList, tier } from "./helpers";

test.afterEach(async ({ page }, info) => keepFailureShot(page, info));

test("P-F-01 운영: 첫 화면과 프로필 생성(브라우저 저장만)", async ({ page }) => {
  await createProfile(page, "검사산타", ["커피"]);
  await expect(page).toHaveURL(/#map$/);
  await page.reload();
  await goHash(page, "#inbox");
  await expect(page.locator(".santa-pass strong")).toContainText("검사산타");
  // Supabase가 있으면 '트리에 놓은 선물' 조회가 실패 문구를 띄우지 않는다.
  await expect(page.locator(".locker")).not.toContainText("트리에 놓은 선물을 불러오지 못했어요.");
});

test("P-F-07 운영: 대면 지도가 열린다", async ({ page }) => {
  await createProfile(page);
  const pins = page.locator(".tree-pin");
  const google = page.locator(".google-view iframe");
  await expect(pins.first().or(google)).toBeVisible({ timeout: 20_000 });
  // The iframe shows first; without a key it reports back and the demo map replaces it.
  const demoMap = await pins.first().waitFor({ timeout: 8_000 }).then(() => true, () => false);
  if (!demoMap) await expect(google).toBeVisible();
  test.info().annotations.push({ type: "map", description: demoMap ? "연남동 시연 지도" : "Google 지도 iframe" });
});

test("P-F-07 운영: 장소 목록의 전국 명소가 서버 선물 목록과 함께 열린다", async ({ page }) => {
  await createProfile(page);
  await page.locator(".location-dock [data-do=placeList]").click();
  const rows = page.locator("#panel .location-list > button.row");
  const national = (await rows.nth(3).locator("strong").textContent())!.trim();
  await rows.nth(3).click();
  await expect(page.locator(".tree-heading h1")).toHaveText(national, { timeout: 20_000 });
  await expect(page.locator(".tree-place")).toContainText("트리에 선물 놓기");
  await expect(page.locator("#screen")).not.toContainText(/선물 다시 불러오기|트리를 열 수 없어요|이 트리를 찾지 못했어요/);
});

test("P-F-09 운영: 시연 트리 목록 관심사 정렬", async ({ page }) => {
  await createProfile(page, "검사산타", ["커피"]);
  const rows = await showTreeList(page, 0);
  const labels = await rowsText(rows, ".tree-interest");
  expect(labels.length).toBeGreaterThan(0);
  expect(labels.map(tier)).toEqual([...labels.map(tier)].sort((a, b) => b - a));
});

test("P-F-03 운영: 아이폰 → 애플 산타가 비대면 목록 맨 위", async ({ page }) => {
  await createProfile(page, "검사산타", [], ["아이폰"]);
  await goHash(page, "#exchange");
  await page.locator("[data-do=digitalList]").click();
  const first = page.locator("#panel .digital-list > button").first();
  await expect(first).toContainText("빙수");
  await expect(first.locator(".digital-interests b")).toHaveText("비슷한 관심사 1개");
});

test("P-F-17 운영: /landing이 열리고 데모로 연결", async ({ page }) => {
  const response = await page.goto("/landing");
  expect(response?.status()).toBe(200);
  await expect(page.locator("header a", { hasText: "데모 열기" })).toHaveAttribute("href", "/");
  await page.getByRole("link", { name: "지금 산타 되어 보기" }).click();
  await expect(page.getByRole("heading", { name: "산타 프로필 만들기" })).toBeVisible();
});

test("P-F-18 운영: GET API가 200으로 응답", async ({ request }) => {
  // Use a venue the DB knows; the 연남동 demo trees exist only in the browser.
  const venue = (await (await request.get("/api/live-map")).json()).spots[0].name as string;
  const spot = encodeURIComponent(venue);
  const checks = [
    ["/api/health", "ok"],
    ["/api/tree-gifts", "gifts"],
    ["/api/users/me/interests", "tags"],
    ["/api/live-map", "spots"],
    [`/api/trees/${spot}/recommendations`, "recommendations"],
    [`/api/recommendations?spots=${spot}`, "recommendations"],
  ] as const;
  for (const [path, key] of checks) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(await res.json(), path).toHaveProperty(key);
  }
  const health = await (await request.get("/api/health")).json();
  test.info().annotations.push({ type: "revision", description: String(health.revision) });
});

test("P-F-18 운영: DB에 없는 명소 이름으로 조회하면 503", async ({ request }) => {
  // Observed behavior, recorded for the report. A client error status (400/404) would describe it better.
  const res = await request.get("/api/tree-gifts?spot=" + encodeURIComponent("없는 명소 이름"));
  test.info().annotations.push({ type: "unknown-spot", description: String(res.status()) });
  expect(res.status()).toBe(503);
});

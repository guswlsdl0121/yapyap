import { expect, test } from "@playwright/test";
import {
  createProfile, goHash, openWelcome, keepFailureShot, panel, placeGift, registerGift, rowsText, sheetTitle, showTreeList, tier, treeHeadingCount,
} from "./helpers";

test.afterEach(async ({ page }, info) => keepFailureShot(page, info));

test("F-07 대면 교환 지도와 장소 목록 검색", async ({ page }) => {
  await createProfile(page);
  // Without a Google key the page falls back to the 연남동 demo map with 3 trees.
  const pins = page.locator(".tree-pin");
  const google = page.locator(".google-view iframe");
  await expect(pins.first().or(google)).toBeVisible({ timeout: 20_000 });
  // The iframe shows first; without a key it reports back and the demo map replaces it.
  const demoMap = await pins.first().waitFor({ timeout: 8_000 }).then(() => true, () => false);
  if (!demoMap) await expect(google).toBeVisible();
  test.info().annotations.push({ type: "map", description: demoMap ? "연남동 시연 지도" : "Google 지도 iframe" });

  await page.locator(".location-dock [data-do=placeList]").click();
  await expect(sheetTitle(page)).toHaveText("교환 장소 고르기");
  const rows = panel(page).locator(".location-list > button.row");
  expect(await rows.count()).toBeGreaterThan(3);
  await panel(page).locator("#tree-search").fill("경의선");
  await expect(rows).toHaveCount(1);
  await rows.first().click();
  await expect(page).toHaveURL(/#tree-1$/);
  await expect(page.locator(".tree-heading h1")).toHaveText("경의선숲길 트리");
  await expect(page.locator(".tree-place[data-do=chooseTreeGift]")).toBeVisible();

  // 전국 명소 하나도 열린다 (로컬은 DB 없이 브라우저 시연으로 연다).
  await goHash(page, "#map");
  await page.locator(".location-dock [data-do=placeList]").click();
  const national = (await rows.nth(3).locator("strong").textContent())!.trim();
  await rows.nth(3).click();
  await expect(page.locator(".tree-heading h1")).toHaveText(national, { timeout: 20_000 });
  await expect(page.locator(".tree-place")).toBeVisible();
});

test("F-08 트리에 선물 놓기: 방문 시간을 고르고 놓으면 트리와 내 선물에 반영", async ({ page }) => {
  await createProfile(page);
  await goHash(page, "#tree-0");
  await page.locator(".tree-place[data-do=chooseTreeGift]").click();
  await expect(panel(page)).toContainText("지금 놓을 수 있는 선물이 없어요.");
  await page.keyboard.press("Escape");

  await registerGift(page, { method: "대면 교환", title: "겨울 머그", amount: 12000, kind: "머그컵" });
  await showTreeList(page, 0);
  const before = Number((await treeHeadingCount(page).textContent())!.replace("개", ""));

  // 방문 시간 후보: 시연 시각 17:50 이후, 별빛광장 마감 22시 전.
  await page.locator(".tree-place[data-do=chooseTreeGift]").click();
  await panel(page).locator("[data-do=putGift]", { hasText: "겨울 머그" }).click();
  await expect(sheetTitle(page)).toHaveText("언제 트리에 오시나요?");
  await expect(panel(page).locator("#day option")).toHaveText(["오늘", "내일"]);
  await expect(panel(page).locator("#start option").first()).toHaveText("18:00");
  await expect(panel(page).locator("#end option").last()).toHaveText("21:50");
  await page.keyboard.press("Escape");

  const path = await placeGift(page, 0, "겨울 머그");
  test.info().annotations.push({ type: "placement", description: path === "3d" ? "3D 트리에서 '여기에 놓기'" : "3D 실패 → 기본 위치에 놓기" });
  await showTreeList(page, 0);
  await expect(treeHeadingCount(page)).toHaveText(before + 1 + "개");
  await expect(page.locator(".tree-list > button.row").first()).toContainText("내 선물");
  await expect(page.locator(".tree-list > button.row").first()).toContainText("겨울 머그");

  await goHash(page, "#inbox");
  await expect(page.locator(".locker button.row", { hasText: "겨울 머그" })).toContainText("별빛광장 크리스마스트리 · 12,000원");
});

test("F-09 트리 목록: 관심사 비슷한 순, 공통/비슷한 관심사 표시, 상품 정보 비공개", async ({ page }) => {
  await createProfile(page, "눈사람", ["커피"]);
  const rows = await showTreeList(page, 0);
  await expect(page.locator(".tree-heading")).toContainText("관심사 비슷한 순");
  const names = await rowsText(rows, "strong");
  const labels = await rowsText(rows, ".tree-interest");
  expect(labels.map(tier)).toEqual([...labels.map(tier)].sort((a, b) => b - a));
  expect(names.slice(0, 2).sort()).toEqual(["별님의 비밀 선물", "소복이님의 비밀 선물"]);
  expect(labels.slice(0, 2)).toEqual(["공통 관심사 1개", "공통 관심사 1개"]);
  expect(labels.slice(2).every(l => l === "공통 관심사 0개")).toBe(true);
  // T-02: 가격대와 방문 시간은 보이고 상품명은 보이지 않는다.
  await expect(rows.first().locator(".price-label")).toBeVisible();
  await expect(rows.first().locator(".visit-slot")).toBeVisible();
  for (const product of ["눈꽃 머그컵", "크리스마스 케이크", "포켓 필름 카메라"]) {
    await expect(page.locator(".tree-list")).not.toContainText(product);
  }
});

test("F-09 트리 목록: AI 연관어 응답이 늦게 와도 목록 보기가 유지된다", async ({ page }) => {
  // A slow /api/interests answer (first visit) arrives while the user already reads a tree list.
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/interests", async route => { await gate; await route.continue(); });
  await openWelcome(page);
  await page.locator("input[name=nickname]").fill("눈사람");
  await page.locator("#topic-chips label", { hasText: "커피" }).click();
  await page.getByRole("button", { name: "사용자 생성하기" }).click();
  await showTreeList(page, 0);
  const answered = page.waitForResponse(r => r.url().endsWith("/api/interests"));
  release();
  await answered;
  await page.waitForTimeout(500);
  await expect(page.locator(".tree-list")).toBeVisible();
  await expect(page.locator("[data-do=treeView][data-value=list]")).toHaveAttribute("aria-pressed", "true");
});

test("F-09 트리 목록: 같은 말이 없어도 결이 비슷하면 '비슷한 관심사'", async ({ page }) => {
  await createProfile(page, "눈사람", [], ["카페"]);
  const rows = await showTreeList(page, 0);
  const labels = await rowsText(rows, ".tree-interest");
  expect(labels.some(l => l.startsWith("비슷한 관심사"))).toBe(true);
  expect(labels.map(tier)).toEqual([...labels.map(tier)].sort((a, b) => b - a));
});

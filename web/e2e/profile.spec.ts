import { expect, test } from "@playwright/test";
import { createProfile, goHash, keepFailureShot, notice, openWelcome, panel, rowsText, showTreeList, tier } from "./helpers";

test.afterEach(async ({ page }, info) => keepFailureShot(page, info));

test("F-01 첫 방문 프로필 생성: 닉네임 필수, 재방문 시 유지", async ({ page }) => {
  await openWelcome(page);
  const nickname = page.locator("input[name=nickname]");
  await page.getByRole("button", { name: "사용자 생성하기" }).click();
  // Empty nickname: the browser blocks the submit and the profile screen stays.
  expect(await nickname.evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);
  await expect(page.getByRole("heading", { name: "산타 프로필 만들기" })).toBeVisible();

  await nickname.fill("   ");
  await page.getByRole("button", { name: "사용자 생성하기" }).click();
  await expect(notice(page)).toHaveText("닉네임을 1~8자로 입력해 주세요.");
  await expect(page.getByRole("heading", { name: "산타 프로필 만들기" })).toBeVisible();

  await nickname.fill("눈사람");
  await page.getByRole("button", { name: "사용자 생성하기" }).click();
  await expect(page).toHaveURL(/#map$/);
  await expect(page.getByRole("link", { name: "대면 교환", exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "산타 프로필 만들기" })).toHaveCount(0);
  await goHash(page, "#inbox");
  await expect(page.locator(".santa-pass strong")).toContainText("눈사람");
});

test("F-02 관심사: 기본 8개 칩, 직접 입력, 최대 3개", async ({ page }) => {
  await openWelcome(page);
  const chips = page.locator("#topic-chips label");
  await expect(chips).toHaveText(["커피", "독서", "디저트", "여행", "사진", "산책", "캠핑", "패션"]);
  for (const tag of ["커피", "독서", "디저트"]) await chips.filter({ hasText: tag }).click();
  await expect(page.locator("#topic-count")).toHaveText("3 / 3");

  await chips.filter({ hasText: "여행" }).click();
  await expect(notice(page)).toHaveText("관심사는 최대 3개까지 고를 수 있어요.");
  await expect(page.locator("#topic-count")).toHaveText("3 / 3");
  await expect(chips.filter({ hasText: "여행" }).locator("input")).not.toBeChecked();

  await page.locator("#topic-input").fill("아이폰");
  await page.locator("#topic-add").click();
  await expect(notice(page)).toHaveText("관심사는 최대 3개까지 고를 수 있어요.");

  await chips.filter({ hasText: "디저트" }).click();
  await page.locator("#topic-input").fill("#아이폰");
  await page.locator("#topic-add").click();
  await expect(chips.filter({ hasText: "아이폰" }).locator("input")).toBeChecked();
  await expect(page.locator("#topic-count")).toHaveText("3 / 3");

  await page.locator("input[name=nickname]").fill("눈사람");
  await page.getByRole("button", { name: "사용자 생성하기" }).click();
  await goHash(page, "#inbox");
  await expect(page.locator(".santa-pass small").first()).toHaveText("#커피 #독서 #아이폰");
});

test("F-03 AI 관심사 연결: 아이폰을 적으면 '애플' 산타가 올라온다", async ({ page }) => {
  await createProfile(page, "눈사람", [], ["아이폰"]);
  // 비대면 목록: 빙수(애플·여행·홈카페)가 맨 위, "비슷한 관심사"로 표시.
  await goHash(page, "#exchange");
  await page.locator("[data-do=digitalList]").click();
  const rows = panel(page).locator(".digital-list > button");
  await expect(rows.first()).toContainText("빙수");
  await expect(rows.first().locator(".digital-interests b")).toHaveText("비슷한 관심사 1개");
  await page.keyboard.press("Escape");

  // 대면 트리(경의선숲길)의 목록에서도 빙수가 맨 위.
  const treeRows = await showTreeList(page, 1);
  const names = await rowsText(treeRows, "strong");
  const labels = await rowsText(treeRows, ".tree-interest");
  expect(names[0]).toContain("빙수");
  expect(labels[0]).toBe("비슷한 관심사 1개");
  expect(labels.slice(1).every(l => tier(l) === 0)).toBe(true);
});

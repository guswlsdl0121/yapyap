import { expect, test } from "@playwright/test";
import { createProfile, goHash, keepFailureShot, panel, registerGift, sheetTitle, tier } from "./helpers";

test.afterEach(async ({ page }, info) => keepFailureShot(page, info));

test("F-14 비대면 교환: 둘러보기 → 신청 → 수락 → 배송지 → 수령 확인", async ({ page }) => {
  await createProfile(page, "눈사람", ["커피"]);
  await registerGift(page, { method: "비대면 교환", title: "버터 쿠키", amount: 15000, kind: "쿠키" });
  await registerGift(page, { method: "비대면 교환", title: "필름 앨범", amount: 25000, kind: "카메라" });
  await goHash(page, "#exchange");
  await expect(page.locator(".digital-top h1")).toContainText("비대면 교환");
  await expect(page.locator(".digital-top h1 small")).toHaveText("1 / 6");
  await expect(page.locator(".digital-person")).toContainText(/별|소복이/);
  // 엽서와 상자는 보이고 상품명은 보이지 않는다.
  await expect(page.locator(".digital-message")).toBeVisible();
  await expect(page.locator(".digital-browser")).not.toContainText(/눈꽃 머그컵|딸기 생크림 케이크/);

  await page.locator("[data-do=digitalMove][data-value='1']").click();
  await expect(page.locator(".digital-top h1 small")).toHaveText("2 / 6");
  await page.locator("[data-do=digitalMove][data-value='-1']").click();
  await expect(page.locator(".digital-top h1 small")).toHaveText("1 / 6");

  await page.locator("[data-do=digitalApply]").click();
  await expect(sheetTitle(page)).toHaveText("교환할 내 선물");
  const choices = panel(page).locator("[data-do=digitalPair]");
  await expect(choices).toHaveCount(1);
  await expect(choices).toContainText("버터 쿠키");
  await choices.click();
  await expect(sheetTitle(page)).toHaveText("디지털 선물 교환");
  await panel(page).getByRole("button", { name: "교환 제안 보내기" }).click();
  await expect(sheetTitle(page)).toHaveText("교환 제안이 도착했어요");
  await panel(page).getByRole("button", { name: "교환 수락하기" }).click();
  await expect(sheetTitle(page)).toHaveText("선물 교환이 확정됐어요!", { timeout: 15_000 });
  const card = panel(page).locator(".unwrap-card");
  await expect(card).toContainText("1만 원대 비밀 선물");

  await panel(page).getByRole("button", { name: "배송지 입력하기" }).click();
  await expect(sheetTitle(page)).toHaveText("비대면 선물 수령");
  await panel(page).locator("#address").selectOption({ index: 1 });
  await panel(page).getByRole("button", { name: "배송지 입력 완료" }).click();
  await panel(page).locator("[data-do=confirm]").click();
  await expect(card).not.toContainText("비밀 선물", { timeout: 15_000 });
  await expect(panel(page).locator(".gift-meta")).toContainText("예시 배송지 · 서울 마포구 산타로 24, 202호");
});

test("F-14 비대면 교환: 같은 가격대 선물이 없으면 고를 수 없다", async ({ page }) => {
  await createProfile(page);
  await registerGift(page, { method: "비대면 교환", title: "필름 앨범", amount: 25000, kind: "카메라" });
  await goHash(page, "#exchange");
  await expect(page.locator(".price-label").first()).toHaveText("1만 원대");
  await page.locator("[data-do=digitalApply]").click();
  await expect(panel(page).locator("[data-do=digitalPair]")).toHaveCount(0);
  await expect(panel(page)).toContainText("‘내 선물’에서 같은 가격대의 비대면 선물을 먼저 준비해 주세요.");
});

test("F-15 비대면 둘러보기: 관심사 비슷한 산타부터", async ({ page }) => {
  await createProfile(page, "눈사람", ["커피"]);
  await goHash(page, "#exchange");
  await page.locator("[data-do=digitalList]").click();
  await expect(panel(page)).toContainText("관심사가 비슷한 산타부터 보여 드려요.");
  const rows = panel(page).locator(".digital-list > button");
  await expect(rows).toHaveCount(6);
  const labels = (await rows.locator(".digital-interests b").allTextContents()).map(s => s.trim());
  const names = (await rows.locator("strong").allTextContents()).map(s => s.split(" · ")[0].trim());
  expect(labels.map(tier)).toEqual([...labels.map(tier)].sort((a, b) => b - a));
  expect(names.slice(0, 2).sort()).toEqual(["별", "소복이"]);
  expect(labels.slice(0, 2)).toEqual(["공통 관심사 1개", "공통 관심사 1개"]);
  // 0점인 상대도 목록에 남는다.
  expect(names).toContain("루돌프");

  await rows.nth(5).click();
  await expect(page.locator(".digital-top h1 small")).toHaveText("6 / 6");
  await expect(page.locator("[data-do=digitalMove][data-value='1']")).toBeDisabled();
});

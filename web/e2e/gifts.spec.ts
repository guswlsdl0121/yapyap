import { expect, test } from "@playwright/test";
import {
  agreedFaceToFace, createProfile, goHash, keepFailureShot, notice, openRegister, panel, registerGift, showTreeList, treeHeadingCount,
} from "./helpers";

test.afterEach(async ({ page }, info) => keepFailureShot(page, info));

const preparedTab = (page: import("@playwright/test").Page) => page.locator("[data-do=giftTab][data-value=prepared]");

test("F-04 대면 선물 등록: 처음엔 0개, 등록 후 '배치 전'으로 보이고 트리에는 아직 없다", async ({ page }) => {
  await createProfile(page);
  const before = await showTreeList(page, 0);
  const countBefore = await before.count();

  await goHash(page, "#inbox");
  await expect(preparedTab(page)).toContainText("0");
  await expect(page.getByText("선물을 등록한 뒤 교환을 시작해 보세요.")).toBeVisible();

  await openRegister(page);
  const kinds = panel(page).locator(".art-select label span:not(.thumbnail)");
  const shown = await kinds.allTextContents();
  for (const kind of ["커피", "머그컵", "머플러", "캔들", "쿠키", "카메라", "라떼", "케이크", "티켓"]) expect(shown).toContain(kind);
  await page.keyboard.press("Escape");

  await registerGift(page, { method: "대면 교환", title: "겨울 머그", amount: 12000, kind: "머그컵" });
  await expect(preparedTab(page)).toContainText("1");
  await expect(page.locator(".locker button.row", { hasText: "겨울 머그" })).toContainText("대면 교환 · 배치 전 · 12,000원");

  const after = await showTreeList(page, 0);
  await expect(after).toHaveCount(countBefore);
  await expect(page.locator(".tree-list")).not.toContainText("겨울 머그");
  await expect(treeHeadingCount(page)).toHaveText(countBefore + "개");
});

test("F-05 비대면 선물 등록", async ({ page }) => {
  await createProfile(page);
  await registerGift(page, { method: "비대면 교환", title: "버터 쿠키", amount: 15000, kind: "쿠키" });
  await expect(page.locator(".locker button.row", { hasText: "버터 쿠키" })).toContainText("비대면 교환 · 15,000원");
  await page.locator(".locker button.row", { hasText: "버터 쿠키" }).click();
  await expect(panel(page)).toContainText("쿠키 · 15,000원 · 비대면 교환");
});

test("F-06 임시 저장 후 이어서 등록", async ({ page }) => {
  await createProfile(page);
  await openRegister(page);
  const form = page.locator("#new-gift");
  await form.locator("input[name=title]").fill("초코 쿠키");
  await form.getByRole("button", { name: "임시 저장" }).click();
  await expect(notice(page)).toHaveText("임시 저장했어요.");
  const draft = page.locator(".locker section", { hasText: "임시 저장" }).locator("button.row");
  await expect(draft).toContainText("초코 쿠키");
  await expect(draft).toContainText("이어서 등록하기");

  await draft.click();
  await expect(form.locator("input[name=title]")).toHaveValue("초코 쿠키");
  await form.locator("input[name=amount]").fill("9000");
  await form.locator("input[name=ready]").check({ force: true });
  await form.getByRole("button", { name: "선물 등록하기" }).click();
  await expect(notice(page)).toHaveText("내 선물에 등록했어요.");
  await expect(page.locator(".locker section", { hasText: "임시 저장" })).toHaveCount(0);
  await expect(page.locator(".locker button.row", { hasText: "초코 쿠키" })).toContainText("9,000원");
});

test("F-16 내 선물: 받은 선물 탭에 상대·약속 일시·장소가 남는다", async ({ page }) => {
  const time = await agreedFaceToFace(page);
  await panel(page).locator("[data-do=confirm]").click();
  await expect(panel(page).locator(".unwrap-card")).toContainText("눈꽃 머그컵", { timeout: 15_000 });
  await panel(page).getByRole("button", { name: "받은 선물 보기" }).click();
  await expect(page).toHaveURL(/#inbox$/);
  await expect(page.locator("[data-do=giftTab][data-value=received]")).toHaveAttribute("aria-pressed", "true");
  const row = page.locator(".locker .received-row");
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("눈꽃 머그컵");
  await expect(row).toContainText("별님 · 대면 교환");
  await expect(row).toContainText(time);
  await expect(row).toContainText("별빛광장 크리스마스트리");
  await expect(page.locator("[data-do=giftTab][data-value=received]")).toContainText("1");
});

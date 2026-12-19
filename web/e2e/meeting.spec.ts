import { expect, test } from "@playwright/test";
import {
  acceptFirstTime, agreedFaceToFace, applyToStar, createProfile, goHash, keepFailureShot, panel, placeGift, registerGift,
  sendProposal, sheetTitle, showTreeList,
} from "./helpers";

test.afterEach(async ({ page }, info) => keepFailureShot(page, info));

test("F-10 교환 신청: 트리에 놓은 같은 가격대 선물로만 신청", async ({ page }) => {
  await createProfile(page, "눈사람", ["커피"]);
  await registerGift(page, { method: "대면 교환", title: "겨울 머그", amount: 12000, kind: "머그컵" });

  // 아직 트리에 놓지 않은 같은 가격대 선물 → 먼저 놓으라는 안내.
  let rows = await showTreeList(page, 0);
  await rows.filter({ hasText: "별님의 비밀 선물" }).click();
  await panel(page).getByRole("button", { name: "선물 교환 신청" }).click();
  await expect(sheetTitle(page)).toHaveText("교환할 내 선물");
  await expect(panel(page)).toContainText("먼저 트리에 놓아 주세요.");
  await expect(panel(page)).toContainText("내 선물에 같은 가격대의 대면 선물이 있어요.");
  await expect(panel(page).locator("[data-do=pairGift]")).toHaveCount(0);
  await page.keyboard.press("Escape");

  // 다른 트리(경의선숲길)에 놓고 별빛광장의 별에게 신청 → 약속 장소는 상대 트리.
  await placeGift(page, 1, "겨울 머그");
  await applyToStar(page, "겨울 머그");
  await expect(panel(page)).toContainText("내 선물은 경의선숲길 트리에 놓여 있어요. 약속은 상대 선물이 있는 별빛광장 크리스마스트리에서 해요.");
  await expect(panel(page).locator("#place option:checked")).toHaveText("별빛광장 크리스마스트리");
  await expect(panel(page)).toContainText("별님 방문 예정 · 오늘 18:20 ~ 19:30");
  await sendProposal(page);
  await expect(panel(page).locator(".role-hint")).toContainText("별님의 화면 · 시연");

  // 다른 가격대(겨울잠 7,900원 · 1만 원 미만)에는 고를 선물이 없다.
  await page.keyboard.press("Escape");
  rows = await showTreeList(page, 0);
  await rows.filter({ hasText: "겨울잠님의 비밀 선물" }).filter({ hasText: "1만 원 미만" }).click();
  await panel(page).getByRole("button", { name: "선물 교환 신청" }).click();
  await expect(panel(page).locator("[data-do=pairGift]")).toHaveCount(0);
  await expect(panel(page)).toContainText("‘내 선물’에서 같은 가격대의 대면 선물을 등록할 수 있어요.");
});

test("F-11 시간 제안: 상대가 다른 시간을 다시 제안하고 내가 수락", async ({ page }) => {
  await createProfile(page, "눈사람", ["커피"]);
  await registerGift(page, { method: "대면 교환", title: "겨울 머그", amount: 12000, kind: "머그컵" });
  await placeGift(page, 0, "겨울 머그");
  await applyToStar(page, "겨울 머그");
  await sendProposal(page);
  // 받은 쪽(별): 시간을 고르기 전에는 수락 버튼이 꺼져 있다.
  await expect(panel(page).locator("[data-do=accept]")).toBeDisabled();
  await expect(panel(page).locator("#time option:not([disabled])").first()).toHaveText("오후 6:20");

  await panel(page).getByRole("button", { name: "다른 시간·장소 제안" }).click();
  await expect(sheetTitle(page)).toHaveText("다른 약속 제안하기");
  const submit = panel(page).locator("#proposal [type=submit]");
  await expect(submit).toBeDisabled();
  await expect(panel(page)).toContainText("이전 제안에서 시간대나 트리를 바꿔 주세요.");
  await panel(page).locator("#start").selectOption("19:00");
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(sheetTitle(page)).toHaveText("새로운 약속이 왔어요");
  await expect(panel(page).locator(".role-hint")).toContainText("눈사람님의 화면 · 시연");
  await expect(panel(page).locator("#time option:not([disabled])").first()).toHaveText("오후 7:00");
  const time = await acceptFirstTime(page);
  expect(time).toBe("오후 7:00");
});

test("F-12 약속 카드: 장소·시간·오너먼트 표시, 내 선물에 '약속 확정'", async ({ page }) => {
  const time = await agreedFaceToFace(page);
  const card = panel(page);
  await expect(card.locator(".appointment")).toContainText("별빛광장 크리스마스트리");
  await expect(card.locator(".appointment")).toContainText(time);
  await expect(card.locator(".ornament")).toContainText("빨간 장갑 27");
  await expect(card).toContainText("만나면 서로 같은 표시인지 확인해 주세요.");
  await page.keyboard.press("Escape");
  await goHash(page, "#inbox");
  const ongoing = page.locator(".locker section", { hasText: "진행 중인 교환" });
  await expect(ongoing).toContainText("별님의 비밀 선물");
  await expect(ongoing).toContainText("약속 확정");
});

test("F-13 수령 확인: 내가 확인해야 내가 받은 선물만 열린다", async ({ page }) => {
  await agreedFaceToFace(page);
  const card = panel(page).locator(".unwrap-card");
  await expect(card).toContainText("1만 원대 비밀 선물");
  await expect(card).not.toContainText("눈꽃 머그컵");

  await panel(page).locator("[data-do=confirm]").click();
  await expect(card).toContainText("눈꽃 머그컵", { timeout: 15_000 });
  await expect(panel(page)).toContainText("내 수령을 확인했어요. 상대의 확인을 기다리고 있어요.");

  // 상대(별) 화면: 내가 확인한 것과 무관하게 아직 내 선물은 비밀.
  await panel(page).locator("[data-do=role]", { hasText: "(상대)" }).click();
  await expect(card).toContainText("1만 원대 비밀 선물");
  await expect(card).not.toContainText("겨울 머그");
  await panel(page).locator("[data-do=confirm]").click();
  await expect(card).toContainText("겨울 머그", { timeout: 15_000 });
  await expect(panel(page)).toContainText("두 분 모두 선물을 받았어요. 메리 크리스마스!");
});

test("F-13 수령 전 '내 선물'에서도 상품이 공개되지 않는다", async ({ page }) => {
  await agreedFaceToFace(page);
  await page.keyboard.press("Escape");
  await goHash(page, "#inbox");
  await expect(page.locator(".locker")).not.toContainText("눈꽃 머그컵");
  await page.locator("[data-do=giftTab][data-value=received]").click();
  await expect(page.getByText("아직 받은 선물이 없어요")).toBeVisible();
});

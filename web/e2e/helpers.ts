import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import { mkdirSync } from "node:fs";
import path from "node:path";

export const panel = (page: Page) => page.locator("#panel");
export const sheetTitle = (page: Page) => page.locator("#panel-title");
export const notice = (page: Page) => page.locator("#notice");

// Failed tests leave a phone screenshot for the report.
export async function keepFailureShot(page: Page, info: TestInfo) {
  if (info.status === info.expectedStatus) return;
  const dir = path.join(info.project.testDir, "artifacts");
  mkdirSync(dir, { recursive: true });
  const name = info.title.replace(/[^\w가-힣-]+/g, "_").slice(0, 50) + "-" + info.project.name + ".png";
  await page.screenshot({ path: path.join(dir, name), fullPage: false }).catch(() => {});
}

export async function openWelcome(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "산타 프로필 만들기" })).toBeVisible();
  // The splash removes itself after 1.3 s; wait instead of clicking through it.
  await expect(page.locator(".santa-splash")).toHaveCount(0, { timeout: 5_000 });
}

export async function createProfile(page: Page, name = "눈사람", picks: string[] = [], typed: string[] = []) {
  await openWelcome(page);
  await page.locator("input[name=nickname]").fill(name);
  for (const tag of picks) await page.locator("#topic-chips label", { hasText: tag }).click();
  for (const tag of typed) {
    await page.locator("#topic-input").fill(tag);
    await page.locator("#topic-add").click();
  }
  // The page asks /api/interests after saving and re-renders when it answers; wait so later steps are stable.
  const linked = picks.length + typed.length
    ? page.waitForResponse(r => r.url().endsWith("/api/interests") && r.request().method() === "POST")
    : null;
  await page.getByRole("button", { name: "사용자 생성하기" }).click();
  await expect(page.locator("nav a", { hasText: "내 선물" })).toBeVisible();
  if (linked) await linked;
}

export async function goHash(page: Page, hash: string) {
  await page.evaluate(h => { location.hash = h; }, hash);
}

type GiftInput = { method: "대면 교환" | "비대면 교환"; title: string; amount: number; kind?: string };

export async function openRegister(page: Page) {
  await goHash(page, "#inbox");
  await page.locator(".locker-top [data-do=register]").click();
  await expect(sheetTitle(page)).toHaveText("선물 등록");
}

export async function registerGift(page: Page, gift: GiftInput) {
  await openRegister(page);
  const form = page.locator("#new-gift");
  await form.locator(".gift-method label").filter({ hasText: new RegExp(`^\\s*${gift.method}\\s*$`) }).click();
  if (gift.kind) await form.locator(".art-select label", { hasText: gift.kind }).click();
  await form.locator("input[name=title]").fill(gift.title);
  await form.locator("input[name=amount]").fill(String(gift.amount));
  await form.locator("input[name=ready]").check({ force: true });
  await form.getByRole("button", { name: "선물 등록하기" }).click();
  await expect(notice(page)).toHaveText("내 선물에 등록했어요.");
}

export const treeHeadingCount = (page: Page) => page.locator(".tree-heading b");

// Places one of my registered face-to-face gifts. Returns which path the screen offered.
export async function placeGift(page: Page, tree: number, title: string): Promise<"3d" | "fallback"> {
  await goHash(page, "#tree-" + tree);
  await page.locator(".tree-place[data-do=chooseTreeGift]").click();
  await expect(sheetTitle(page)).toHaveText("내가 준비한 선물");
  await panel(page).locator("[data-do=putGift]", { hasText: title }).click();
  await expect(sheetTitle(page)).toHaveText("언제 트리에 오시나요?");
  await panel(page).getByRole("button", { name: "포장과 위치 고르기" }).click();
  const drop = page.locator("#drop-gift");
  const fallback = page.locator("#place-default");
  await expect(drop.or(fallback)).toBeVisible({ timeout: 30_000 });
  if (await drop.isVisible()) {
    await drop.click();
    await expect(notice(page)).toHaveText("선물을 놓았어요. 눌러서 옮길 수 있어요.", { timeout: 15_000 });
    return "3d";
  }
  await fallback.click();
  await expect(notice(page)).toHaveText("트리에 선물을 놓았어요.");
  return "fallback";
}

export async function showTreeList(page: Page, tree: number) {
  await goHash(page, "#tree-" + tree);
  await page.locator("[data-do=treeView][data-value=list]").click();
  await expect(page.locator(".tree-list")).toBeVisible();
  return page.locator(".tree-list > button.row");
}

// 2 = shared word, 1 = similar only, 0 = neither. The label text is the only observable.
export function tier(label: string) {
  if (/공통 관심사 [1-9]/.test(label)) return 2;
  if (/비슷한 관심사 [1-9]/.test(label)) return 1;
  return 0;
}

export async function rowsText(rows: Locator, part: string) {
  const out: string[] = [];
  for (const row of await rows.all()) out.push((await row.locator(part).first().textContent())?.trim() ?? "");
  return out;
}

// Applies from the 별빛광장 tree (0) to 별's 1만 원대 gift with one of my gifts.
export async function applyToStar(page: Page, myTitle: string) {
  const rows = await showTreeList(page, 0);
  await rows.filter({ hasText: "별님의 비밀 선물" }).click();
  await expect(sheetTitle(page)).toHaveText("선물 카드");
  await panel(page).getByRole("button", { name: "선물 교환 신청" }).click();
  await expect(sheetTitle(page)).toHaveText("교환할 내 선물");
  await panel(page).locator("[data-do=pairGift]", { hasText: myTitle }).click();
  await expect(sheetTitle(page)).toHaveText("트리 앞에서 만날까요?");
}

export async function sendProposal(page: Page) {
  await panel(page).getByRole("button", { name: "교환 제안 보내기" }).click();
  await expect(sheetTitle(page)).toHaveText("교환 제안이 도착했어요");
}

// Picks the first offered meeting time and accepts. Returns the chosen label (예: 오후 6:20).
export async function acceptFirstTime(page: Page) {
  const accept = panel(page).locator("[data-do=accept]");
  await expect(accept).toBeDisabled();
  const select = panel(page).locator("#time");
  const value = await select.locator("option:not([disabled])").first().getAttribute("value");
  await select.selectOption(value!);
  const label = (await select.locator("option:checked").textContent())!.trim();
  await expect(accept).toBeEnabled();
  await accept.click();
  await expect(sheetTitle(page)).toHaveText("선물 교환이 확정됐어요!", { timeout: 15_000 });
  return label;
}

// Profile + one 1만 원대 face-to-face gift placed on tree 0 + a confirmed meeting with 별.
export async function agreedFaceToFace(page: Page) {
  await createProfile(page, "눈사람", ["커피"]);
  await registerGift(page, { method: "대면 교환", title: "겨울 머그", amount: 12000, kind: "머그컵" });
  await placeGift(page, 0, "겨울 머그");
  await applyToStar(page, "겨울 머그");
  await sendProposal(page);
  return acceptFirstTime(page);
}

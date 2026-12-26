import { expect, test } from "./mission-fixtures";

/** ミッション「レストラン」— issue #186 */
const CORRECT = '[data-choice][data-correct="true"] button:first-of-type';
const WRONG = '[data-choice][data-correct="false"] button:first-of-type';
const NEXT = /^(つぎへ|けっか|けっかを みる)$/;

test.describe("レストラン", () => {
  test("メニューから選び、材料を渡すごとになべにたまって、カレーができる", async ({ page }) => {
    await page.goto("/missions");
    await page.getByRole("link", { name: /レストラン/ }).click();
    await page.getByRole("button", { name: "はじめる", exact: true }).click();

    for (let step = 0; step < 4; step += 1) {
      await expect(page.locator("[data-dish]")).toHaveAttribute("data-dish", String(step));
      await expect(page.locator("[data-choice]")).toHaveCount(3);
      /* 1 問目はまちがえても、正解の材料がなべに入る */
      await page.locator(step === 0 ? WRONG : CORRECT).first().click();
      await expect(page.locator("[data-dish]")).toHaveAttribute("data-dish", String(step + 1));
      await page.getByRole("button", { name: NEXT }).click();
    }

    await expect(page.getByText("3 / 4")).toBeVisible();
    await expect(page.getByRole("img", { name: "カレー" })).toBeVisible();
  });

  test("ふつうの見た目でも、最後にカレーができる", async ({ page }) => {
    await page.goto("/missions/restaurant?ui=plain");
    await page.getByRole("button", { name: "はじめる", exact: true }).click();
    for (let step = 0; step < 4; step += 1) {
      await page.locator(CORRECT).first().click();
      await page.getByRole("button", { name: NEXT }).click();
    }
    await expect(page.getByRole("img", { name: "カレー" })).toBeVisible();
  });
});

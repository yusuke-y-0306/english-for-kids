import { expect, test } from "./mission-fixtures";

/** ミッション「ハンバーガーショップ」— issue #187 */
const CORRECT = '[data-choice][data-correct="true"] button:first-of-type';
const NEXT = /^(つぎへ|けっか|けっかを みる)$/;

test.describe("ハンバーガーショップ", () => {
  test("メニューから選び、注文の商品を 4 つ渡せる", async ({ page }) => {
    await page.goto("/missions");
    await page.getByRole("link", { name: /ハンバーガーショップ/ }).click();
    await page.getByRole("button", { name: "はじめる", exact: true }).click();

    for (let step = 0; step < 4; step += 1) {
      await expect(page.locator("[data-choice]")).toHaveCount(3);
      /* 1 問目と 3 問目はハンバーガーの注文。選択肢もハンバーガーだけ */
      if (step % 2 === 0) {
        await expect(page.locator('[data-choice^="burger"]')).toHaveCount(3);
      }
      await page.locator(CORRECT).first().click();
      await page.getByRole("button", { name: NEXT }).click();
    }

    await expect(page.getByText("4 / 4")).toBeVisible();
  });
});

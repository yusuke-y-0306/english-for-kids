import { expect, test } from "./mission-fixtures";

/** ミッション「ハンバーガーショップ」— issue #187 */
const CORRECT = '[data-choice][data-correct="true"] button:first-of-type';
const NEXT = /^(つぎへ|けっか|けっかを みる)$/;

test.describe("ハンバーガーショップ", () => {
  test("メニューから選び、4 問を終えるとハンバーガーができる", async ({ page }) => {
    await page.goto("/missions");
    await page.getByRole("link", { name: /ハンバーガーショップ/ }).click();
    await page.getByRole("button", { name: "はじめる", exact: true }).click();

    for (let step = 0; step < 4; step += 1) {
      await expect(page.locator("[data-choice]")).toHaveCount(3);
      /* 途中では、出来上がりを見せない */
      await expect(page.locator("[data-dish]")).toHaveCount(0);
      await page.locator(CORRECT).first().click();
      await page.getByRole("button", { name: NEXT }).click();
    }

    await expect(page.getByText("4 / 4")).toBeVisible();
    await expect(page.getByRole("img", { name: "ハンバーガー" })).toBeVisible();
  });
});

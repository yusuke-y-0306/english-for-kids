import { expect, test } from "./mission-fixtures";

/**
 * ミッション「おみせやさん」— issue #177
 *
 * 2 つの見た目（plain / game）で、同じ流れを最後まで遊べること。
 * 見た目だけが違い、出題・採点は同じなので、同じ操作で通る。
 *
 * - 4 問を全部正解 → 「4 / 4」と、終わりの 2 つのボタン
 * - 1 問まちがえても責めずに、次へ進める
 */

const CORRECT = '[data-choice][data-correct="true"] button:first-of-type';
const WRONG = '[data-choice][data-correct="false"] button:first-of-type';
const NEXT = /^(つぎへ|けっか|けっかを みる)$/;

for (const skin of ["game", "plain"] as const) {
  test.describe(`ミッション（${skin}）`, () => {
    test("4 問を全部正解すると 4 / 4 になり、終わりのボタンは 2 つ", async ({ page }) => {
      await page.goto(`/missions/otukai?ui=${skin}`);
      await page.getByRole("button", { name: "はじめる", exact: true }).click();

      for (let step = 0; step < 4; step += 1) {
        await expect(page.locator("[data-choice]")).toHaveCount(3);
        await page.locator(CORRECT).first().click();
        await page.getByRole("button", { name: NEXT }).click();
      }

      await expect(page.getByText("4 / 4")).toBeVisible();
      await expect(page.getByRole("button", { name: "もういちど" })).toBeVisible();
      await expect(page.getByRole("link", { name: "やめる" }).first()).toBeVisible();
    });

    test("まちがえても責めず、正解を見せて次へ進める", async ({ page }) => {
      await page.goto(`/missions/otukai?ui=${skin}`);
      await page.getByRole("button", { name: "はじめる", exact: true }).click();

      await page.locator(WRONG).first().click();
      await expect(page.getByText(/おしい！/).first()).toBeVisible();
      /* 正解のカードに印が付く（見た目が違っても data 属性は同じ） */
      await expect(page.locator('[data-choice][data-correct="true"]')).toBeVisible();
      await page.getByRole("button", { name: NEXT }).click();
      await expect(page.locator("[data-choice]")).toHaveCount(3);
    });

    test("もう一方の見た目に切り替えられる", async ({ page }) => {
      await page.goto(`/missions/otukai?ui=${skin}`);
      await page.getByRole("link", { name: /みため/ }).click();
      const other = skin === "game" ? "plain" : "game";
      await expect(page).toHaveURL(new RegExp(`ui=${other}`));
      await expect(page.locator(`[data-skin="${other}"]`)).toBeVisible();
    });
  });
}

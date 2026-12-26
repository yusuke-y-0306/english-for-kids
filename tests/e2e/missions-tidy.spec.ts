import { expect, test } from "./mission-fixtures";

/** ミッション「おへやの おかたづけ」— issue #189 */
const CORRECT = '[data-choice][data-correct="true"] button:first-of-type';
const NEXT = /^(つぎへ|けっか|けっかを みる)$/;

test.describe("おへやの おかたづけ", () => {
  test("選んだ物が場所に置かれ、最後に 4 か所が片づく", async ({ page }) => {
    await page.goto("/missions");
    await page.getByRole("link", { name: /おへやの おかたづけ/ }).click();
    await page.getByRole("button", { name: "はじめる", exact: true }).click();

    for (const position of ["on", "under", "under", "in"]) {
      const spot = page.locator("[data-spot]");
      await expect(spot).toHaveAttribute("data-spot", position);
      await expect(spot).toHaveAttribute("data-placed", "false");
      await page.locator(CORRECT).first().click();
      await expect(spot).toHaveAttribute("data-placed", "true");
      await page.getByRole("button", { name: NEXT }).click();
    }

    await expect(page.getByText("4 / 4")).toBeVisible();
    await expect(page.locator('[data-placed="true"]')).toHaveCount(4);
  });

  test("ふつうの見た目でも、最後に 4 か所が片づく", async ({ page }) => {
    await page.goto("/missions/tidy?ui=plain");
    await page.getByRole("button", { name: "はじめる", exact: true }).click();
    for (let step = 0; step < 4; step += 1) {
      await page.locator(CORRECT).first().click();
      await page.getByRole("button", { name: NEXT }).click();
    }
    await expect(page.locator('[data-placed="true"]')).toHaveCount(4);
  });
});

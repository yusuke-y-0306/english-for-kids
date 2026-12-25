import { expect, test } from "./mission-fixtures";

/** ミッション「おでかけの じゅんび」— issue #188 */
const CORRECT = '[data-choice][data-correct="true"] button:first-of-type';
const NEXT = /^(つぎへ|けっか|けっかを みる)$/;

test.describe("おでかけの じゅんび", () => {
  test("天気を選んで服を渡すと、ウサギが着替える", async ({ page }) => {
    await page.goto("/missions");
    await page.getByRole("link", { name: /おでかけの じゅんび/ }).click();
    await page.getByRole("button", { name: "はじめる", exact: true }).click();

    const bunny = page.getByRole("img", { name: "お客さんのウサギ" });
    for (const wear of [null, "wear-coat", "wear-hat", "wear-boots"]) {
      await expect(page.locator("[data-choice]")).toHaveCount(3);
      await page.locator(CORRECT).first().click();
      if (wear) await expect(bunny).toHaveAttribute("src", new RegExp(wear));
      await page.getByRole("button", { name: NEXT }).click();
    }

    await expect(page.getByText("4 / 4")).toBeVisible();
    await expect(bunny).toHaveAttribute("src", /wear-boots/);
  });

  test("ふつうの見た目でも、最後に支度のできたウサギが出る", async ({ page }) => {
    await page.goto("/missions/odekake?ui=plain");
    await page.getByRole("button", { name: "はじめる", exact: true }).click();
    for (let step = 0; step < 4; step += 1) {
      await page.locator(CORRECT).first().click();
      await page.getByRole("button", { name: NEXT }).click();
    }
    await expect(page.getByRole("img", { name: "したくが できた ウサギ" })).toBeVisible();
  });
});

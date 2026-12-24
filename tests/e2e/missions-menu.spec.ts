import { expect, test } from "./mission-fixtures";

/** ミッション一覧 — issue #185 */
test.describe("ミッションメニュー", () => {
  test("ホームから一覧を開いて、おみせやさんを始められる", async ({ page }) => {
    await page.goto("/");
    await page.locator("#menu").getByRole("link", { name: /ミッション/ }).click();
    await expect(page.getByRole("heading", { name: "ミッション" })).toBeVisible();

    await page.getByRole("link", { name: /おみせやさん/ }).click();
    await expect(page.getByRole("button", { name: "はじめる", exact: true })).toBeVisible();
  });

  test("ミッションの「やめる」は一覧に戻る", async ({ page }) => {
    await page.goto("/missions/otukai");
    await page.getByRole("link", { name: "やめる" }).first().click();
    await expect(page).toHaveURL(/\/missions$/);
  });

  test("音を聞くボタンと、ミュートが使える", async ({ page }) => {
    for (const skin of ["game", "plain"]) {
      await page.goto(`/missions/otukai?ui=${skin}`);
      await page.getByRole("button", { name: "はじめる", exact: true }).click();
      await page.getByRole("button", { name: "もういちど きく" }).click();
      await page.locator("[data-choice] button").nth(1).click();
    }
    /* ミュートにすると、聞くボタンは押せなくなる */
    await page.getByRole("button", { name: "おとを けす" }).click();
    await expect(page.getByRole("button", { name: "もういちど きく" })).toBeDisabled();
  });
});

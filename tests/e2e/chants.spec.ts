import { expect, test } from "@playwright/test";

/**
 * チャンツ — issue #89
 *
 * ここで押さえたいのは「押したら音が鳴り、歌詞がそれに合わせて光る」こと。
 * 音そのものは検証できないが、**語のハイライトが動く** ことは
 * 音声の timeupdate が来ている証拠になる（止まっていれば光らない）。
 *
 * 前提: `npm run test:e2e` が署名済みセッション cookie を用意している。
 */

test.describe("チャンツ", () => {
  test("8 本が並び、行を鳴らすと歌詞の語がハイライトされる", async ({ page }) => {
    await page.goto("/chants");
    await expect(page.getByRole("heading", { name: "チャンツ" })).toBeVisible();

    /* 一覧は content/chants の 8 本 */
    const cards = page.locator("main ul > li > button");
    await expect(cards).toHaveCount(8);

    await cards.first().click();
    await expect(page.getByRole("button", { name: "さいせい" })).toBeVisible();

    /* リピートは初期 ON。行番号ボタンは「その行だけ」鳴らす */
    await page.getByRole("button", { name: "1 ぎょうめを きく" }).click();

    /* timeupdate が来ていれば、いずれかの語が aria-current になる */
    await expect(page.locator('[data-testid="chant-word"][aria-current="true"]').first()).toBeVisible({
      timeout: 8000,
    });
  });

  test("いちらんに戻れて、ホームから辿れる", async ({ page }) => {
    await page.goto("/chants");
    await page.locator("main ul > li > button").first().click();
    await page.getByRole("button", { name: "← いちらん" }).click();
    await expect(page.getByRole("heading", { name: "チャンツ" })).toBeVisible();

    await page.goto("/");
    await expect(page.getByRole("link", { name: /チャンツ/ }).first()).toBeVisible();
  });
});

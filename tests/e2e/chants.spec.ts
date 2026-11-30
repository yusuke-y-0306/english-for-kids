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

  /**
   * Service Worker が有効な状態でも音が鳴ること — issue #89
   *
   * SW は `/audio/` を横取りしていたが、<audio> の初回取得は Range 付き (206) で、
   * Cache API は 206 を保存できない。`cache.put` の TypeError が respondWith ごと
   * 失敗し、音が一切鳴らなかった (カラオケのハイライトも止まる)。
   * 上のテストは SW が activate する前なので、この経路を通っていなかった。
   */
  test("Service Worker が有効でも行の音声が鳴り、語がハイライトされる", async ({ page }) => {
    await page.goto("/chants");
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    });
    await page.waitForFunction(
      async () => (await navigator.serviceWorker.getRegistration())?.active?.state === "activated",
      null,
      { timeout: 60_000 },
    );
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
      timeout: 15_000,
    });

    await page.locator("main ul > li > button").first().click();
    await page.getByRole("button", { name: "1 ぎょうめを きく" }).click();
    await expect(
      page.locator('[data-testid="chant-word"][aria-current="true"]').first(),
    ).toBeVisible({ timeout: 10_000 });
  });
});

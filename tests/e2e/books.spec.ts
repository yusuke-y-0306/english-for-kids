import { expect, test } from "@playwright/test";

/**
 * 絵本リーダー — issue #91
 *
 * 押さえたいのは「最後まで読むと、よみおわりが記録される」こと。
 * 記録は `POST /api/progress/books` で、絵本 ID が冪等キー。
 * ホームのバッジと進捗ページの冊数に出る。
 */

test.describe("えほん", () => {
  test("3 冊が並び、最後まで読むと読了がバッジに出る", async ({ page }) => {
    await page.goto("/books");
    await expect(page.getByRole("heading", { name: "えほんを よもう" })).toBeVisible();
    await expect(page.locator("main ul > li")).toHaveCount(3);

    /* 1 冊目「ねこは どこ？」(8 ページ) を開く */
    await page.locator("main ul > li a").first().click();
    await expect(page.getByRole("heading", { name: "ねこは どこ？" })).toBeVisible();

    /* 最後のページまで送る */
    for (let i = 0; i < 7; i += 1) {
      await page.getByRole("button", { name: "つぎ →" }).click();
    }
    await expect(page.getByText("🎉 よみおわり！")).toBeVisible();

    /* 記録は非同期。ホームのバッジに出るまで待つ */
    await expect
      .poll(
        async () => {
          await page.goto("/");
          return page.getByText("1 さつ よんだ").count();
        },
        { timeout: 10_000 },
      )
      .toBeGreaterThan(0);

    /* 一覧にも読了の印がつく */
    await page.goto("/books");
    await expect(page.getByText("✅ よんだ").first()).toBeVisible();
  });
});

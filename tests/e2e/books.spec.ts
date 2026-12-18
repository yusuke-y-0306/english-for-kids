import { expect, test, type Page } from "@playwright/test";

/**
 * 絵本リーダー — issue #91
 *
 * 押さえたいのは「最後まで読むと、よみおわりが記録される」こと。
 * 記録は `POST /api/progress/books` で、絵本 ID が冪等キー。
 * ホームのバッジと進捗ページの冊数に出る。
 *
 * 一覧は直線絵本 (json)・分岐絵本 (ts)・タッチ＆トーク絵本 (ts) が同じ並びに乗る。
 * 直線=3 冊 + 分岐=1 冊 + タッチ＆トーク=1 冊で 5 冊 (#155)。
 *
 * 読了の「N さつ」は **差分** で見る。project (iPad / iPhone) は同じ子のデータを
 * 共有するので、固定値で書くと 2 周目に落ちる (#163)。
 */

/** ホームの「N さつ よんだ」を読む。まだ無ければ 0 */
async function readBooksBadge(page: Page): Promise<number> {
  await page.goto("/");
  const badge = page.getByText(/\d+ さつ よんだ/);
  if ((await badge.count()) === 0) return 0;
  const matched = (await badge.first().innerText()).match(/\d+/);
  return matched ? Number(matched[0]) : 0;
}

test.describe("えほん", () => {
  test("5 冊が並び、直線絵本を最後まで読むと読了がバッジに出る", async ({ page }) => {
    const before = await readBooksBadge(page);

    await page.goto("/books");
    await expect(page.getByRole("heading", { name: "えほんを よもう" })).toBeVisible();
    await expect(page.locator("main ul > li")).toHaveCount(5);

    /* 表紙 (1 ページ目の挿絵) が一覧に出る (#139) */
    const cover = page.locator("main ul > li").first().locator("img");
    await expect(cover).toBeVisible();
    expect(await cover.getAttribute("src")).toContain("where-is-my-cat");

    /* 1 冊目「ねこは どこ？」(8 ページ) を開く */
    await page.locator("main ul > li a").first().click();
    await expect(page.getByRole("heading", { name: "ねこは どこ？" })).toBeVisible();

    /* 挿絵 (webp) が表示される (#139) */
    await expect(page.locator('img[src*="where-is-my-cat/1.webp"]')).toBeVisible();

    /* 最後のページまで送る */
    for (let i = 0; i < 7; i += 1) {
      await page.getByRole("button", { name: "つぎ →" }).click();
    }
    await expect(page.getByText("🎉 よみおわり！")).toBeVisible();

    /* 記録は非同期。ホームのバッジが 1 冊ぶん増えるまで待つ */
    await expect
      .poll(
        async () => {
          await page.goto("/");
          return page.getByText(`${before + 1} さつ よんだ`).count();
        },
        { timeout: 10_000 },
      )
      .toBeGreaterThan(0);

    /* 一覧にも読了の印がつく */
    await page.goto("/books");
    await expect(page.getByText("✅ よんだ").first()).toBeVisible();
  });

  test("「いろが みえる」に挿絵が表示される", async ({ page }) => {
    await page.goto("/books");

    const card = page.locator("main ul > li").filter({ hasText: "いろが みえる" });
    await expect(card).toBeVisible();
    await card.locator("a").click();

    await expect(page.getByRole("heading", { name: "いろが みえる" })).toBeVisible();

    /* 挿絵 (webp) が表示される (#140) */
    await expect(page.locator('img[src*="i-see-colors/1.webp"]')).toBeVisible();
  });

  test("分岐絵本は選んだ道でおしまいまで進み、読了が記録される", async ({ page }) => {
    await page.goto("/books");

    /* 一覧に分岐絵本が並んでいる（表紙つき） */
    const card = page.locator("main ul > li").filter({ hasText: "The Magic Spoon" });
    await expect(card).toBeVisible();
    await card.locator("a").click();

    await expect(page.getByRole("heading", { name: "The Magic Spoon" })).toBeVisible();

    /* 2 択を 4 回えらぶと 5 ページ目 = おしまい */
    await page.getByRole("button", { name: "Sit by the window." }).click();
    await expect(page.getByText(/the menu floats in the air/i)).toBeVisible();

    await page.getByRole("button", { name: /star soup/i }).click();
    await page.getByRole("button", { name: /Taste the soup carefully/i }).click();
    await page.getByRole("button", { name: /Hold Puff's hand/i }).click();

    await expect(page.getByText("🎉 おしまい！")).toBeVisible();

    /* 記録は非同期。カードに読了の印がつくまで待つ
       (冊数は直前のテストに依存するので数えない) */
    await expect
      .poll(
        async () => {
          await page.goto("/books");
          return page
            .locator("main ul > li")
            .filter({ hasText: "The Magic Spoon" })
            .getByText("✅ よんだ")
            .count();
        },
        { timeout: 10_000 },
      )
      .toBeGreaterThan(0);

    /* ホームのバッジにも冊数が出ている */
    await page.goto("/");
    await expect(page.getByText(/\d+ さつ よんだ/)).toBeVisible();
  });

  test("タッチ＆トーク絵本は正解をタッチすると読了になる", async ({ page }) => {
    await page.goto("/books");

    const card = page.locator("main ul > li").filter({ hasText: "おつかい" });
    await expect(card).toBeVisible();
    await card.locator("a").click();

    await expect(page.getByRole("heading", { name: "おつかい" })).toBeVisible();

    /* P1 部屋：ドアが正解 (#158 の 7 ページ構成) */
    await expect(page.getByText("ドアを さわって、でかけよう！")).toBeVisible();
    await expect(page.locator('img[src*="room.jpg"]')).toBeVisible();
    await expect(page.locator('img[src*="items/door.png"]')).toBeVisible();

    /* 正解以外のモノもタッチできる（単語は出るが、物語は進まない） */
    await page.getByRole("button", { name: "Mom" }).click();
    await expect(page.getByText("Mom", { exact: true })).toBeVisible();
    await expect(page.getByText("ちがう みたい。もう いちど さがしてね。")).toBeVisible();
    await expect(page.getByText("🎉 おしまい！")).toHaveCount(0);

    /* P1 ドア → P2 街（看板） */
    await page.getByRole("button", { name: "Door" }).click();
    await expect(page.getByText("かんばんを さわって、おみせに はいろう！")).toBeVisible();
    await expect(page.locator('img[src*="street.jpg"]')).toBeVisible();
    await page.getByRole("button", { name: "Sign" }).click();

    /* P3 棚（Milk） */
    await expect(page.getByText("ぎゅうにゅうを さわって！")).toBeVisible();
    await expect(page.locator('img[src*="shelf.jpg"]')).toBeVisible();
    await expect(page.locator('img[src*="items/milk.png"]')).toBeVisible();
    await page.getByRole("button", { name: "Milk" }).click();

    /* P4 レジ（コイン） */
    await expect(page.getByText("おかねを さわって、はらおう！")).toBeVisible();
    await page.getByRole("button", { name: "Coin" }).click();

    /* P5 レジ（バッグ） */
    await expect(page.getByText("バッグを さわって、ぎゅうにゅうを いれよう！")).toBeVisible();
    await page.getByRole("button", { name: "Bag" }).click();

    /* P6 部屋（ドア） */
    await expect(page.getByText("おうちの ドアを さわって、ただいま！")).toBeVisible();
    await page.getByRole("button", { name: "Door" }).click();

    /* P7 部屋（ママ） */
    await expect(page.getByText("ママを さわって、おしまい！")).toBeVisible();
    await page.getByRole("button", { name: "Mom" }).click();
    await expect(page.getByText("Mom", { exact: true })).toBeVisible();
    await expect(page.getByText("🎉 おしまい！")).toBeVisible();
  });
});

import { expect, test } from "@playwright/test";

/**
 * 発音練習への導線 — issue #2
 *
 * CSP は文書ごとに固定される。発音練習は端末内推論エンジンの embind 糊が
 * `new Function` を使うため `'unsafe-eval'` を許可しているが、これは
 * **そのページのレスポンスヘッダにしか付かない**。
 *
 * `next/link` のクライアント遷移で入ると、ホームの文書の CSP (eval 不可) が
 * そのまま残り、「エンジンを かくにん中…」の段階で EvalError になる。
 * だから導線は full reload (document リクエスト) でなければならない。
 *
 * 注意: `/pronunciation` を JS 付きで開き切ると、メモリの小さい検証 VM では
 * レンダラごと落ちることがある (responsive.spec.ts と同じ事情)。ここでは
 * **document リクエストが飛ぶこと**だけを見て、描画は待たない。
 */
test.describe("発音練習への導線", () => {
  test("ホームから入ると文書ごと読み込み直す (クライアント遷移ではない)", async ({ page }) => {
    await page.goto("/");
    /* iPhone ではヘッダーのナビが畳まれるので、見えているリンク (ホームのカード等) を使う */
    const entry = page.locator('a[href="/pronunciation"]:visible').first();
    await expect(entry).toBeVisible();

    const documentRequest = page.waitForRequest(
      (request) =>
        request.isNavigationRequest() &&
        request.resourceType() === "document" &&
        new URL(request.url()).pathname === "/pronunciation",
      { timeout: 10_000 },
    );

    await entry.click();
    await documentRequest;
  });
});

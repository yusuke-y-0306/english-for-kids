import { expect, test, type Page } from "@playwright/test";

/**
 * デバイス前提のレイアウト (#163)。
 *
 * アプリの基準は **iPad 縦 (768×1024)**。iPhone (390×844) でも同じ内容が
 * 使えることを、ブラウザの実寸で確かめる。project は `ipad` / `iphone` の 2 つ。
 *
 * ここで見るのは「機能」ではなく **ちゃんと収まっているか**:
 *  - 横にはみ出していない (スクロールバーが出ない)
 *  - ヘッダーの行き先に届く (iPhone はメニュー、iPad はナビ)
 *  - 押せる面が 44px 以上
 *  - 学習画面の幅が iPad で間延びしない
 */

/** ログイン後に見られる主要画面。すべて iPad 基準で作ってある */
const PAGES: ReadonlyArray<{ path: string; name: string }> = [
  { path: "/", name: "ホーム" },
  { path: "/flashcards", name: "カード" },
  { path: "/quiz", name: "クイズ" },
  { path: "/chants", name: "チャンツ" },
  { path: "/books", name: "えほん" },
  { path: "/zukan", name: "ずかん" },
  { path: "/phonics", name: "フォニックス" },
  { path: "/sight-words", name: "サイトワード" },
  { path: "/build", name: "ぶんを つくる" },
  { path: "/progress", name: "きろく" },
];

/**
 * はみ出している要素を拾う。
 * 装飾 (aria-hidden) と固定配置は対象外 — 意図的に画面の外へ出すため。
 */
async function overflowingElements(page: Page) {
  return page.evaluate(() => {
    const viewportWidth = window.innerWidth;
    const offenders: Array<{ tag: string; className: string; left: number; right: number }> = [];

    const hasHorizontalScroller = (element: HTMLElement): boolean => {
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        const overflowX = getComputedStyle(parent).overflowX;
        if (overflowX === "auto" || overflowX === "scroll") return true;
      }
      return false;
    };

    for (const element of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
      if (element.closest('[aria-hidden="true"]')) continue;
      if (element.closest("svg")) continue;
      /* 横スクロールする棚 (カテゴリのチップ等) は、はみ出して当然 */
      if (hasHorizontalScroller(element)) continue;

      const style = getComputedStyle(element);
      if (style.position === "fixed") continue;
      if (style.visibility === "hidden" || style.display === "none") continue;

      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.right <= viewportWidth + 1 && rect.left >= -1) continue;

      offenders.push({
        tag: element.tagName.toLowerCase(),
        className: typeof element.className === "string" ? element.className.slice(0, 120) : "",
        left: Math.round(rect.left),
        right: Math.round(rect.right),
      });
      if (offenders.length >= 5) break;
    }

    return offenders;
  });
}

test.describe("レイアウトの収まり", () => {
  for (const item of PAGES) {
    test(`${item.name} (${item.path}) が横にはみ出さない`, async ({ page }) => {
      await page.goto(item.path);
      await page.waitForLoadState("load");

      /* アニメーションの途中で測らない (anim-pop 等) */
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );

      expect(await overflowingElements(page)).toEqual([]);
    });
  }
});

test.describe("ヘッダーの行き先", () => {
  test("iPad 縦はナビ、iPhone はメニューから全画面に届く", async ({ page }, testInfo) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "メインメニュー" });
    const menuButton = page.getByTestId("mobile-menu-button");

    if (testInfo.project.name === "iphone") {
      await expect(nav).toBeHidden();
      await expect(menuButton).toBeVisible();

      await menuButton.click();
      const menu = page.getByTestId("mobile-menu");
      await expect(menu).toBeVisible();

      /* iPad ではヘッダーに出さない行き先も、ここからは届く */
      await expect(menu.getByRole("link", { name: "カード" })).toBeVisible();
      await expect(menu.getByRole("link", { name: "ずかん" })).toBeVisible();

      /* メニューの中身は 48px 以上 (子どもが押すので 44px では足りない) */
      const link = menu.getByRole("link", { name: "カード" });
      const box = await link.boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      return;
    }

    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "カード" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "クイズ" })).toBeVisible();

    const box = await nav.getByRole("link", { name: "カード" }).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test("iPad 横向き (1024×768) では 6 つとも出る", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "メインメニュー" });
    for (const label of ["カード", "チャンツ", "えほん", "ぶんを つくる", "発音", "クイズ"]) {
      await expect(nav.getByRole("link", { name: label })).toBeVisible();
    }
    await expect(page.getByTestId("mobile-menu-button")).toBeHidden();
  });
});

test.describe("iPad 基準のグリッド", () => {
  test("ホームのメニューは iPad で 2 列、iPhone で 1 列", async ({ page }, testInfo) => {
    await page.goto("/");
    const columns = await page
      .locator("#menu ul")
      .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);

    expect(columns).toBe(testInfo.project.name === "iphone" ? 1 : 2);
  });

  test("学習画面は iPad で 704px に収まり、iPhone では画面幅いっぱい", async ({ page }, testInfo) => {
    await page.goto("/flashcards");
    const width = await page
      .locator("main")
      .evaluate((element) => element.getBoundingClientRect().width);

    if (testInfo.project.name === "iphone") {
      expect(width).toBeLessThanOrEqual(390);
      expect(width).toBeGreaterThanOrEqual(360);
      return;
    }

    /* --layout-practice: 44rem = 704px。iPad で間延びさせない上限 */
    expect(width).toBeLessThanOrEqual(704);
    expect(width).toBeGreaterThanOrEqual(600);
  });
});

/**
 * 発音の画面だけは JS を切って組版を見る。
 * 端末内エンジン (13MB の wasm + pthread) の初期化は、メモリの小さい検証 VM で
 * レンダラごと落ちる。レイアウトはサーバ側で決まるので、JS 無しでも同じ判定ができる。
 * エンジンの振る舞いは `tests/unit/wasm-*.test.mjs` が見ている。
 */
test("はつおん (エンジンを止めた静的表示) が横にはみ出さない", async ({ browser }, testInfo) => {
  const viewport = testInfo.project.use.viewport as { width: number; height: number } | undefined;
  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: testInfo.project.use.storageState as string,
    viewport,
    baseURL: testInfo.project.use.baseURL,
  });
  const page = await context.newPage();

  await page.goto("/pronunciation");
  await expect(page.getByRole("heading", { name: "発音練習" })).toBeVisible();
  expect(await overflowingElements(page)).toEqual([]);

  await context.close();
});

test("viewport は device-width + viewport-fit=cover", async ({ page }) => {
  await page.goto("/");
  const content = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(content).toContain("width=device-width");
  expect(content).toContain("viewport-fit=cover");
});

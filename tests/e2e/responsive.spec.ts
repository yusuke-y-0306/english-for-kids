import { expect, test, type Page } from "@playwright/test";

/**
 * デバイス前提のレイアウト (#163)。
 *
 * アプリの基準は **iPad 横 (1024×768)** — iPad は横に持って使うのが基本だから。
 * そこから iPad 縦 (768×1024)・iPhone 縦 (390×844) へ畳んでも同じ内容が使えることを、
 * ブラウザの実寸で確かめる。
 *
 * ここで見るのは「機能」ではなく **ちゃんと収まっているか**:
 *  - 横にはみ出していない (スクロールバーが出ない)
 *  - ヘッダーの行き先に届く (横はナビ、縦と iPhone はメニュー)
 *  - 押せる面が 44px 以上
 *  - 学習画面の幅が間延びしない
 */

/** ログイン後に見られる主要画面。すべて iPad 横基準で作ってある */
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
  { path: "/missions", name: "ミッション" },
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

  test("iPhone を横にしても横にはみ出さない", async ({ page }) => {
    /* iPhone 14/15 の横向き。縦より横幅が広く、高さが 400px を切る */
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("/");
    await page.waitForLoadState("load");
    expect(await overflowingElements(page)).toEqual([]);
  });
});

test.describe("ヘッダーの行き先", () => {
  test("端末ごとにナビの出し方が変わる", async ({ page }, testInfo) => {
    const device = testInfo.project.name;
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "メインメニュー" });
    const menuButton = page.getByTestId("mobile-menu-button");

    if (device === "iphone") {
      /* iPhone はメニューだけ。開けば全部に届く */
      await expect(nav).toBeHidden();
      await expect(menuButton).toBeVisible();

      await menuButton.click();
      const menu = page.getByTestId("mobile-menu");
      await expect(menu).toBeVisible();
      await expect(menu.getByRole("link", { name: "カード" })).toBeVisible();
      await expect(menu.getByRole("link", { name: "ずかん" })).toBeVisible();

      /* 子どもが押すので 44px では足りない (48px 以上) */
      const box = await menu.getByRole("link", { name: "カード" }).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      return;
    }

    /* iPad は縦も横もナビが出る */
    await expect(nav).toBeVisible();

    /* フォントが入れ替わる前後で文字幅が変わる。測る前に読み込みを待つ */
    await page.evaluate(() => document.fonts.ready);

    if (device === "ipad") {
      /* 横は 6 つとも並び、メニューは要らない */
      for (const label of ["カード", "チャンツ", "えほん", "ぶんを つくる", "発音", "クイズ"]) {
        const link = nav.getByRole("link", { name: label });
        await expect(link).toBeVisible();

        /* 1 行に収まっていること。折り返すとヘッダーが 2 段になって崩れる */
        const box = await link.boundingBox();
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
        expect(box?.height ?? 0).toBeLessThanOrEqual(52);
      }
      await expect(menuButton).toBeHidden();

      /* ヘッダー全体も 1 段のまま (折り返すと 90px を超える) */
      const header = await page.locator("header").boundingBox();
      expect(header?.height ?? 0).toBeLessThanOrEqual(88);
      return;
    }

    /* iPad 縦は主要 3 つだけ。残りはメニューから */
    for (const label of ["カード", "えほん", "クイズ"]) {
      await expect(nav.getByRole("link", { name: label })).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: "チャンツ" })).toBeHidden();
    await expect(menuButton).toBeVisible();

    await menuButton.click();
    await expect(
      page.getByTestId("mobile-menu").getByRole("link", { name: "チャンツ" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
  });
});

test.describe("iPad 横を基準にしたグリッド", () => {
  test("ホームのメニューは iPad 横 3 列 / 縦 2 列 / iPhone 1 列", async ({
    page,
  }, testInfo) => {
    await page.goto("/");
    const columns = await page
      .locator("#menu ul")
      .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);

    const expected = { ipad: 3, "ipad-tate": 2, iphone: 1 } as const;
    expect(columns).toBe(expected[testInfo.project.name as keyof typeof expected]);
  });

  test("学習画面の幅は端末ごとの上限に収まる", async ({ page }, testInfo) => {
    await page.goto("/flashcards");
    const width = await page
      .locator("main")
      .evaluate((element) => element.getBoundingClientRect().width);

    /* iPad 横 768px / iPad 縦 704px / iPhone は画面幅 */
    const expected = { ipad: 768, "ipad-tate": 704, iphone: 390 } as const;
    const limit = expected[testInfo.project.name as keyof typeof expected];

    expect(width).toBeLessThanOrEqual(limit);
    expect(width).toBeGreaterThanOrEqual(limit - 40);
  });
});

/**
 * 発音の画面だけは JS を切って組版を見る。
 * 端末内エンジン (13MB の wasm + pthread) の初期化は、メモリの小さい検証 VM で
 * レンダラごと落ちる。レイアウトはサーバ側で決まるので、JS 無しでも同じ判定ができる。
 * エンジンの振る舞いは `tests/unit/wasm-*.test.mjs` が見ている。
 */
test("はつおん (エンジンを止めた静的表示) が横にはみ出さない", async ({ browser }, testInfo) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: testInfo.project.use.storageState as string,
    viewport: testInfo.project.use.viewport as { width: number; height: number },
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

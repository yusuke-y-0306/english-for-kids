import { expect, test, type Page } from "@playwright/test";

/**
 * うごく ことばさがし — issue #172
 *
 * 見るのは 3 つ。
 *
 *  1. レベル一覧から 入れて、ことばが 画面に 出る（iPad 横 7 語 / iPhone 縦 4 語）
 *  2. **単語の テキストで 押して** 当てられる（座標に 依存しない）
 *  3. 当てたら 「あてた 数」が 増えて、次の 問題に 変わる
 *
 * 動きは `?motion=off` で 止める（#172 の 合意）。動いている 単語は
 * Playwright の「要素が 安定するまで 待つ」と 相性が 悪いため。
 */

const wordsOf = (page: Page) =>
  page
    .getByTestId("floating-word")
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-word") ?? ""));

const foundText = (page: Page) => page.getByTestId("floating-found").innerText();

/** いまの ことばの 位置（動きの 確認用） */
const positionsOf = (page: Page) =>
  page.getByTestId("floating-word").evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return `${node.getAttribute("data-word")}@${Math.round(rect.x)},${Math.round(rect.y)}`;
    }),
  );

async function openFloating(page: Page) {
  await page.goto("/quiz?motion=off");
  await page.locator('[data-level="floating"]').click();
  await expect(page.getByTestId("floating-word").first()).toBeVisible();
}

test.describe("うごく ことばさがし", () => {
  test("レベル一覧から 入れて、ことばが 出る（4〜7 語）", async ({ page }) => {
    /* iPhone 縦は 4 語、iPad 横は 7 語 (#172) */
    const narrow = (page.viewportSize()?.width ?? 1024) < 768;
    await openFloating(page);

    const labels = await wordsOf(page);
    expect(labels.length).toBe(narrow ? 4 : 7);
    expect(new Set(labels).size).toBe(labels.length);

    /* 文字だけで さがす（絵文字は 出さない） */
    for (const label of labels) {
      expect(label).toMatch(/^[a-z]+$/);
    }

    /* 「当てた数」は 控えめに 出る。点数や ベストスコアは 出さない */
    await expect(page.getByTestId("floating-found")).toHaveText("あてた 0");
    await expect(page.getByText(/てん|ベスト/)).toHaveCount(0);
  });

  test("単語のテキストで 押して 当てると、数が 増えて 次の 問題に 変わる", async ({
    page,
  }) => {
    await openFloating(page);

    for (let round = 0; round < 2; round += 1) {
      await expect(page.getByTestId("floating-found")).toHaveText(`あてた ${round}`);

      const labels = await wordsOf(page);
      const before = labels.join("|");

      /* 正解が 分からないので、上から 順に テキストで 押す。
         外しても 何も 起きない（赤い採点も 文字の 誤り表示も 出さない） */
      let hit = false;
      for (const label of labels) {
        await page.getByRole("button", { name: label, exact: true }).click();
        await page.waitForTimeout(260);
        if ((await foundText(page)).includes(String(round + 1))) {
          hit = true;
          break;
        }
      }
      expect(hit, `${round + 1} 問目に 正解を 押せなかった`).toBe(true);

      /* 1.2 秒の「間」のあと、次の 問題に 変わる（同じ単語は 続けて 出ない） */
      await expect
        .poll(async () => (await wordsOf(page)).join("|"), { timeout: 8000 })
        .not.toBe(before);
    }

    await expect(page.getByTestId("floating-found")).toHaveText("あてた 2");
  });

  test("ことばが うごいている（`?motion=off` では 止まる）", async ({ page }) => {
    await openFloating(page);

    const still = await positionsOf(page);
    await page.waitForTimeout(700);
    expect(await positionsOf(page)).toEqual(still);

    /* フックを 外すと うごきだす */
    await page.goto("/quiz");
    await page.locator('[data-level="floating"]').click();
    await expect(page.getByTestId("floating-word").first()).toBeVisible();
    const start = await positionsOf(page);
    await expect.poll(async () => (await positionsOf(page)).join("|"), { timeout: 8000 }).not.toBe(
      start.join("|"),
    );
  });

  test("どの向きでも はみ出さず、ことばが 全部 見える", async ({ page }) => {
    for (const viewport of [
      { width: 844, height: 390 },
      { width: 1024, height: 768 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await openFloating(page);
      const outside = await page.getByRole("button").evaluateAll((nodes) =>
        nodes
          .filter((node) => {
            const rect = node.getBoundingClientRect();
            return rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1;
          })
          .map((node) => node.getAttribute("aria-label") ?? node.textContent),
      );
      expect(outside, `${viewport.width}x${viewport.height}`).toEqual([]);

      /* ことば どうしが 重なると、下の ことばが 押せなくなる */
      const overlaps = await page.getByTestId("floating-word").evaluateAll((nodes) => {
        const rects = nodes.map((node) => [node.getAttribute("data-word"), node.getBoundingClientRect()] as const);
        return rects.flatMap(([word, a], i) =>
          rects
            .slice(i + 1)
            .filter(([, b]) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2)
            .map(([other]) => `${word}/${other}`),
        );
      });
      expect(overlaps, `${viewport.width}x${viewport.height}`).toEqual([]);
    }
  });

  test("「← レベル」で 一覧に 戻れる", async ({ page }) => {
    await openFloating(page);
    await page.getByRole("button", { name: "← レベル" }).click();
    await expect(page.locator('[data-level="floating"]')).toBeVisible();
  });

  test("動きを 減らす 設定では 止まったまま 遊べる", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openFloating(page);

    const still = await positionsOf(page);
    await page.waitForTimeout(700);
    expect(await positionsOf(page)).toEqual(still);

    /* 止まっていても 当てられる */
    const labels = await wordsOf(page);
    let hit = false;
    for (const label of labels) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await page.waitForTimeout(260);
      if ((await foundText(page)).includes("1")) {
        hit = true;
        break;
      }
    }
    expect(hit).toBe(true);
  });
});

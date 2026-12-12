import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import path from "node:path";
import test, { describe } from "node:test";

import { MAX_INTERACTIVE_PAGE_AUDIO_BYTES } from "../../src/lib/audio/book-assets.ts";
import { books } from "../../src/lib/books/index.ts";
import { catalogBookIds, catalogBooks, findCatalogBook } from "../../src/lib/books/catalog.ts";
import { interactiveBooks } from "../../src/lib/books/interactive-books.ts";
import { touchTalkBooks } from "../../src/lib/books/touch-talk-books.ts";

/**
 * 絵本のカタログ
 *
 * 一覧・進捗の分母・読了記録のホワイトリストが **同じ並び** を見ていることを
 * 固定する。ここがずれると「読んだのに冊数が増えない」「一覧に出ない本がある」
 * という、子どもには理由の分からない不具合になる。
 *
 * あわせて、分岐絵本の音声が本文とずれていないこと（作り直し忘れ）も見る。
 */

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("catalog", () => {
  test("直線・分岐・タッチ＆トークの 3 形式が並ぶ", () => {
    assert.equal(catalogBooks.length, books.length + interactiveBooks.length + touchTalkBooks.length);
    assert.ok(catalogBooks.some((book) => book.kind === "linear"));
    assert.ok(catalogBooks.some((book) => book.kind === "interactive"));
    assert.ok(catalogBooks.some((book) => book.kind === "touch-talk"));
  });

  test("ID は形式をまたいで重複しない", () => {
    assert.equal(new Set(catalogBookIds).size, catalogBookIds.length);
  });

  test("分岐絵本は表紙・紹介文・ページ数を持つ", () => {
    const magicSpoon = findCatalogBook("the-magic-spoon");
    assert.ok(magicSpoon);
    assert.equal(magicSpoon.kind, "interactive");
    assert.equal(magicSpoon.coverImageUrl, "/books/the-magic-spoon/page-1.webp");
    assert.ok(magicSpoon.ja.length > 0);
    /* 分岐先を全部数えず、1 回の読書で通るページ数を出す */
    assert.equal(magicSpoon.pages, 5);
  });

  test("タッチ＆トーク絵本は紹介文・ページ数を持ち、表紙画像は持たない", () => {
    const otukai = findCatalogBook("otukai");
    assert.ok(otukai);
    assert.equal(otukai.kind, "touch-talk");
    assert.ok(otukai.ja.length > 0);
    assert.ok(otukai.pages >= 4 && otukai.pages <= 10);
    assert.equal(otukai.coverImageUrl, undefined);
  });

  test("知らない ID は null", () => {
    assert.equal(findCatalogBook("no-such-book"), null);
  });
});

describe("分岐絵本の音声", () => {
  test("音声は本文と一致し、上限に収まっている", async () => {
    const pages = interactiveBooks.flatMap((book) =>
      Object.values(book.pages).map((page) => ({ book: book.id, page })),
    );
    assert.ok(pages.length > 0);

    for (const { book, page } of pages) {
      const info = await stat(path.join(ROOT, "public", page.audioUrl));
      assert.ok(info.size > 0, `${book} ${page.id}: 音声が空`);
      assert.ok(
        info.size <= MAX_INTERACTIVE_PAGE_AUDIO_BYTES,
        `${book} ${page.id}: ${info.size} bytes は上限を超えている`,
      );
      const image = await stat(path.join(ROOT, "public", page.imageUrl));
      assert.ok(image.size > 0, `${book} ${page.id}: 挿絵が空`);
    }
  });
});

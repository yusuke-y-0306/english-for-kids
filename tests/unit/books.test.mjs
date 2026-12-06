import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test, { describe } from "node:test";

import { bookAudioPath } from "../../src/lib/audio/book-assets.ts";
import { buildBooks } from "../../src/lib/books/load.ts";
import { tokenizeBookText, unknownRateOf, unknownWordsIn } from "../../src/lib/books/words.ts";

/**
 * 絵本の検証 — issue #91
 *
 * 固定したいのは 3 つ。
 *
 * 1. 本文と音声の対応 (1 ページずつ、文が変わったら落ちる)
 * 2. 未知語率の数え方 (句読点・大文字小文字・延べ数)
 * 3. 実コンテンツ (3 冊 / 8〜12 ページ / 未知語 0%) がビルドと同じ規則を通ること
 */

const DIRECTORY = "content/books";
const REGISTRY = "src/lib/books/index.ts";
const PAGE = "The cat is big.";

function fixture(id = "cat-book") {
  const pages = Array.from({ length: 8 }, () => ({ emoji: "🐱", en: PAGE, ja: "ねこは おおきい。" }));
  const source = {
    path: `content/books/${id}.json`,
    data: {
      id,
      en: "Cat Book",
      title: "ねこの ほん",
      emoji: "🐱",
      ja: "ねこの おはなし。",
      tags: ["animals"],
      level: "pre-a1",
      pages,
    },
  };
  const manifest = {
    books: {
      [id]: {
        pages: pages.map((page, index) => ({
          src: bookAudioPath(id, index + 1),
          durationMs: 1500,
          text: page.en,
        })),
      },
    },
  };
  return { source, manifest };
}

describe("絵本のスキーマ", () => {
  test("正しい絵本はそのまま通る", () => {
    const { source, manifest } = fixture();
    const books = buildBooks([source], manifest);
    assert.equal(books.length, 1);
    assert.equal(books[0].pages.length, 8);
    assert.equal(books[0].pages[0].audio.src, "/audio/books/cat-book/1.mp3");
    assert.deepEqual(books[0].pages[0].tokens, ["the", "cat", "is", "big"]);
  });

  test("ページ数が 8 未満なら落ちる", () => {
    const { source, manifest } = fixture();
    source.data.pages = source.data.pages.slice(0, 7);
    manifest.books["cat-book"].pages = manifest.books["cat-book"].pages.slice(0, 7);
    assert.throws(() => buildBooks([source], manifest), /8〜12 ページ/);
  });

  test("1 ページ 1 文でない (句点が無い) なら落ちる", () => {
    const { source, manifest } = fixture();
    source.data.pages[0].en = "The cat is big";
    manifest.books["cat-book"].pages[0].text = "The cat is big";
    assert.throws(() => buildBooks([source], manifest), /\. ! \? のどれかで終えて/);
  });

  test("語数が多すぎるページは落ちる", () => {
    const { source, manifest } = fixture();
    const long = "The cat is big and the dog is small and fast.";
    source.data.pages[0].en = long;
    manifest.books["cat-book"].pages[0].text = long;
    assert.throws(() => buildBooks([source], manifest), /10 語まで/);
  });

  test("本文を直して音声を作り直していなければ落ちる", () => {
    const { source, manifest } = fixture();
    source.data.pages[0].en = "The dog is big.";
    assert.throws(() => buildBooks([source], manifest), /音声の文が本文と違います/);
  });

  test("音声のページ数が合わなければ落ちる", () => {
    const { source, manifest } = fixture();
    manifest.books["cat-book"].pages.pop();
    assert.throws(() => buildBooks([source], manifest), /ページ数が本文と違います/);
  });

  test("対応する本文が無い音声は落ちる (削除忘れ)", () => {
    const { source, manifest } = fixture();
    manifest.books["ghost"] = manifest.books["cat-book"];
    assert.throws(() => buildBooks([source], manifest), /対応する本文がない音声/);
  });

  test("未知フィールド (typo) は落ちる", () => {
    const { source, manifest } = fixture();
    source.data.pagess = source.data.pages;
    assert.throws(() => buildBooks([source], manifest), /未知のフィールド: pagess/);
  });

  test("image は任意で、あれば / 始まりの public パス", () => {
    const { source, manifest } = fixture();

    /* 無くても通る */
    assert.equal(buildBooks([source], manifest)[0].pages[0].image, undefined);

    /* / 始まりなら通る */
    source.data.pages[0].image = "/books/cat-book/1.webp";
    assert.equal(buildBooks([source], manifest)[0].pages[0].image, "/books/cat-book/1.webp");

    /* / 始まりでなければ落ちる */
    source.data.pages[0].image = "books/1.webp";
    assert.throws(() => buildBooks([source], manifest), /public パス/);
  });
});

describe("未知語の数え方", () => {
  test("句読点を落とし、小文字にそろえる", () => {
    assert.deepEqual(tokenizeBookText("Look! It is my cat."), ["look", "it", "is", "my", "cat"]);
    assert.deepEqual(tokenizeBookText("  "), []);
  });

  test("既知語彙に無い語だけを返す (重複なし・小文字)", () => {
    const known = new Set(["look", "it", "is", "my", "cat"]);
    assert.deepEqual(unknownWordsIn("Look! It is my cat.", known), []);
    assert.deepEqual(unknownWordsIn("Look! A dragon!", known), ["a", "dragon"]);
  });

  test("率は延べ語数で数える (未知語を 2 回使えば 2 語ぶん)", () => {
    const known = new Set(["the", "cat"]);
    const rate = unknownRateOf(
      [{ en: "The dragon." }, { en: "The dragon and the cat." }],
      known,
    );
    assert.equal(rate.total, 7);
    assert.equal(rate.unknown, 3); // dragon ×2 + and ×1
    assert.equal(rate.rate, 3 / 7);
    assert.deepEqual(rate.unknownWords, ["dragon", "and"]);
  });

  test("語が 0 なら率は 0", () => {
    assert.equal(unknownRateOf([{ en: "..." }], new Set()).rate, 0);
  });
});

describe("実コンテンツ", () => {
  async function loadReal() {
    const names = (await readdir(DIRECTORY))
      .filter((name) => name.endsWith(".json") && !name.startsWith("_"))
      .sort();
    const sources = [];
    for (const name of names) {
      const relative = path.posix.join(DIRECTORY, name);
      sources.push({
        path: relative,
        data: JSON.parse(await readFile(path.join(DIRECTORY, name), "utf8")),
      });
    }
    const manifest = JSON.parse(await readFile(path.join(DIRECTORY, "_audio.json"), "utf8"));
    return { names, books: buildBooks(sources, manifest) };
  }

  test("3 冊 / 各 8〜12 ページ / 1 ページ 1 文", async () => {
    const { books } = await loadReal();
    assert.equal(books.length, 3);
    for (const book of books) {
      assert.ok(book.pages.length >= 8 && book.pages.length <= 12, book.id);
      for (const page of book.pages) {
        assert.match(page.en, /[.!?]$/);
        assert.ok(page.tokens.length <= 10);
      }
    }
  });

  test("未知語率が 5% 以下 (既存語彙 + サイトワード)", async () => {
    const { books } = await loadReal();
    const { categories } = await import("../../src/lib/words.ts");
    const known = new Set();
    for (const category of categories) {
      for (const word of category.words) known.add(word.en.toLowerCase());
    }
    for (const book of books) {
      const rate = unknownRateOf(book.pages, known);
      assert.ok(rate.rate <= 0.05, `${book.id}: ${rate.unknownWords.join(", ")}`);
    }
  });

  test("registry.ts が全ファイルを読み、余計な参照も無い", async () => {
    const { names } = await loadReal();
    const registry = await readFile(REGISTRY, "utf8");
    for (const name of names) {
      assert.ok(registry.includes(`content/books/${name}`), `${name} が registry にない`);
    }
    const referenced = [...registry.matchAll(/content\/books\/([a-z0-9-]+)\.json/g)].map(
      (match) => `${match[1]}.json`,
    );
    assert.deepEqual([...new Set(referenced)].sort(), names);
  });
});

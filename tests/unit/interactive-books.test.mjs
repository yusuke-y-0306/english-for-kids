import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import path from "node:path";
import test, { describe } from "node:test";

import {
  buildInteractiveBook,
  endingCountOf,
} from "../../src/lib/books/interactive.ts";
import { interactiveBookSources, interactiveBooks } from "../../src/lib/books/interactive-books.ts";

/**
 * 分岐絵本の検証
 *
 * 固定したいのは 4 つ。
 *
 * 1. 分岐グラフ（行き止まり・一周・到達できないページ）
 * 2. 画像と音声の URL が規約どおりであること（生成側と URL を一致させる）
 * 3. 語彙 2〜3 語という制約（子どもが 1 ページで覚える量）
 * 4. 実コンテンツ (the-magic-spoon) がビルドと同じ規則を通ること
 */

const ID = "test-book";

function page(id, overrides = {}) {
  return {
    id,
    imageUrl: `/books/${ID}/${id}.webp`,
    audioUrl: `/audio/books/${ID}/${id}.mp3`,
    imagePrompt:
      "Children's picture book illustration, soft watercolor, warm pastel colors. Mia, a girl in a yellow dress, and Puff, a small green dragon. Scene: a cozy room.",
    englishText: "Mia opens the door.",
    japaneseText: "ミアがドアを開けます。",
    vocabulary: [
      { word: "open", meaning: "開ける" },
      { word: "door", meaning: "ドア" },
    ],
    ...overrides,
  };
}

function fixture(overrides = {}) {
  const pages = {
    "page-1": page("page-1", {
      choices: [
        { label: "Go left.", nextPageId: "page-2a" },
        { label: "Go right.", nextPageId: "page-2b" },
      ],
    }),
    "page-2a": page("page-2a", {
      choices: [
        { label: "Smile.", nextPageId: "page-3a" },
        { label: "Run.", nextPageId: "page-3b" },
      ],
    }),
    "page-2b": page("page-2b", {
      choices: [
        { label: "Smile.", nextPageId: "page-3a" },
        { label: "Run.", nextPageId: "page-3b" },
      ],
    }),
    "page-3a": page("page-3a"),
    "page-3b": page("page-3b"),
  };
  return {
    path: `content/books/${ID}.ts`,
    data: {
      id: ID,
      title: "Test Book",
      level: "CEFR A2",
      startPageId: "page-1",
      pages: { ...pages, ...overrides },
    },
  };
}

function rejects(source, pattern) {
  assert.throws(() => buildInteractiveBook(source), pattern);
}

describe("buildInteractiveBook", () => {
  test("正しいデータは通る", () => {
    const book = buildInteractiveBook(fixture());
    assert.equal(book.id, ID);
    assert.equal(book.startPageId, "page-1");
    assert.equal(endingCountOf(book), 2);
  });

  test("ファイル名と id が違えば落ちる", () => {
    const source = fixture();
    source.path = "content/books/other.ts";
    rejects(source, /ファイル名と id が一致しません/);
  });

  test("存在しないページへの選択肢は落ちる", () => {
    const source = fixture();
    source.data.pages["page-1"].choices[0].nextPageId = "page-9";
    rejects(source, /存在しないページ/);
  });

  test("選択肢が 2 つでなければ落ちる", () => {
    const source = fixture();
    source.data.pages["page-1"].choices = [{ label: "Go.", nextPageId: "page-2a" }];
    rejects(source, /選択肢は 2 つ/);
  });

  test("一周する選択肢は落ちる", () => {
    const source = fixture();
    source.data.pages["page-3a"] = page("page-3a", {
      choices: [
        { label: "Back.", nextPageId: "page-1" },
        { label: "Stay.", nextPageId: "page-3b" },
      ],
    });
    rejects(source, /一周しています/);
  });

  test("start から到達できないページは落ちる", () => {
    const source = fixture();
    source.data.pages["page-4"] = page("page-4");
    rejects(source, /到達できないページ/);
  });

  test("5 ページを超える分岐は落ちる", () => {
    const source = fixture();
    source.data.pages["page-3a"] = page("page-3a", {
      choices: [
        { label: "One.", nextPageId: "page-4a" },
        { label: "Two.", nextPageId: "page-4b" },
      ],
    });
    source.data.pages["page-3b"] = page("page-3b", {
      choices: [
        { label: "One.", nextPageId: "page-4a" },
        { label: "Two.", nextPageId: "page-4b" },
      ],
    });
    source.data.pages["page-4a"] = page("page-4a", {
      choices: [
        { label: "One.", nextPageId: "page-5a" },
        { label: "Two.", nextPageId: "page-5b" },
      ],
    });
    source.data.pages["page-4b"] = page("page-4b", {
      choices: [
        { label: "One.", nextPageId: "page-5a" },
        { label: "Two.", nextPageId: "page-5b" },
      ],
    });
    source.data.pages["page-5a"] = page("page-5a", {
      choices: [
        { label: "One.", nextPageId: "page-6a" },
        { label: "Two.", nextPageId: "page-6b" },
      ],
    });
    source.data.pages["page-5b"] = page("page-5b");
    source.data.pages["page-6a"] = page("page-6a");
    source.data.pages["page-6b"] = page("page-6b");
    rejects(source, /5 ページ目は最終ページにしてください/);
  });

  test("語彙は 2〜3 語", () => {
    const source = fixture();
    source.data.pages["page-1"].vocabulary = [{ word: "open", meaning: "開ける" }];
    rejects(source, /2〜3 語/);
  });

  test("語彙の重複は落ちる", () => {
    const source = fixture();
    source.data.pages["page-1"].vocabulary.push({ word: "Open", meaning: "開ける" });
    rejects(source, /重複/);
  });

  test("画像と音声の URL は規約どおり", () => {
    const source = fixture();
    source.data.pages["page-1"].imageUrl = "/images/page-1.webp";
    rejects(source, /規約と違います/);
  });

  test("imagePrompt が短すぎれば落ちる", () => {
    const source = fixture();
    source.data.pages["page-1"].imagePrompt = "a cat";
    rejects(source, /40 文字以上/);
  });

  test("未知のフィールドは落ちる", () => {
    const source = fixture();
    source.data.pages["page-1"].image = "typo.webp";
    rejects(source, /未知のフィールド/);
  });
});

describe("実コンテンツ", () => {
  test("content/books の .ts と registry が一致する", async () => {
    const files = (await readdir("content/books")).filter((name) => name.endsWith(".ts")).sort();
    const registered = interactiveBookSources.map((source) => path.basename(source.path)).sort();
    assert.deepEqual(registered, files);
  });

  test("すべての分岐絵本がビルドと同じ規則を通る", () => {
    assert.ok(interactiveBooks.length > 0);
    for (const book of interactiveBooks) {
      assert.equal(book.pages[book.startPageId].id, book.startPageId);
      assert.ok(endingCountOf(book) >= 1);
    }
  });
});

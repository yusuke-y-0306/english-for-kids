import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import path from "node:path";
import test, { describe } from "node:test";

import { buildTouchTalkBook } from "../../src/lib/books/touch-talk.ts";
import { touchTalkBookSources, touchTalkBooks } from "../../src/lib/books/touch-talk-books.ts";

/**
 * タッチ＆トーク絵本の検証
 *
 * 固定したいのは 5 つ。
 *
 * 1. ページ数（4〜10）とページ id の連番
 * 2. 正解オブジェクト（targetId）が 1 つ、必ず objects の中にあること
 * 3. タップ領域が重ならない座標（画面の端に寄らない・中心同士の距離）
 * 4. 音声 URL が規約どおりであること（生成側と URL を一致させる）
 * 5. ナレーション日本語・指示文がかなだけで書かれていること
 */

const ID = "test-book";

function page(n, overrides = {}) {
  return {
    id: `page-${n}`,
    audioUrl: `/audio/books/${ID}/page-${n}.mp3`,
    englishText: "Buddy goes to the shop.",
    japaneseText: "バディが おみせに いきます。",
    prompt: "ぎゅうにゅうを さわって！",
    targetId: "milk",
    background: "shop",
    objects: [
      { id: "milk", shape: "milk", x: 180, y: 240 },
      { id: "bread", shape: "bread", x: 500, y: 240 },
    ],
    ...overrides,
  };
}

function fixture(overrides = {}) {
  return {
    path: `content/touch-talk/${ID}.ts`,
    data: {
      id: ID,
      title: "テスト",
      en: "Test Book",
      level: "pre-a1",
      pages: [page(1), page(2), page(3), page(4)],
      ...overrides,
    },
  };
}

function rejects(source, pattern) {
  assert.throws(() => buildTouchTalkBook(source), pattern);
}

describe("buildTouchTalkBook", () => {
  test("正しいデータは通る", () => {
    const book = buildTouchTalkBook(fixture());
    assert.equal(book.id, ID);
    assert.equal(book.pages.length, 4);
    assert.equal(book.pages[0].targetId, "milk");
    assert.equal(book.pages[0].objects[0].scale, 1); // scale は既定 1
  });

  test("ファイル名と id が違えば落ちる", () => {
    const source = fixture();
    source.path = "content/touch-talk/other.ts";
    rejects(source, /ファイル名と id が一致しません/);
  });

  test("4 ページ未満は落ちる", () => {
    const source = fixture({ pages: [page(1), page(2), page(3)] });
    rejects(source, /4〜10 ページ/);
  });

  test("11 ページ以上は落ちる", () => {
    const source = fixture();
    source.data.pages = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => page(n));
    rejects(source, /4〜10 ページ/);
  });

  test("ページ id が連番でなければ落ちる", () => {
    const source = fixture();
    source.data.pages[0] = page(2);
    rejects(source, /連番のページ id/);
  });

  test("targetId が objects に無ければ落ちる", () => {
    const source = fixture();
    source.data.pages[0].targetId = "banana";
    rejects(source, /objects にない id/);
  });

  test("未知の形は落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[0].shape = "rocket";
    rejects(source, /知らない形/);
  });

  test("座標が画面外なら落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[0].x = 700;
    rejects(source, /60〜660/);
  });

  test("タップ領域が重なる配置は落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[1].x = 200; // milk(180,240) と近すぎ
    rejects(source, /近すぎます/);
  });

  test("audioUrl が規約と違えば落ちる", () => {
    const source = fixture();
    source.data.pages[0].audioUrl = "/audio/page-1.mp3";
    rejects(source, /規約と違います/);
  });

  test("オブジェクトの id が重複すれば落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[1] = { id: "milk", shape: "bread", x: 500, y: 240 };
    rejects(source, /id が重複しています/);
  });

  test("日本語に漢字が混ざると落ちる", () => {
    const source = fixture();
    source.data.pages[0].japaneseText = "バディが 店に いきます。";
    rejects(source, /ひらがな・カタカナだけ/);
  });

  test("未知のフィールドは落ちる", () => {
    const source = fixture();
    source.data.pages[0].image = "x.webp";
    rejects(source, /未知のフィールド/);
  });
});

describe("実コンテンツ", () => {
  test("content/touch-talk の .ts と registry が一致する", async () => {
    const files = (await readdir("content/touch-talk")).filter((n) => n.endsWith(".ts")).sort();
    const registered = touchTalkBookSources.map((s) => path.basename(s.path)).sort();
    assert.deepEqual(registered, files);
  });

  test("すべてのタッチ＆トーク絵本がビルドと同じ規則を通る", () => {
    assert.ok(touchTalkBooks.length >= 1);
    for (const book of touchTalkBooks) {
      assert.ok(book.pages.length >= 4 && book.pages.length <= 10);
      for (const page of book.pages) {
        assert.ok(page.objects.some((o) => o.id === page.targetId));
      }
    }
  });
});

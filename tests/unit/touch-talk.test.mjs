import assert from "node:assert/strict";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import test, { describe } from "node:test";

import { buildTouchTalkBook } from "../../src/lib/books/touch-talk.ts";
import { touchTalkBookSources, touchTalkBooks } from "../../src/lib/books/touch-talk-books.ts";

/**
 * タッチ＆トーク絵本の検証
 *
 * 固定したいのは 4 つ。
 *
 * 1. ページ数（1〜10）とページ id の連番
 * 2. 正解オブジェクト（targetId）が必ず objects の中にあること
 * 3. タップ領域（clip-path）が画像から切り抜ける値（0〜100）で、重ならないこと
 * 4. 画像・音声 URL が規約どおりであること
 */

const ID = "test-book";

function obj(id, word, overrides = {}) {
  return {
    id,
    word,
    clipTop: 10,
    clipRight: 60,
    clipBottom: 40,
    clipLeft: 10,
    originX: 30,
    originY: 50,
    ...overrides,
  };
}

function page(n, overrides = {}) {
  return {
    id: `page-${n}`,
    imageUrl: `/books/${ID}/page-${n}.png`,
    audioUrl: `/audio/books/${ID}/page-${n}.mp3`,
    englishText: "Can you find the milk?",
    japaneseText: "ぎゅうにゅうを さがしてね。",
    prompt: "ぎゅうにゅうを タッチして！",
    targetId: "milk",
    objects: [obj("milk", "Milk", { clipLeft: 10, clipRight: 50 }), obj("bread", "Bread", { clipLeft: 60, clipRight: 10 })],
    ...overrides,
  };
}

function fixture(overrides = {}) {
  return {
    path: `content/touch-talk/${ID}.ts`,
    data: { id: ID, title: "テスト", en: "Test Book", level: "pre-a1", pages: [page(1)], ...overrides },
  };
}

function rejects(source, pattern) {
  assert.throws(() => buildTouchTalkBook(source), pattern);
}

describe("buildTouchTalkBook", () => {
  test("正しいデータは通る", () => {
    const book = buildTouchTalkBook(fixture());
    assert.equal(book.id, ID);
    assert.equal(book.pages.length, 1);
    assert.equal(book.pages[0].targetId, "milk");
    assert.equal(book.pages[0].objects[0].word, "Milk");
  });

  test("ファイル名と id が違えば落ちる", () => {
    const source = fixture();
    source.path = "content/touch-talk/other.ts";
    rejects(source, /ファイル名と id が一致しません/);
  });

  test("11 ページ以上は落ちる", () => {
    const source = fixture();
    source.data.pages = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => page(n));
    rejects(source, /1〜10 ページ/);
  });

  test("ページ id が連番でなければ落ちる", () => {
    const source = fixture();
    source.data.pages[0] = page(2);
    rejects(source, /連番のページ id/);
  });

  test("targetId が objects に無ければ落ちる", () => {
    const source = fixture();
    source.data.pages[0].targetId = "cheese";
    rejects(source, /objects にない id/);
  });

  test("clip が範囲外なら落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[0].clipTop = 120;
    rejects(source, /0〜100/);
  });

  test("タップ領域が重なれば落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[1] = obj("bread", "Bread", { clipLeft: 15, clipRight: 40 });
    rejects(source, /重なっています/);
  });

  test("オブジェクトの id が重複すれば落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[1] = obj("milk", "Bread", { clipLeft: 60, clipRight: 10 });
    rejects(source, /id が重複しています/);
  });

  test("word が空なら落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[0].word = "  ";
    rejects(source, /空でない文字列/);
  });

  test("imageUrl が public パスでなければ落ちる", () => {
    const source = fixture();
    source.data.pages[0].imageUrl = "/images/shelf.png";
    rejects(source, /public パス/);
  });

  test("日本語に漢字が混ざると落ちる", () => {
    const source = fixture();
    source.data.pages[0].japaneseText = "ぎゅうにゅうを 探してね。";
    rejects(source, /ひらがな・カタカナだけ/);
  });

  test("未知のフィールドは落ちる", () => {
    const source = fixture();
    source.data.pages[0].image = "x.png";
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
      assert.ok(book.pages.length >= 1 && book.pages.length <= 10);
      for (const page of book.pages) {
        assert.ok(page.objects.some((o) => o.id === page.targetId));
      }
    }
  });

  test("挿絵と音声のファイルが存在する", async () => {
    for (const book of touchTalkBooks) {
      for (const page of book.pages) {
        const image = await stat(path.join("public", page.imageUrl));
        assert.ok(image.size > 0, `${page.imageUrl} が空`);
        const audio = await stat(path.join("public", page.audioUrl));
        assert.ok(audio.size > 0, `${page.audioUrl} が空`);
      }
    }
  });
});

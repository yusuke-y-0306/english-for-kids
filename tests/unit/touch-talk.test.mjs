import assert from "node:assert/strict";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import test, { describe } from "node:test";

import {
  buildTouchTalkBook,
  touchTalkWordAudioPath,
} from "../../src/lib/books/touch-talk.ts";
import { touchTalkBookSources, touchTalkBooks } from "../../src/lib/books/touch-talk-books.ts";

/**
 * タッチ＆トーク絵本の検証 — issue #155 / #158
 *
 * 固定したいのは 4 つ。
 *
 * 1. ページ数（1〜10）とページ id の連番
 * 2. 重ねる画像・背景・音声のパスが規約どおりであること
 * 3. タップ領域（left/top/width/height の %）が背景の中に収まり、重ならないこと
 * 4. 実コンテンツ（おつかい）の背景・モノの画像・単語音声がそろっていること
 */

const ID = "test-book";

function obj(id, word, overrides = {}) {
  return {
    id,
    word,
    imageUrl: `/books/${ID}/items/${id}.png`,
    left: 10,
    top: 10,
    width: 20,
    height: 30,
    ...overrides,
  };
}

function page(n, overrides = {}) {
  return {
    id: `page-${n}`,
    backgroundUrl: `/books/${ID}/shelf.jpg`,
    audioUrl: `/audio/books/${ID}/page-${n}.mp3`,
    englishText: "Tap the food on the shelf!",
    japaneseText: "たなの たべものを タッチしてね。",
    prompt: "たなの たべものを タッチしてね！",
    targetId: "milk",
    objects: [obj("milk", "Milk"), obj("bread", "Bread", { left: 50 })],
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
      pages: [page(1)],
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
    assert.equal(book.pages.length, 1);
    assert.equal(book.pages[0].objects[0].word, "Milk");
    assert.equal(book.pages[0].backgroundUrl, `/books/${ID}/shelf.jpg`);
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
    rejects(source, /objects にない id です/);
  });

  test("targetId が無ければ落ちる", () => {
    const source = fixture();
    delete source.data.pages[0].targetId;
    rejects(source, /空でない文字列/);
  });

  test("backgroundUrl が public パスでなければ落ちる", () => {
    const source = fixture();
    source.data.pages[0].backgroundUrl = "/images/shelf.jpg";
    rejects(source, /public パス/);
  });

  test("モノの imageUrl が public パスでなければ落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[0].imageUrl = "/images/milk.png";
    rejects(source, /public パス/);
  });

  test("背景の外にはみ出す配置は落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[1].left = 90;
    rejects(source, /背景の外にはみ出しています/);
  });

  test("タップ領域が重なる配置は落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[1].left = 20;
    rejects(source, /タップ領域が重なっています/);
  });

  test("オブジェクトの id が重複すれば落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[1] = obj("milk", "Bread", { left: 50 });
    rejects(source, /id が重複しています/);
  });

  test("モノは 2〜8 個", () => {
    const source = fixture();
    source.data.pages[0].objects = [obj("milk", "Milk")];
    rejects(source, /2〜8 個/);
  });

  test("word が空なら落ちる", () => {
    const source = fixture();
    source.data.pages[0].objects[0].word = "  ";
    rejects(source, /空でない文字列/);
  });

  test("audioUrl が規約と違えば落ちる", () => {
    const source = fixture();
    source.data.pages[0].audioUrl = "/audio/page-1.mp3";
    rejects(source, /規約と違います/);
  });

  test("日本語に漢字が混ざると落ちる", () => {
    const source = fixture();
    source.data.pages[0].japaneseText = "たなの 食べものを タッチしてね。";
    rejects(source, /ひらがな・カタカナだけ/);
  });

  test("未知のフィールドは落ちる", () => {
    const source = fixture();
    source.data.pages[0].image = "x.png";
    rejects(source, /未知のフィールド/);
  });

  test("単語の音声パスは /audio/books/<id>/words/<objectId>.mp3", () => {
    assert.equal(touchTalkWordAudioPath("otukai", "jam"), "/audio/books/otukai/words/jam.mp3");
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
      for (const p of book.pages) {
        assert.ok(p.objects.length >= 2);
      }
    }
  });

  test("背景・モノの画像・ページ音声・単語音声のファイルが存在する", async () => {
    for (const book of touchTalkBooks) {
      for (const p of book.pages) {
        const background = await stat(path.join("public", p.backgroundUrl));
        assert.ok(background.size > 0, `${p.backgroundUrl} が空`);
        const audio = await stat(path.join("public", p.audioUrl));
        assert.ok(audio.size > 0, `${p.audioUrl} が空`);
        for (const object of p.objects) {
          const image = await stat(path.join("public", object.imageUrl));
          assert.ok(image.size > 0, `${object.imageUrl} が空`);
          const word = await stat(path.join("public", touchTalkWordAudioPath(book.id, object.id)));
          assert.ok(word.size > 0, `${book.id} ${object.id}: 単語音声が空`);
        }
      }
    }
  });
});

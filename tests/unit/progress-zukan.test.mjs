import assert from "node:assert/strict";
import test, { describe } from "node:test";

import {
  MASTERY_THRESHOLDS,
  sealOf,
  zukanOf,
} from "../../src/lib/progress/summary.ts";

/**
 * ずかんの集計 — issue #92
 *
 * 固定したい主張:
 *  1. 新しい保存領域を作らず、`masteryOf()` だけで棚が組み上がる
 *  2. カテゴリ制覇は「全語おぼえた」のときだけ。1 語でも残れば seal にしない
 *  3. 語が 0 このカテゴリを「制覇」にしない (空の棚にシールを貼らない)
 *  4. 「あと何回で ⭐か」が正しい (おぼえた なら 0)
 *  5. 並び順は渡されたカテゴリ・語の順 (画面の並びが毎回変わらない)
 */

const category = (id, labels) => ({
  id,
  label: labels,
  emoji: "🐾",
  words: [
    { id: `${id}/a` },
    { id: `${id}/b` },
    { id: `${id}/c` },
  ],
});

const inputOf = ({ days = {}, words = {}, cards = {}, pronunciation = {} } = {}) => ({
  days,
  words,
  cards,
  pronunciation,
});

describe("sealOf", () => {
  test("全語おぼえたら制覇", () => {
    assert.equal(sealOf({ total: 3, mastered: 3 }), true);
  });

  test("1 語でも残れば制覇ではない", () => {
    assert.equal(sealOf({ total: 3, mastered: 2 }), false);
  });

  test("語が 0 このカテゴリは制覇にしない", () => {
    assert.equal(sealOf({ total: 0, mastered: 0 }), false);
  });
});

describe("zukanOf", () => {
  test("未学習なら全棚が 0 こで、語は渡した順に並ぶ", () => {
    const list = zukanOf(inputOf(), [category("animals", "動物")]);
    assert.equal(list.length, 1);
    const shelf = list[0];
    assert.equal(shelf.total, 3);
    assert.equal(shelf.mastered, 0);
    assert.equal(shelf.learning, 0);
    assert.equal(shelf.unseen, 3);
    assert.equal(shelf.seal, false);
    assert.deepEqual(
      shelf.words.map((word) => word.id),
      ["animals/a", "animals/b", "animals/c"],
    );
    for (const word of shelf.words) {
      assert.equal(word.level, "unseen");
      assert.equal(word.remainingCorrect, MASTERY_THRESHOLDS.correctForMastered);
      assert.deepEqual(word.pronunciation, { attempts: 0, ok: false });
    }
  });

  test("「あと何回で ⭐か」はクイズの正解数から引く", () => {
    const input = inputOf({ words: { "animals/a": { correct: 1 }, "animals/b": { correct: 2 } } });
    const shelf = zukanOf(input, [category("animals", "動物")])[0];
    const byId = Object.fromEntries(shelf.words.map((word) => [word.id, word]));
    assert.equal(byId["animals/a"].remainingCorrect, MASTERY_THRESHOLDS.correctForMastered - 1);
    assert.equal(byId["animals/b"].remainingCorrect, MASTERY_THRESHOLDS.correctForMastered - 2);
  });

  test("おぼえた語の remainingCorrect は 0", () => {
    const input = inputOf({
      words: { "animals/a": { correct: MASTERY_THRESHOLDS.correctForMastered } },
    });
    const shelf = zukanOf(input, [category("animals", "動物")])[0];
    const first = shelf.words.find((word) => word.id === "animals/a");
    assert.equal(first.level, "mastered");
    assert.equal(first.remainingCorrect, 0);
    assert.equal(shelf.mastered, 1);
  });

  test("発音だけでおぼえた語も棚に数える (#92)", () => {
    const input = inputOf({
      pronunciation: {
        "animals/b": {
          score: "ok",
          attempts: MASTERY_THRESHOLDS.pronunciationAttemptsForMastered,
        },
      },
    });
    const shelf = zukanOf(input, [category("animals", "動物")])[0];
    assert.equal(shelf.mastered, 1);
    assert.equal(shelf.learning, 0);
    assert.equal(
      shelf.words.find((word) => word.id === "animals/b").level,
      "mastered",
    );
  });

  test("全語おぼえたら制覇。1 語でも残れば違う", () => {
    const all = inputOf({
      words: {
        "animals/a": { correct: MASTERY_THRESHOLDS.correctForMastered },
        "animals/b": { correct: MASTERY_THRESHOLDS.correctForMastered },
        "animals/c": { correct: MASTERY_THRESHOLDS.correctForMastered },
      },
    });
    assert.equal(zukanOf(all, [category("animals", "動物")])[0].seal, true);

    const almost = inputOf({
      words: {
        "animals/a": { correct: MASTERY_THRESHOLDS.correctForMastered },
        "animals/b": { correct: MASTERY_THRESHOLDS.correctForMastered },
        "animals/c": { correct: 1 },
      },
    });
    const shelf = zukanOf(almost, [category("animals", "動物")])[0];
    assert.equal(shelf.seal, false);
    assert.equal(shelf.mastered, 2);
    assert.equal(shelf.learning, 1);
  });

  test("カードで見ただけの語は「れんしゅうちゅう」で、制覇に数えない", () => {
    const input = inputOf({ cards: { "animals/a": { views: 3 } } });
    const shelf = zukanOf(input, [category("animals", "動物")])[0];
    assert.equal(shelf.learning, 1);
    assert.equal(shelf.mastered, 0);
    assert.equal(shelf.seal, false);
  });

  test("語が 0 このカテゴリでも落ちない", () => {
    const shelf = zukanOf(inputOf(), [
      { id: "empty", label: "から", emoji: "🫙", words: [] },
    ])[0];
    assert.equal(shelf.total, 0);
    assert.equal(shelf.seal, false);
    assert.deepEqual(shelf.words, []);
  });

  test("カテゴリの外の記録は数えない", () => {
    const input = inputOf({
      words: { "unknown/word": { correct: MASTERY_THRESHOLDS.correctForMastered } },
    });
    const shelf = zukanOf(input, [category("animals", "動物")])[0];
    assert.equal(shelf.mastered, 0);
    assert.equal(shelf.seal, false);
  });

  test("棚の並び順は渡したカテゴリの順", () => {
    const list = zukanOf(inputOf(), [
      category("animals", "動物"),
      category("food", "たべもの"),
    ]);
    assert.deepEqual(
      list.map((shelf) => shelf.id),
      ["animals", "food"],
    );
  });
});

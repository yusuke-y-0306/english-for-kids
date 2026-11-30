import assert from "node:assert/strict";
import test, { describe } from "node:test";

import {
  applyBookRead,
  emptyProgressState,
  normalizeProgressState,
} from "../../src/lib/progress/state.ts";
import { summarizeBooks } from "../../src/lib/progress/summary.ts";

/**
 * 絵本の読了 — issue #91
 *
 * 「1 冊 = 1 回」を固定する。再読・再送で冊数が増えないこと、
 * 読書がその日の学習として残ること (ストリークに効くこと)。
 */

const DAY = "2026-11-30";
const NOW = "2026-11-30T01:00:00.000Z";

describe("applyBookRead", () => {
  test("初めて読んだ本は記録され、その日が学習日になる", () => {
    const state = applyBookRead(emptyProgressState(), { bookId: "cat-book", day: DAY, now: NOW });
    assert.deepEqual(state.books["cat-book"], { readAt: NOW });
    assert.equal(state.days[DAY].books.read, 1);
    assert.equal(state.lastStudyAt, NOW);
    assert.equal(state.longestStreak, 1);
  });

  test("同じ本を 2 回読んでも冊数は増えない (同じ参照を返す)", () => {
    const once = applyBookRead(emptyProgressState(), { bookId: "cat-book", day: DAY, now: NOW });
    const twice = applyBookRead(once, {
      bookId: "cat-book",
      day: DAY,
      now: "2026-11-30T02:00:00.000Z",
    });
    assert.equal(twice, once);
  });

  test("別の本は別に数える", () => {
    const once = applyBookRead(emptyProgressState(), { bookId: "cat-book", day: DAY, now: NOW });
    const twice = applyBookRead(once, { bookId: "dog-book", day: DAY, now: NOW });
    assert.equal(Object.keys(twice.books).length, 2);
    assert.equal(twice.days[DAY].books.read, 2);
  });

  test("保存済みの JSON から読了を復元する", () => {
    const state = normalizeProgressState({
      books: { "cat-book": { readAt: NOW }, broken: null },
    });
    assert.deepEqual(state.books, { "cat-book": { readAt: NOW } });
  });
});

describe("summarizeBooks", () => {
  test("用意されている絵本だけを数える (消えた本の記録は無視)", () => {
    const summary = summarizeBooks(
      { "cat-book": { readAt: NOW }, "old-book": { readAt: NOW } },
      ["cat-book", "dog-book"],
    );
    assert.equal(summary.read, 1);
    assert.equal(summary.total, 2);
    assert.deepEqual(summary.items, { "cat-book": NOW });
  });

  test("記録が無ければ 0 冊", () => {
    assert.deepEqual(summarizeBooks(undefined, ["cat-book"]), {
      read: 0,
      total: 1,
      items: {},
    });
  });
});

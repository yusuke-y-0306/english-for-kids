import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { needsFullNavigation } from "../../src/lib/security/navigation.ts";

/**
 * full reload が必要なページの判定 — issue #2
 *
 * CSP は文書ごとに固定なので、`'unsafe-eval'` を許可している発音練習へは
 * クライアント遷移で入ってはいけない。クエリ (`?word=dog`) 付きでも同じ判定にする。
 */
describe("needsFullNavigation", () => {
  test("発音練習は full reload する", () => {
    assert.equal(needsFullNavigation("/pronunciation"), true);
  });

  test("クエリ・ハッシュ付きでも full reload する", () => {
    assert.equal(needsFullNavigation("/pronunciation?word=dog"), true);
    assert.equal(needsFullNavigation("/pronunciation#top"), true);
  });

  test("他のページはクライアント遷移のまま", () => {
    assert.equal(needsFullNavigation("/"), false);
    assert.equal(needsFullNavigation("/chants"), false);
    assert.equal(needsFullNavigation("/pronunciation2"), false);
    assert.equal(needsFullNavigation("/books/pronunciation"), false);
  });
});

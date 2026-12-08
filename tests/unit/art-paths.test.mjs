import assert from "node:assert/strict";
import test, { describe } from "node:test";

import {
  ART_DIRECTORY,
  ART_MAX_BYTES,
  ART_VIEWBOX,
  artPathForId,
} from "../../src/lib/art/paths.ts";

/**
 * 単語イラストの置き場所 — issue #92
 *
 * ここで固定したいのは「ID からパスが決まる」こと。画面も CI (`art-check.mjs`) も
 * 同じ関数を通すので、置き場所の規則が 2 か所に分かれない。
 */

describe("artPathForId", () => {
  test("ID をそのまま public のパスにする", () => {
    assert.equal(artPathForId("animals/dog"), "/art/words/animals/dog.svg");
    assert.equal(artPathForId("food/apple"), "/art/words/food/apple.svg");
  });

  test("語彙の ID は小文字なので、そのままファイル名にできる (#87)", () => {
    assert.equal(artPathForId("sight-words/i"), "/art/words/sight-words/i.svg");
  });

  test("置き場所の定数と一致する", () => {
    assert.ok(artPathForId("animals/cat").startsWith(`${ART_DIRECTORY}/`));
  });
});

describe("イラストの規格", () => {
  test("キャンバスは 240 角で固定", () => {
    assert.equal(ART_VIEWBOX, "0 0 240 240");
  });

  test("1 枚の上限は 20KB", () => {
    assert.equal(ART_MAX_BYTES, 20 * 1024);
  });
});

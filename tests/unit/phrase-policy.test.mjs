import assert from "node:assert/strict";
import { register } from "node:module";
import test, { describe } from "node:test";
import { pathToFileURL } from "node:url";

register("./ts-loader.mjs", pathToFileURL(import.meta.filename));

/* 相対 import の拡張子を補う loader を先に登録してから、動的 import する */
const {
  checkPhraseStrength,
  isValidEmail,
  normalizeEmail,
  PHRASE_MIN_LENGTH,
} = await import("../../src/lib/auth/phrase-policy.ts");
const { formatRecoveryCode, normalizeRecoveryCode } = await import(
  "../../src/lib/auth/parents.ts"
);

/**
 * 管理フレーズの強度ポリシー (issue #165) のテスト。
 *
 * 「セキュリティ的に十分な強度」を 雰囲気で決めないために、
 * 拒否条件を 1 つずつ固定する。
 */

describe("管理フレーズの強度", () => {
  test("12 文字以上・2 種類以上の文字種なら通る", () => {
    assert.equal(checkPhraseStrength("kite-river-42-harbor").ok, true);
    assert.equal(checkPhraseStrength("ゆうすけの ひみつ 42").ok, true);
  });

  test("短すぎるものは落ちる", () => {
    const result = checkPhraseStrength("kite42");
    assert.equal(result.ok, false);
    assert.match(result.reason, new RegExp(String(PHRASE_MIN_LENGTH)));
  });

  test("長すぎるものは落ちる", () => {
    const result = checkPhraseStrength(`${"a1".repeat(80)}`);
    assert.equal(result.ok, false);
    assert.match(result.reason, /128/);
  });

  test("よく使われる弱い語は落ちる", () => {
    for (const phrase of [
      "my-password-9876",
      "the-passphrase-2026",
      "qwerty-uiop-1234",
      "あいことば-2026-desu",
    ]) {
      assert.equal(checkPhraseStrength(phrase).ok, false, phrase);
    }
  });

  test("文字種が 1 種類だけなら落ちる", () => {
    assert.equal(checkPhraseStrength("abcdefghijklmnop").ok, false);
    assert.equal(checkPhraseStrength("12345678901234").ok, false);
    assert.equal(checkPhraseStrength("あいうえおかきくけこさしす").ok, false);
  });

  test("同じ文字ばかりは落ちる", () => {
    assert.equal(checkPhraseStrength("aaaaaaaaaaaa1").ok, false);
    assert.equal(checkPhraseStrength("abababababab12").ok, false);
  });

  test("メールアドレスのローカル部を含むものは落ちる", () => {
    const result = checkPhraseStrength("yu-suke-2026-kite", "yu-suke@example.com");
    assert.equal(result.ok, false);
    assert.match(result.reason, /メールアドレス/);
  });

  test("全角・前後の空白は 正規化してから判定する", () => {
    assert.equal(checkPhraseStrength("　ｋｉｔｅ－ｒｉｖｅｒ－４２－ｈａｒｂｏｒ　").ok, true);
  });
});

describe("メールアドレスの正規化", () => {
  test("大文字・前後空白・全角をそろえる", () => {
    assert.equal(normalizeEmail("  Ｏｕｃｈｉ@Example.COM "), "ouchi@example.com");
  });

  test("形が変なら弾く", () => {
    assert.equal(isValidEmail("ouchi@example.com"), true);
    assert.equal(isValidEmail("ouchi@example"), false);
    assert.equal(isValidEmail("ouchi example.com"), false);
    assert.equal(isValidEmail("@example.com"), false);
  });
});

describe("リカバリーコード", () => {
  test("区切り・小文字・全角を吸収する", () => {
    assert.equal(normalizeRecoveryCode("abcd-efgh-jkmn-pqrs"), "ABCDEFGHJKMNPQRS");
    assert.equal(normalizeRecoveryCode("ＡＢＣＤ－ＥＦＧＨ"), "ABCDEFGH");
    assert.equal(normalizeRecoveryCode("abcd efgh jkmn pqrs"), "ABCDEFGHJKMNPQRS");
  });

  test("表示は 4 文字ずつに区切る", () => {
    assert.equal(formatRecoveryCode("ABCDEFGHJKMNPQRS"), "ABCD-EFGH-JKMN-PQRS");
  });
});

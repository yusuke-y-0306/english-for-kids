/**
 * 管理フレーズの強度ポリシー (issue #165)。
 *
 * **ブラウザからも import する** ので、ここには Node 専用の API を置かない
 * (画面で「なぜ弱いか」を先に出し、サーバーでも同じ判定をする)。
 */

import { normalizePassphrase } from "./passphrase";

export const PHRASE_MIN_LENGTH = 12;
export const PHRASE_MAX_LENGTH = 128;

/** よく使われる弱い語 (部分一致で拒否する) */
const WEAK_FRAGMENTS = [
  "password",
  "passphrase",
  "passwd",
  "letmein",
  "iloveyou",
  "qwerty",
  "asdfgh",
  "123456",
  "654321",
  "abcdef",
  "admin",
  "ぱすわーど",
  "あいことば",
  "ひみつのことば",
] as const;

const EMAIL_PATTERN = /^[^\s@]{1,64}@[^\s@.]+(?:\.[^\s@.]+)+$/;

/** メールアドレスの正規化 (NFKC・前後空白除去・小文字化) */
export function normalizeEmail(input: string): string {
  return input.normalize("NFKC").trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}

/** 文字種の数 (英大 / 英小 / 数字 / 記号 / ひらがな / カタカナ / 漢字) */
function countCharacterClasses(value: string): number {
  let classes = 0;
  if (/[a-z]/.test(value)) classes += 1;
  if (/[A-Z]/.test(value)) classes += 1;
  if (/[0-9]/.test(value)) classes += 1;
  if (/[!-/:-@[-`{-~]/.test(value)) classes += 1;
  if (/[\u3041-\u309F]/.test(value)) classes += 1;
  if (/[\u30A1-\u30FF]/.test(value)) classes += 1;
  if (/[\u3400-\u4DBF\u4E00-\u9FFF\u3005\u3006]/.test(value)) classes += 1;
  return classes;
}

export type PhraseCheck = { ok: true } | { ok: false; reason: string };

/**
 * 管理フレーズの強度チェック。
 *
 * 「十分な強度」を雰囲気で決めないために、拒否条件を明示する:
 *  - 12 文字未満
 *  - 128 文字超
 *  - よく使われる弱い語を含む
 *  - 使っている文字が 8 種類未満 (例: "aaaa...", "12341234...")
 *  - 文字種が 1 種類だけ (数字だけ / 英小文字だけ)
 *  - メールアドレスのローカル部を含む (推測されやすい)
 */
export function checkPhraseStrength(input: string, email?: string): PhraseCheck {
  const phrase = normalizePassphrase(input);

  if (phrase.length < PHRASE_MIN_LENGTH) {
    return {
      ok: false,
      reason: `管理フレーズは ${PHRASE_MIN_LENGTH} もじ いじょうにしてください`,
    };
  }
  if (phrase.length > PHRASE_MAX_LENGTH) {
    return {
      ok: false,
      reason: `管理フレーズは ${PHRASE_MAX_LENGTH} もじ までにしてください`,
    };
  }

  const lower = phrase.toLowerCase();
  const weak = WEAK_FRAGMENTS.find((fragment) => lower.includes(fragment));
  if (weak) {
    return { ok: false, reason: "よく つかわれる ことばが ふくまれています。べつの フレーズにしてください" };
  }

  if (new Set(phrase).size < 8) {
    return { ok: false, reason: "おなじ もじ ばかりです。もっと ちがう もじを つかってください" };
  }

  if (countCharacterClasses(phrase) < 2) {
    return { ok: false, reason: "すうじ・えいじ・ひらがな など、ちがう しゅるいの もじを まぜてください" };
  }

  if (email) {
    const local = normalizeEmail(email).split("@")[0] ?? "";
    if (local.length >= 4 && lower.includes(local)) {
      return { ok: false, reason: "メールアドレスから おもいつきやすい フレーズです。べつの フレーズにしてください" };
    }
  }

  return { ok: true };
}


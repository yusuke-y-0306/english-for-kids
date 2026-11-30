/**
 * 「🎤 いう」で発音練習へ送る語を選ぶ — issue #89
 *
 * 行の語を先頭から見て、**最初に出てくる語彙語**を送っていた。ところが
 * `My mother, my father.` は `my`、`In my house.` は `in` が先に当たり、
 * 機能語 (sight word / 前置詞) の練習画面に飛んでいた。
 * 子どもが発音する対象としては内容語のほうが意味があるので、
 * **機能語・前置詞は後回し**にして、内容語を優先する。
 *
 * 内容語が 1 つも無い行 (理論上は無い) のため、最初に当たった語は返せるように残す。
 */

/** 語彙の `pos` のうち、発音練習の対象にしたくないもの */
const DEFERRED_POS = new Set(["function", "preposition"]);

export type PracticeCandidate = {
  /** 表示・URL に使う正規の表記 (例: "Mother") */
  en: string;
  /** 語彙の品詞 (例: "noun" / "function" / "preposition") */
  pos: string;
};

/**
 * 行の語 (`tokens`) から発音練習に送る語を 1 つ選ぶ。
 *
 * @param tokens 行の語 (句読点は落ちている)
 * @param byLower 小文字の語 → 語彙の候補
 */
export function pickPracticeWord(
  tokens: readonly string[],
  byLower: ReadonlyMap<string, PracticeCandidate>,
): string | null {
  let deferred: string | null = null;
  for (const token of tokens) {
    const found = byLower.get(token.toLowerCase());
    if (!found) continue;
    if (!DEFERRED_POS.has(found.pos)) return found.en;
    deferred ??= found.en;
  }
  return deferred;
}

/**
 * 絵本の文を「語」に分ける — issue #91
 *
 * 未知語率の検査 (5% 以下) と、将来の語ハイライトで同じ切り方を使う。
 * 依存を持たない純粋な関数だけを置く (Node のテストから直接 import する)。
 */

/** 語として数える文字。英字とアポストロフィ (don't) だけ */
const WORD = /[a-z']+/g;

/**
 * 文 → 小文字の語の配列。句読点・数字は落とす。
 *
 * `Look!` → `look`、`I` → `i`。語彙側も小文字で比較する。
 */
export function tokenizeBookText(text: string): string[] {
  return (text.toLowerCase().match(WORD) ?? []).filter((word) => word !== "'");
}

/** 文のうち、既知語彙に無い語 (重複なし・小文字) */
export function unknownWordsIn(text: string, known: ReadonlySet<string>): string[] {
  const unknown: string[] = [];
  for (const word of tokenizeBookText(text)) {
    if (known.has(word)) continue;
    if (!unknown.includes(word)) unknown.push(word);
  }
  return unknown;
}

export type UnknownRate = {
  /** 全ページの語数 (重複も数える) */
  total: number;
  /** 未知語の延べ数 */
  unknown: number;
  /** 未知語率 (0〜1)。語が 0 なら 0 */
  rate: number;
  /** 出てきた未知語 (重複なし) */
  unknownWords: string[];
};

/**
 * 1 冊ぶんの未知語率。**延べ語数**で数える (同じ未知語を 3 回使えば 3 語ぶん)。
 * 「知っている語で書けているか」を見たいので、種類ではなく出現量で測る。
 */
export function unknownRateOf(pages: readonly { en: string }[], known: ReadonlySet<string>): UnknownRate {
  let total = 0;
  let unknown = 0;
  const unknownWords: string[] = [];
  for (const page of pages) {
    for (const word of tokenizeBookText(page.en)) {
      total += 1;
      if (known.has(word)) continue;
      unknown += 1;
      if (!unknownWords.includes(word)) unknownWords.push(word);
    }
  }
  return { total, unknown, rate: total === 0 ? 0 : unknown / total, unknownWords };
}

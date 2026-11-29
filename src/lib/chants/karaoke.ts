/**
 * カラオケ表示の純粋関数 — issue #89
 *
 * 「いま どの語を 歌っているか」の判定だけを持つ。DOM も時間も触らないので、
 * 単体テストで境界 (0ms / 語間の空白 / 最後の語のあと) を直接叩ける。
 */

/** 行の表示語とタイミング。`w` は句読点を落とした読み上げ語 */
export type ChantWordTiming = {
  w: string;
  /** 行の先頭からのミリ秒 */
  start: number;
  end: number;
};

/**
 * 行テキストを表示用の語に分ける。
 *
 * 音声側の WordBoundary は句読点を落として返すので、**同じ規則**で分けないと
 * 語数がずれる (ずれたら生成時に落とす)。アポストロフィは語内として残す。
 */
export function tokenizeLine(text: string): string[] {
  return text.match(/[A-Za-z']+/g) ?? [];
}

/** 句読点を落として比較用に揃える (`Cat,` → `cat`) */
export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[^a-z']/g, "");
}

/**
 * `ms` の時点で光らせる語の添字。まだ始まっていなければ `-1`。
 *
 * 語と語のあいだの無音では **直前の語** を光らせたままにする
 * (毎フレーム消えるとチカチカして読みにくい)。
 */
export function activeWordIndex(words: readonly ChantWordTiming[], ms: number): number {
  let active = -1;
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    if (word.start <= ms) active = index;
    else break;
  }
  return active;
}

/** 行の終わり (最後の語の end)。音声の長さが取れないときの代替 */
export function lineEndMs(words: readonly ChantWordTiming[]): number {
  return words.length === 0 ? 0 : words[words.length - 1].end;
}

/** 進捗の割合 (0〜1)。プログレスバー用。音声の duration が取れないときに使う */
export function lineProgress(words: readonly ChantWordTiming[], ms: number): number {
  const end = lineEndMs(words);
  if (end <= 0) return 0;
  return Math.min(1, Math.max(0, ms / end));
}

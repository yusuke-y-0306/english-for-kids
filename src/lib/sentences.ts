/**
 * 単語並べ替え（文章作成）の判定 — issue #10 / #14 / #90 / #170
 *
 * タスク（文型）そのものは `conversation.ts` が語彙から生成する（#90）。
 * ここは「与えられた単語列が正しい文か」を判定する薄い層だけを持つ。
 *
 * 判定は `validateSentence`（role → 句の圧縮 → 文型正規表現 + a/an・主語と be の一致）
 * に任せる（#170）。文型を列挙しなくても、語彙スロットの複数候補や
 * 副詞の位置違い（Today I like apples. / I like apples today.）を正解にできる。
 */

import type { GeneratedTask } from "./conversation.ts";
import { validateSentence, type WordItem } from "./grammar/sentence-validation.ts";

/** 単語ならべかえタスク。`conversation.ts` の生成形をそのまま使う */
export type Task = GeneratedTask;

/* ------------------------------------------------------------------ *
 * 判定
 * ------------------------------------------------------------------ */

export type AnswerVerdict =
  | "correct" // 文法的に正しく、質問への返事としても通る
  | "missing-required" // 必須のカードが足りない
  | "grammar" // 文型は合っているが文法ルール違反（a/an、主語と be の不一致）
  | "wrong-order" // 使う単語は合っているが語順が違う
  | "wrong-words"; // 使う単語の選び方が違う

export type Judgment = {
  verdict: AnswerVerdict;
  /** 子供に見せる補足（文法エラーの説明など） */
  detail?: string;
  /** 一致した文型（デバッグ用） */
  patternId?: string;
};

/**
 * こたえを判定する。
 * 必須単語 → 句の圧縮 → 文型正規表現 → 文法ルールの順で見る。
 */
export function judgeAnswer(task: Task, answer: WordItem[]): Judgment {
  const result = validateSentence(answer, task);
  return {
    verdict: result.verdict,
    detail: result.detail,
    patternId: result.isCorrect ? task.id : undefined,
  };
}

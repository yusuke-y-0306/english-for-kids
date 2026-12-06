/**
 * 単語並べ替え（文章作成）の判定 — issue #10 / #14 / #90
 *
 * タスク（文型）そのものは `conversation.ts` が語彙から生成する（#90）。
 * ここは「与えられた単語列が正しい文か」を判定する薄い層だけを持つ。
 *
 * 判定は `GrammarChecker`（文法パターン照合 + 主語/be の一致 + a/an）に任せる。
 * これにより、たとえば「I have a dog」も「I have a big dog」も列挙しなくても
 * 正解になる（issue #14）。#90 では語彙スロットが複数の語を持つので、
 * 「I like apple」も「I like banana」も同じ文型の正解になる。
 */

import { GrammarChecker } from "./grammar/GrammarChecker";
import type { GeneratedTask } from "./conversation.ts";

/** 単語ならべかえタスク。`conversation.ts` の生成形をそのまま使う */
export type Task = GeneratedTask;

/* ------------------------------------------------------------------ *
 * 判定
 * ------------------------------------------------------------------ */

export type AnswerVerdict =
  | "correct" // 文法的に正しく、質問への返事としても通る
  | "grammar" // 文型は合っているが文法ルール違反（a/an、主語と be の不一致）
  | "wrong-order" // 使う単語は合っているが語順が違う
  | "wrong-words"; // 使う単語の選び方が違う

export type Judgment = {
  verdict: AnswerVerdict;
  /** 子供に見せる補足（文法エラーの説明など） */
  detail?: string;
  /** 一致した文法パターン（デバッグ用） */
  patternId?: string;
};

/**
 * こたえを判定する。
 * 文法パターンに合致し、かつ文法ルール（主語と be の一致 / a・an）を満たせば正解。
 */
export function judgeAnswer(task: Task, answer: string[]): Judgment {
  const checker = new GrammarChecker(task.patterns);
  const result = checker.check(answer);

  if (result.ok) return { verdict: "correct", patternId: result.patternId };

  if (result.issue) {
    return { verdict: "grammar", detail: result.issue.message };
  }

  const orderHint = checker.findOrderHint(answer);
  if (orderHint) return { verdict: "wrong-order" };

  return { verdict: "wrong-words" };
}

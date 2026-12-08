import { getUserContent } from "@/lib/auth/content";
import { normalizePronunciationState, type PronunciationState } from "@/lib/speech/pronunciation-store";
import { allWordIds, categories } from "@/lib/words";
import { dayKeyOf } from "./day";
import { normalizeProgressState, type ProgressState } from "./state";
import { streakOf } from "./streak";
import { catalogBookIds } from "@/lib/books/catalog";
import {
  summarizeBooks,
  summarizeCategories,
  summarizeDaily,
  summarizeWords,
  type BookProgress,
  type CategoryProgress,
  type DailySlice,
  type ProgressInput,
  type WordMastery,
} from "./summary";

/**
 * 進捗スナップショット — 画面 (#68) と API (#67) が共有する「1 回分の集計」
 *
 * 同じ組み立てを 2 か所に書くと、片方だけ直して数字がずれる。ここで 1 回だけ
 * ファイルを読み、`summary.ts` / `streak.ts` の純粋関数に渡して組み立てる。
 * 画面も API も **この関数を通す** ので、表示と JSON が食い違わない。
 *
 * `userId` は呼び出し側 (Route Handler / Server Component) がセッションから
 * 取った値を渡すこと。リクエストの値をそのまま通すと他人の履歴を読める (IDOR)。
 */

export type ProgressStreak = {
  current: number;
  longest: number;
  studiedToday: boolean;
  lastStudyDay: string | null;
};

export type ProgressSnapshot = {
  /** JST の今日 (`YYYY-MM-DD`) */
  today: string;
  /** 直近 N 日の系列 (古い順・最後が today) */
  days: DailySlice[];
  streak: ProgressStreak;
  /** 手を付けた単語だけ (words.ts の並び順) */
  words: Record<string, WordMastery>;
  categories: CategoryProgress[];
  /** 発音の累計 (正は発音ストア。#66 の分担) */
  pronunciation: { totalAttempts: number; lastAttemptAt: string | null };
  /** 絵本の読了 (issue #91) */
  books: BookProgress;
};

export type SnapshotOptions = {
  /** 直近何日ぶんか。未指定なら既定 (7)。1〜90 にクランプされる */
  days?: unknown;
  /** テスト用に「今日」を固定する。通常は省略 (JST の今日) */
  today?: string;
};

/** 1 ユーザーぶんの生データ (正規化済み) と集計の入力 */
type ProgressSources = {
  state: ProgressState;
  pronunciation: PronunciationState;
  input: ProgressInput;
};

/** ファイルを 1 回だけ読んで、進捗と発音の正規化済みの状態を作る */
async function readProgressSources(userId: string): Promise<ProgressSources> {
  const content = await getUserContent(userId);
  const state = normalizeProgressState(content.data.progress);
  const pronunciation = normalizePronunciationState(content.data.pronunciation);

  /* 入力は「どこに何が正か」を 1 か所にまとめて渡す (summary.ts は import を持たない) */
  const input: ProgressInput = {
    days: state.days,
    words: state.words,
    cards: state.cards,
    pronunciation: pronunciation.byWord,
  };

  return { state, pronunciation, input };
}

/**
 * 集計の入力だけを読む (画面が `summary.ts` の純粋関数を直接使うとき用)。
 *
 * ずかん (#92) のように「スナップショットの形にはめない」画面が、
 * `loadProgressSnapshot()` と **同じ経路** で数字を作るために公開している。
 * ここを別実装にすると、進捗ページと図鑑で「おぼえた」が食い違う。
 */
export async function loadProgressInput(
  userId: string,
): Promise<ProgressInput> {
  const { input } = await readProgressSources(userId);
  return input;
}

/** 1 ユーザーぶんの進捗を集計する (ファイルは 1 回だけ読む) */
export async function loadProgressSnapshot(
  userId: string,
  options: SnapshotOptions = {},
): Promise<ProgressSnapshot> {
  const { state, pronunciation, input } = await readProgressSources(userId);
  const today = options.today ?? dayKeyOf();

  const streak = streakOf(state.days, today);

  return {
    today,
    days: summarizeDaily(input, { days: options.days, today }),
    streak: {
      current: streak.current,
      /* 保存値は保持期間 (400 日) より前の記録を持っていることがあるので長い方を採る */
      longest: Math.max(state.longestStreak, streak.longest),
      studiedToday: streak.studiedToday,
      lastStudyDay: streak.lastStudyDay,
    },
    words: summarizeWords(input, allWordIds()),
    categories: summarizeCategories(input, categories),
    pronunciation: {
      totalAttempts: pronunciation.totalAttempts,
      lastAttemptAt: pronunciation.lastAttemptAt,
    },
    books: summarizeBooks(state.books, catalogBookIds),
  };
}

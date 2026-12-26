/**
 * ミッションの進み方（出題の組み立てと採点）— issue #177
 *
 * 画面（A: 通常 / B: ゲーム）に依存しない **純粋関数だけ**。
 * 実行時の import は型だけ（Node の type stripping で直接テストするため）。
 *
 * 乱数は `seed` を受け取って決める。同じ seed なら同じ出題になるので、テストで固定できる。
 * 画面側は START / RESTART のときだけ `Date.now()` を渡す
 * （サーバー描画のときに乱数を使うと、ハイドレーションが食い違うため）。
 */

import type { Mission, MissionItem } from "./mission.ts";

/** mulberry32: 小さくて速い、seed 付きの乱数。0 以上 1 未満を返す */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 正解 1 つ + まちがい 2 つを選び、並べ順を決める。
 * 返すのは重複のない 3 つの id（正解の位置は seed で変わる）。
 */
export function pickChoices(
  items: readonly Pick<MissionItem, "id" | "group">[],
  targetId: string,
  rng: () => number,
  count = 3,
): string[] {
  const others = items.map((item) => item.id).filter((id) => id !== targetId);
  if (others.length < count - 1) throw new Error("まちがいの候補が足りません");
  /* Fisher-Yates */
  for (let i = others.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  /* 答えにまとまりがあれば、同じまとまりを先に（"with cheese" まで聞かないと選べないように） */
  const group = items.find((item) => item.id === targetId)?.group;
  const near = new Set(group ? items.filter((item) => item.group === group).map((item) => item.id) : []);
  const choices = [...others.filter((id) => near.has(id)), ...others.filter((id) => !near.has(id))].slice(
    0,
    count - 1,
  );
  const position = Math.floor(rng() * count);
  choices.splice(position, 0, targetId);
  return choices;
}

export type MissionPhase = "intro" | "asking" | "answered" | "finished";

export type MissionState = {
  phase: MissionPhase;
  /** 0 始まり。いま何問目か */
  stepIndex: number;
  /** いまの問題の絵カード（item id） */
  choices: string[];
  /** 選んだカード（answered のとき） */
  chosenId: string | null;
  correct: boolean | null;
  /** 正解した数（1 問につき 1 回だけ数える） */
  score: number;
  seed: number;
};

export type MissionAction =
  | { type: "START"; seed: number }
  | { type: "CHOOSE"; id: string }
  | { type: "NEXT" }
  | { type: "RESTART"; seed: number };

export const initialMissionState: MissionState = {
  phase: "intro",
  stepIndex: 0,
  choices: [],
  chosenId: null,
  correct: null,
  score: 0,
  seed: 0,
};

function choicesFor(mission: Mission, seed: number, stepIndex: number): string[] {
  const step = mission.steps[stepIndex];
  /* 問ごとに seed をずらす（同じ並びが続かないように） */
  return pickChoices(mission.items, step.targetId, mulberry32(seed + stepIndex * 7919));
}

function begin(mission: Mission, seed: number): MissionState {
  return {
    phase: "asking",
    stepIndex: 0,
    choices: choicesFor(mission, seed, 0),
    chosenId: null,
    correct: null,
    score: 0,
    seed,
  };
}

export function missionReducer(
  mission: Mission,
  state: MissionState,
  action: MissionAction,
): MissionState {
  switch (action.type) {
    case "START":
      return state.phase === "intro" ? begin(mission, action.seed) : state;
    case "RESTART":
      return begin(mission, action.seed);
    case "CHOOSE": {
      /* 答えたあとのタップ（ダブルタップ）は無視する */
      if (state.phase !== "asking") return state;
      if (!state.choices.includes(action.id)) return state;
      const correct = action.id === mission.steps[state.stepIndex].targetId;
      return {
        ...state,
        phase: "answered",
        chosenId: action.id,
        correct,
        score: state.score + (correct ? 1 : 0),
      };
    }
    case "NEXT": {
      if (state.phase !== "answered") return state;
      const nextIndex = state.stepIndex + 1;
      if (nextIndex >= mission.steps.length) {
        return { ...state, phase: "finished", chosenId: null, correct: null };
      }
      return {
        ...state,
        phase: "asking",
        stepIndex: nextIndex,
        choices: choicesFor(mission, state.seed, nextIndex),
        chosenId: null,
        correct: null,
      };
    }
    default:
      return state;
  }
}

/**
 * いま着ている服の絵。終わった問いのうち、いちばん新しい `wearUrl` を返す。まだ着ていなければ null。
 * まちがえても正解を見せて着せる（責めずに、必ず支度が終わる）— issue #188
 */
export function wearingOf(
  steps: readonly { wearUrl?: string }[],
  state: Pick<MissionState, "phase" | "stepIndex">,
): string | null {
  const done =
    state.phase === "finished"
      ? steps.length
      : state.phase === "intro"
        ? 0
        : state.stepIndex + (state.phase === "answered" ? 1 : 0);
  return steps.slice(0, done).findLast((step) => step.wearUrl)?.wearUrl ?? null;
}

/** 結果のひとこと。0 問でも責めない */
export function resultLine(score: number, total: number): string {
  if (score >= total) return "ぜんぶ せいかい！ すごいね！";
  if (score >= total - 1) return "あと すこし！ もういちど やってみよう！";
  return "よく がんばったね！ もういちど やってみよう！";
}

/** 答えのあとに見せる日本語の一言（例: "milk は ぎゅうにゅう だよ"） */
export function jaLine(item: Pick<MissionItem, "word" | "ja">): string {
  return `${item.word.toLowerCase()} は ${item.ja} だよ`;
}

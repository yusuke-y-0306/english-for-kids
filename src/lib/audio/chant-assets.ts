/**
 * チャンツ音声アセットの置き場所と予算 — issue #89
 *
 * チャンツは「1 行 = 1 ファイル」で持つ (行ごとにハイライトを合わせるため)。
 * パスの規則は `chantAudioPath()` に閉じ込め、生成スクリプト・検査・画面が
 * 同じ関数を使う。単語音声 (`audio-assets.ts`) とは別のディレクトリに置く。
 */

/** 音声を置くディレクトリ (public からのパス) */
export const CHANT_AUDIO_DIRECTORY = "/audio/chants";

/** 1 行あたりの上限。8 語・ゆっくり版でも 40KB 程度なので、120KB は破損の検出線 */
export const MAX_CHANT_LINE_AUDIO_BYTES = 120 * 1024;

/**
 * チャンツ全体の合計上限。
 *
 * 8 チャンツ × 8 行 × 2 速度 = 128 ファイル。実測はおよそ 1.5MB。
 * チャンツを増やすときは、この上限と `docs/chants.md` を一緒に見直す。
 */
export const MAX_TOTAL_CHANT_AUDIO_BYTES = 3 * 1024 * 1024;

/** 話す速さ。単語音声と同じ「ふつう」と、チャンツ用の「ゆっくり」 */
export const CHANT_SPEEDS = ["normal", "slow"] as const;
export type ChantSpeed = (typeof CHANT_SPEEDS)[number];

const CHANT_ID = /^[a-z][a-z0-9-]*$/;

/** チャンツ ID + 行番号 (1 始まり) + 速度 → public パス */
export function chantAudioPath(id: string, lineNumber: number, speed: ChantSpeed): string {
  if (!CHANT_ID.test(id)) {
    throw new Error(`invalid chant id: "${id}"`);
  }
  if (!Number.isInteger(lineNumber) || lineNumber < 1) {
    throw new Error(`invalid chant line number: ${lineNumber}`);
  }
  return `${CHANT_AUDIO_DIRECTORY}/${id}/${lineNumber}-${speed}.mp3`;
}

/** リポジトリ内の実ファイルパス (`public` を含む) */
export function chantAudioFile(id: string, lineNumber: number, speed: ChantSpeed): string {
  return `public${chantAudioPath(id, lineNumber, speed)}`;
}

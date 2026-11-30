/**
 * 絵本の音声アセットの置き場所と予算 — issue #91
 *
 * 純粋な定数とパス計算だけを置く (DOM も fs も触らない)。生成スクリプト、
 * CI の検査、画面が **同じ規則** を共有するため。
 *
 * 1 ページ = 1 mp3。通し読みはページの mp3 を順に鳴らす (別ファイルを作らない) ので、
 * 音声とページ表示が必ず一致する。
 */

/** 音声を置くディレクトリ (public からのパス) */
export const BOOK_AUDIO_DIRECTORY = "/audio/books";

/**
 * 1 ページの上限。1 文 (最長でも 10 語) なので 60KB で十分。
 * 壊れた・長すぎるファイルの検出線として使う。
 */
export const MAX_BOOK_PAGE_AUDIO_BYTES = 60 * 1024;

/** 全冊ぶんの合計上限 (3 冊 × 10 ページ × ~20KB = 約 0.6MB を見込む) */
export const MAX_TOTAL_BOOK_AUDIO_BYTES = 2 * 1024 * 1024;

const BOOK_ID = /^[a-z][a-z0-9-]*$/;

/** 絵本 ID → ページ音声の public パス (`/audio/books/<id>/<ページ番号>.mp3`) */
export function bookAudioPath(id: string, pageNumber: number): string {
  if (!BOOK_ID.test(id)) {
    throw new Error(`invalid book id for audio: "${id}"`);
  }
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    throw new Error(`invalid page number: ${pageNumber}`);
  }
  return `${BOOK_AUDIO_DIRECTORY}/${id}/${pageNumber}.mp3`;
}

/** 絵本 ID → リポジトリ内の実ファイルパス (`public` を含む) */
export function bookAudioFile(id: string, pageNumber: number): string {
  return `public${bookAudioPath(id, pageNumber)}`;
}

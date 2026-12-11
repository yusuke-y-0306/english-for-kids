/**
 * どのカテゴリのイラストが「そろっている」か — issue #92
 *
 * ずかんの棚は、**絵が 100% そろったカテゴリだけ** 出す。絵の無いタイルを
 * シルエットで埋めると「まだ 描いていない」と「まだ 集めていない」が見分けられず、
 * 子どもには「壊れている」に見えるため。
 *
 * この定数が唯一の正:
 *  - 画面 (`/zukan`) はここに載っている棚だけを出す
 *  - CI (`scripts/art-check.mjs`) はここに載っているカテゴリの絵が全部あるかを検査する
 *
 * なので「ART_READY_CATEGORIES に足す」= 「その棚を公開する」と同じ意味になる。
 * 描き終わったカテゴリから足していき、16 カテゴリ揃ったら `playCategories` 全部を並べる。
 *
 * ここは **import を持たない** (純粋な定数だけ) ので、`node --test` からも
 * `scripts/art-check.mjs` からも同じ値を見られる。
 */

/**
 * 絵がそろっていて、ずかんに出すカテゴリ。
 * パイロットは「どうぶつ」だけ。
 */
export const ART_READY_CATEGORIES: readonly string[] = ["animals"];

/** このカテゴリの棚を出してよいか */
export function isArtReady(categoryId: string): boolean {
  return ART_READY_CATEGORIES.includes(categoryId);
}

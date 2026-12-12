import { bookData as otukai } from "../../../content/touch-talk/otukai.ts";
import {
  buildTouchTalkBooks,
  type TouchTalkBook,
  type TouchTalkBookSource,
} from "./touch-talk.ts";

/**
 * タッチ＆トーク絵本の一覧 — issue #155
 *
 * 挿絵は SVG（コードで描く）なので、ここでは束ねるだけ。
 * 追加したらこの配列に 1 行足すこと（`npm run books:check` と
 * `tests/unit/touch-talk.test.mjs` がディレクトリとの一致を検査する）。
 */
export const touchTalkBookSources: TouchTalkBookSource[] = [
  { path: "content/touch-talk/otukai.ts", data: otukai },
];

export const touchTalkBooks: TouchTalkBook[] = buildTouchTalkBooks(touchTalkBookSources);

/** ID からタッチ＆トーク絵本を引く。無ければ null */
export function findTouchTalkBook(id: string): TouchTalkBook | null {
  return touchTalkBooks.find((book) => book.id === id) ?? null;
}

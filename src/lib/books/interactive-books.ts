import { bookData as theMagicSpoon } from "../../../content/books/the-magic-spoon.ts";
import {
  buildInteractiveBooks,
  type InteractiveBook,
  type InteractiveBookSource,
} from "./interactive.ts";

/**
 * 分岐する絵本の一覧
 *
 * 画像・音声のパスはデータ側に URL として書いてあるので、ここでは束ねるだけ。
 * 追加したらこの配列に 1 行足すこと（`npm run books:check` が
 * ディレクトリとの一致を検査する）。
 */
export const interactiveBookSources: InteractiveBookSource[] = [
  { path: "content/books/the-magic-spoon.ts", data: theMagicSpoon },
];

export const interactiveBooks: InteractiveBook[] = buildInteractiveBooks(interactiveBookSources);

/** ID から分岐絵本を引く。無ければ null */
export function findInteractiveBook(id: string): InteractiveBook | null {
  return interactiveBooks.find((book) => book.id === id) ?? null;
}

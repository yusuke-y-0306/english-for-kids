import { books } from "./index.ts";
import { INTERACTIVE_MAX_PAGES_PER_PLAY } from "./interactive.ts";
import { interactiveBooks } from "./interactive-books.ts";
import { touchTalkBooks } from "./touch-talk-books.ts";

/**
 * 絵本のカタログ — issue #91
 *
 * 直線絵本・分岐絵本 (`content/books/*`) とタッチ＆トーク絵本
 * (`content/touch-talk/*.ts`) はデータの形が違う。一覧・進捗・API の
 * ホワイトリストは「どの形式でも同じ 1 つの
 * 並び」を見たいので、ここで **表示に要る最小限** に揃える。
 *
 * ページ数の違いに注意: 直線は総ページ数、分岐は **1 回の読書で通るページ数**
 * （分岐先を全部数えると 9 になるが、子どもが 1 回で読むのは 5 ページ）。
 */

export type CatalogKind = "linear" | "interactive" | "touch-talk";

export type CatalogBook = {
  id: string;
  /** 一覧の見出し（日本語） */
  title: string;
  /** 英語のタイトル */
  en: string;
  emoji: string;
  /** 一言の紹介 */
  ja: string;
  /** 一覧に出す表紙（無ければ絵文字で表す） */
  coverImageUrl?: string;
  /** 一覧に出すページ数 */
  pages: number;
  kind: CatalogKind;
};

export const catalogBooks: CatalogBook[] = [
  ...books.map(
    (book): CatalogBook => ({
      id: book.id,
      title: book.title,
      en: book.en,
      emoji: book.emoji,
      ja: book.ja,
      pages: book.pages.length,
      kind: "linear",
      /* 1 ページ目の挿絵を表紙にする (無ければ絵文字) */
      coverImageUrl: book.pages[0]?.image,
    }),
  ),
  ...interactiveBooks.map(
    (book): CatalogBook => ({
      id: book.id,
      title: book.title,
      en: book.title,
      emoji: book.emoji,
      ja: book.summary,
      coverImageUrl: book.pages[book.startPageId]?.imageUrl,
      pages: INTERACTIVE_MAX_PAGES_PER_PLAY,
      kind: "interactive",
    }),
  ),
  ...touchTalkBooks.map(
    (book): CatalogBook => ({
      id: book.id,
      title: book.title,
      en: book.en,
      emoji: book.emoji,
      ja: book.summary,
      pages: book.pages.length,
      kind: "touch-talk",
    }),
  ),
];

/** 進捗の分母に使う ID の並び */
export const catalogBookIds: readonly string[] = catalogBooks.map((book) => book.id);

/** 一覧・読了記録のホワイトリスト。無ければ null */
export function findCatalogBook(id: string): CatalogBook | null {
  return catalogBooks.find((book) => book.id === id) ?? null;
}

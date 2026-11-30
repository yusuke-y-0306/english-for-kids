import audioManifest from "../../../content/books/_audio.json" with { type: "json" };
import bigAndSmall from "../../../content/books/big-and-small.json" with { type: "json" };
import iSeeColors from "../../../content/books/i-see-colors.json" with { type: "json" };
import whereIsMyCat from "../../../content/books/where-is-my-cat.json" with { type: "json" };
import { buildBooks, type Book, type BookAudioManifest, type BookSource } from "./load.ts";

/**
 * 絵本の一覧 — issue #91
 *
 * JSON は **静的に import する** (`content/chants` と同じ理由)。実行時に fs で
 * 読むと、クライアントコンポーネントへページと音声を渡せない。
 * 追加したらこの配列にも足すこと (`tests/unit/books.test.mjs` が
 * ディレクトリとの一致を検査する)。
 */
export const bookSources: BookSource[] = [
  { path: "content/books/where-is-my-cat.json", data: whereIsMyCat },
  { path: "content/books/i-see-colors.json", data: iSeeColors },
  { path: "content/books/big-and-small.json", data: bigAndSmall },
];

/** 生成された音声 manifest (`npm run books:generate` が書く) */
export const bookAudioManifest = audioManifest as unknown as BookAudioManifest;

export const books: Book[] = buildBooks(bookSources, bookAudioManifest);

/** ID から絵本を引く。無ければ null */
export function findBook(id: string): Book | null {
  return books.find((book) => book.id === id) ?? null;
}

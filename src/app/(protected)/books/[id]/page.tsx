import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { findInteractiveBook } from "@/lib/books/interactive-books";
import { findBook } from "@/lib/books";
import { catalogBookIds } from "@/lib/books/catalog";
import { findTouchTalkBook } from "@/lib/books/touch-talk-books";
import { getProgressState } from "@/lib/progress/store";
import BookReader from "./BookReader";
import InteractiveBookReader from "./InteractiveBookReader";
import TouchTalkReader from "./TouchTalkReader";

/**
 * 絵本リーダー — issue #91
 *
 * 2 種類の絵本を同じ URL (`/books/<id>`) で読む。
 *
 * - 直線絵本 (`content/books/<id>.json`) … `BookReader`
 * - 分岐絵本 (`content/books/<id>.ts`) … `InteractiveBookReader`
 *
 * 一覧から見るとどちらも「絵本」なので、URL を分けない。ID は形式をまたいで
 * 重複しない（`books:check` が検査する）。
 *
 * `params` は Next 16 では **Promise**。`await` してから使う。
 */

type Params = { id: string };

export function generateStaticParams(): Params[] {
  return catalogBookIds.map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { id } = await params;
  const linear = findBook(id);
  if (linear) {
    return { title: `${linear.title} | えほん`, description: linear.ja };
  }
  const interactive = findInteractiveBook(id);
  if (interactive) {
    return { title: `${interactive.title} | えほん`, description: interactive.summary };
  }
  const touchTalk = findTouchTalkBook(id);
  if (touchTalk) {
    return { title: `${touchTalk.title} | えほん`, description: touchTalk.summary };
  }
  return { title: "えほん | こども英語ひろば" };
}

export default async function BookPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const linear = findBook(id);
  const interactive = findInteractiveBook(id);
  const touchTalk = findTouchTalkBook(id);
  if (!linear && !interactive && !touchTalk) notFound();

  const user = await getCurrentUser();
  if (!user) {
    // (protected)/layout.tsx が先に /login へ送るので、ここは保険
    return null;
  }
  const progress = await getProgressState(user.id);
  const alreadyRead = progress.books[id] !== undefined;

  if (touchTalk) {
    return <TouchTalkReader book={touchTalk} alreadyRead={alreadyRead} />;
  }
  if (interactive) {
    return <InteractiveBookReader book={interactive} alreadyRead={alreadyRead} />;
  }
  if (!linear) notFound();
  return <BookReader book={linear} alreadyRead={alreadyRead} />;
}

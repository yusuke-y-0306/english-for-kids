import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { books, findBook } from "@/lib/books";
import { getProgressState } from "@/lib/progress/store";
import BookReader from "./BookReader";

/**
 * 絵本リーダー — issue #91
 *
 * 8〜12 ページの短い絵本を 1 ページずつ読む。音声はページ単位の mp3 を鳴らし、
 * 「ぜんぶ きく」はページを順に送りながら鳴らす。
 *
 * `params` は Next 16 では **Promise**。`await` してから使う。
 */

type Params = { id: string };

export function generateStaticParams(): Params[] {
  return books.map((book) => ({ id: book.id }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { id } = await params;
  const book = findBook(id);
  if (!book) return { title: "えほん | こども英語ひろば" };
  return {
    title: `${book.title} | えほん`,
    description: book.ja,
  };
}

export default async function BookPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const book = findBook(id);
  if (!book) notFound();

  const user = await getCurrentUser();
  if (!user) {
    // (protected)/layout.tsx が先に /login へ送るので、ここは保険
    return null;
  }
  const progress = await getProgressState(user.id);

  return <BookReader book={book} alreadyRead={progress.books[book.id] !== undefined} />;
}

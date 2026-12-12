import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { getCurrentUser } from "@/lib/auth/session";
import { catalogBooks } from "@/lib/books/catalog";
import { loadProgressSnapshot } from "@/lib/progress/snapshot";

/**
 * 絵本の一覧 — issue #91
 *
 * 読了は進捗 (`loadProgressSnapshot().books`) から引く。SSR で読むので
 * 一覧がちらつかない。音声は生成済みの mp3 を鳴らすだけで、サーバへは送らない。
 *
 * 認証は `(protected)/layout.tsx` が担保する。
 */

export const metadata: Metadata = {
  title: "えほん | こども英語ひろば",
  description: "みじかい おはなしを、1 ページずつ よんでみよう。",
};

export default async function BooksPage() {
  const user = await getCurrentUser();
  if (!user) {
    // (protected)/layout.tsx が先に /login へ送るので、ここは保険
    return null;
  }
  const snapshot = await loadProgressSnapshot(user.id, { days: 1 });

  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 sm:px-6">
        <header className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-badge px-4 py-1.5 font-display text-[0.68rem] font-semibold tracking-[0.2em] text-cream shadow-[0_3px_0_rgba(61,50,41,0.25)]">
            BOOKS
          </span>
          <h1 className="mt-4 text-[1.7rem] leading-tight font-extrabold tracking-tight text-ink sm:text-4xl">
            えほんを よもう
          </h1>
          <p className="mt-3 text-sm leading-relaxed font-bold text-[#5b4a3c] sm:text-base">
            みじかい おはなしを、1 ページずつ。
            <br />
            おとを ききながら、いっしょに よんでみよう。
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#fff3d6] px-4 py-2 text-sm font-extrabold text-[#a85f08]">
            <span aria-hidden>📚</span>
            {snapshot.books.read} / {snapshot.books.total} さつ よんだ
          </p>
        </header>

        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {catalogBooks.map((book, index) => {
            const read = snapshot.books.items[book.id] !== undefined;
            const tints = [
              "bg-[#fff3d6] border-[#f0d59a]",
              "bg-[#ffeaf1] border-[#ffc9d9]",
              "bg-[#e6f6ff] border-[#c3e9fb]",
            ];
            const tint = tints[index % tints.length];
            return (
              <li key={book.id}>
                <Link
                  href={`/books/${book.id}`}
                  className={`group flex h-full flex-col rounded-[26px] border-4 border-white p-5 shadow-[0_8px_20px_rgba(122,104,87,0.14)] transition hover:-translate-y-1 ${tint}`}
                >
                  <span className="relative block">
                    {book.coverImageUrl ? (
                      <span className="relative block aspect-video w-full overflow-hidden rounded-2xl bg-white shadow-[0_3px_0_rgba(61,50,41,0.10)]">
                        <Image
                          src={book.coverImageUrl}
                          alt=""
                          fill
                          sizes="(max-width: 640px) 100vw, 320px"
                          className="object-cover transition group-hover:scale-[1.03]"
                        />
                      </span>
                    ) : (
                      <span
                        aria-hidden
                        className="flex aspect-video w-full items-center justify-center rounded-2xl bg-white text-6xl shadow-[0_3px_0_rgba(61,50,41,0.10)]"
                      >
                        {book.emoji}
                      </span>
                    )}
                    {book.kind === "interactive" && (
                      <span className="absolute bottom-2 left-2 rounded-full bg-white/92 px-2.5 py-1 text-[0.68rem] font-extrabold text-secondary shadow-[0_2px_6px_rgba(61,50,41,0.18)]">
                        えらべる おはなし
                      </span>
                    )}
                    {book.kind === "touch-talk" && (
                      <span className="absolute bottom-2 left-2 rounded-full bg-white/92 px-2.5 py-1 text-[0.68rem] font-extrabold text-primary-ink shadow-[0_2px_6px_rgba(61,50,41,0.18)]">
                        さわって すすむ えほん
                      </span>
                    )}
                    {read && (
                      <span className="absolute top-2 right-2 rounded-full bg-[#eef7e2] px-2.5 py-1 text-[0.68rem] font-extrabold text-[#3f6b1f] shadow-[0_2px_6px_rgba(61,50,41,0.18)]">
                        ✅ よんだ
                      </span>
                    )}
                  </span>
                  <span className="mt-4 block text-lg font-extrabold text-ink">{book.title}</span>
                  <span className="mt-0.5 block font-display text-[0.66rem] font-semibold tracking-[0.14em] text-[#8f7a5e] uppercase">
                    {book.en}
                  </span>
                  <span className="mt-2 block text-sm leading-relaxed font-bold text-[#5b4a3c]">
                    {book.ja}
                  </span>
                  <span className="mt-auto flex items-center justify-between pt-4 text-xs font-extrabold text-[#8f7a5e]">
                    <span>{book.pages} ページ</span>
                    <span className="inline-flex items-center rounded-full bg-badge px-4 py-2 text-xs font-extrabold text-white shadow-[0_3px_0_rgba(61,50,41,0.28)] transition group-hover:bg-[#75492e]">
                      よむ →
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="mt-8 text-center text-xs font-bold text-[#8f7a5e]">
          よみおわると、がんばりの きろくに「1 さつ」ふえるよ。
        </p>
      </main>
    </>
  );
}

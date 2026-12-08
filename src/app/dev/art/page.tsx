import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { artPathForId } from "@/lib/art/paths";
import { playCategories } from "@/lib/words";

/**
 * 単語イラストの確認ページ (#92)。
 *
 * 200 枚を描いていくので、「どのカテゴリが何枚そろったか」と「96px で潰れないか」を
 * 1 画面で見られるようにする。開発専用 (本番は 404) で、検索にも出さない。
 *
 * タイルは 3 列 = 1 辺 約 100px で並ぶので、ここでは 160px と **96px** を並べて出す。
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "イラスト | こども英語ひろば",
  robots: { index: false, follow: false },
};

const SIZES = [160, 96] as const;

export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();

  const categories = playCategories.map((category) => {
    const words = category.words.map((word) => ({
      ...word,
      hasArt: existsSync(path.join(process.cwd(), "public", artPathForId(word.id))),
    }));
    return { ...category, words, done: words.filter((word) => word.hasArt).length };
  });

  const total = categories.reduce((sum, category) => sum + category.words.length, 0);
  const done = categories.reduce((sum, category) => sum + category.done, 0);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <header>
        <p className="text-kid-caption font-extrabold tracking-[0.12em] text-secondary">
          DEV ONLY
        </p>
        <h1 className="mt-1 text-kid-title font-extrabold text-ink">単語イラスト</h1>
        <p className="mt-2 text-kid-label font-bold text-ink-muted">
          <code className="rounded bg-surface-muted px-1.5 py-0.5">public/art/words/&lt;category&gt;/&lt;slug&gt;.svg</code>
          を 160px と 96px（360px 画面のタイル実寸）で並べる。
          <span className="ml-2 font-extrabold text-ink">
            {done} / {total} まい
          </span>
        </p>
      </header>

      <div className="mt-8 space-y-10">
        {categories.map((category) => (
          <section key={category.id}>
            <h2 className="flex flex-wrap items-baseline gap-2 text-kid-label font-extrabold text-ink">
              <span>{category.label}</span>
              <span className="text-kid-caption font-bold text-ink-muted">{category.id}</span>
              <span className="ml-auto rounded-full bg-surface-muted px-3 py-1 text-kid-caption font-extrabold text-ink-muted">
                {category.done} / {category.words.length}
              </span>
            </h2>

            <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {category.words.map((word) => (
                <li
                  key={word.id}
                  className="rounded-card border-4 border-white bg-surface-raised p-3 shadow-card"
                >
                  <div className="flex items-end justify-center gap-2">
                    {word.hasArt ? (
                      SIZES.map((size) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={size}
                          src={artPathForId(word.id)}
                          alt=""
                          width={size}
                          height={size}
                          className="shrink-0"
                          style={{ width: size, height: size }}
                        />
                      ))
                    ) : (
                      <span className="flex h-32 w-full items-center justify-center rounded-2xl bg-surface-muted text-kid-caption font-extrabold text-ink-muted">
                        まだ ない
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-center text-kid-label font-extrabold text-ink">
                    {word.en}
                  </p>
                  <p className="text-center text-kid-caption font-bold text-ink-muted">
                    {word.ja}
                  </p>
                  <p className="mt-0.5 text-center font-display text-[0.6rem] font-semibold tracking-[0.1em] text-ink-muted">
                    {word.id}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}

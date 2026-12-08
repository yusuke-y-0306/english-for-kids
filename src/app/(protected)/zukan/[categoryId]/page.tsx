import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import { ZukanBoard } from "@/components/zukan/ZukanBoard";
import { isArtReady } from "@/lib/art/coverage";
import { getCurrentUser } from "@/lib/auth/session";
import { loadProgressInput } from "@/lib/progress/snapshot";
import { MASTERY_THRESHOLDS, zukanOf } from "@/lib/progress/summary";
import { playCategories } from "@/lib/words";

/**
 * ずかんの見開き — issue #92
 *
 * 1 カテゴリ = 1 ページ。タイルの状態（おぼえた / れんしゅうちゅう / まだ）は
 * `zukanOf()` が返す `level` をそのまま使う。**画面で判定を書き直さない**ので、
 * 進捗ページの「おぼえた」とずかんの⭐が食い違わない。
 *
 * 絵がまだ無いカテゴリ（`ART_READY_CATEGORIES` に無い）は 404。
 * 絵の無いタイルを出すと「壊れている」に見えるため、棚ごと出さない。
 */

type Params = { categoryId: string };

function findCategory(categoryId: string) {
  const category = playCategories.find((entry) => entry.id === categoryId);
  if (!category) return null;
  if (!isArtReady(category.id)) return null;
  return category;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { categoryId } = await params;
  const category = findCategory(categoryId);
  if (!category) return { title: "ずかん | こども英語ひろば" };
  return {
    title: `${category.label} | ずかん | こども英語ひろば`,
    description: `${category.label}の ことばを あつめよう。`,
  };
}

export default async function ZukanCategoryPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { categoryId } = await params;
  const category = findCategory(categoryId);
  if (!category) notFound();

  const user = await getCurrentUser();
  if (!user) {
    // (protected)/layout.tsx が先に /login へ送るので、ここは保険
    return null;
  }

  const input = await loadProgressInput(user.id);
  const shelf = zukanOf(input, [category])[0];
  const words = category.words.map((word, index) => ({
    id: word.id,
    en: word.en,
    ja: word.ja,
    audio: word.audio,
    level: shelf.words[index].level,
    correct: shelf.words[index].correct,
    remainingCorrect: shelf.words[index].remainingCorrect,
  }));

  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-2xl px-4 pt-5 pb-16 sm:px-6">
        <Link
          href="/zukan"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-[3px] border-badge/20 bg-white px-4 py-2 text-sm font-extrabold text-badge shadow-[0_3px_0_rgba(138,90,59,0.16)] transition hover:-translate-y-0.5"
        >
          <ArrowLeft className="h-4 w-4" />
          ずかん
        </Link>

        <header className="mt-4 text-center">
          <h1 className="text-[1.6rem] leading-tight font-extrabold tracking-tight text-ink sm:text-3xl">
            {category.label}
          </h1>
          <p className="mt-2 text-sm font-extrabold text-ink-muted">
            {shelf.mastered} / {shelf.total} こ おぼえた
          </p>
        </header>

        {shelf.seal && <SealBanner label={category.label} />}

        <ZukanBoard words={words} />

        <p className="mt-5 text-center text-[0.72rem] font-bold text-[#8f7a5e]">
          タップすると おとが なるよ。クイズで {MASTERY_THRESHOLDS.correctForMastered} かい
          せいかい、または はつおんで ok で ⭐ が ふえるよ。
        </p>

        <footer className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/quiz"
            className="inline-flex min-h-11 items-center rounded-full bg-[#f4801f] px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_0_#c25f0d] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
          >
            クイズで あそぶ
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-full border-[3px] border-[#e0cdb0] bg-white px-6 py-2.5 text-sm font-extrabold text-[#5b4a3c] transition hover:-translate-y-0.5 active:translate-y-0.5"
          >
            ホームへ もどる
          </Link>
        </footer>
      </main>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 制覇のスタンプ（v1 は静か。演出は #92 の次の PR で足す）              */
/* ------------------------------------------------------------------ */

function SealBanner({ label }: { label: string }) {
  return (
    <section className="anim-pop mt-4 flex items-center justify-center gap-3 rounded-[26px] border-4 border-[#ffe9a8] bg-[#fff6d6] px-5 py-4 text-center shadow-[0_8px_20px_rgba(122,104,87,0.12)]">
      {/* 制覇した棚を開いたときの おいわい（CSS だけ。JS を足さない） */}
      <svg viewBox="0 0 24 24" className="anim-seal h-10 w-10 shrink-0" aria-hidden="true">
        <circle cx="12" cy="12" r="9.2" fill="#ffd93d" stroke="#cf7f1f" strokeWidth="2" />
        <path
          d="M12 7.4l1.5 3.2 3.4.4-2.5 2.4.7 3.4-3.1-1.7-3.1 1.7.7-3.4L7.1 11l3.4-.4Z"
          fill="#cf7f1f"
        />
      </svg>
      <span className="text-left">
        <span className="block text-base font-extrabold text-[#a85f08]">
          {label}を ぜんぶ おぼえた！
        </span>
        <span className="block text-xs font-bold text-[#8f7a5e]">シールを 1 まい ゲット</span>
      </span>
    </section>
  );
}

function ArrowLeft({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      <path
        d="M19 12H6M12 6l-6 6 6 6"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { isArtReady } from "@/lib/art/coverage";
import { artPathForId } from "@/lib/art/paths";
import { getCurrentUser } from "@/lib/auth/session";
import { loadProgressInput } from "@/lib/progress/snapshot";
import {
  MASTERY_THRESHOLDS,
  zukanOf,
  type ZukanCategory,
} from "@/lib/progress/summary";
import { playCategories } from "@/lib/words";

/**
 * ずかん — issue #92
 *
 * 「おぼえた ことばが 図鑑に たまっていく」画面。数字（進捗ページ）ではなく、
 * **絵が ふえる** ことを報酬にする。
 *
 * 設計の要点:
 *  - **新しい保存領域を作らない**。`zukanOf()` が既存の進捗から毎回導出する
 *  - **絵が 100% そろった棚だけ出す** (`ART_READY_CATEGORIES`)。絵の無いタイルを
 *    シルエットで埋めると「まだ 描いていない」と「まだ 集めていない」が見分けられず、
 *    子どもには「壊れている」に見えるため
 *  - シールちょうは **全 16 棚ぶん** 出す。まだ絵が無い棚は「？」で並べ、
 *    集める先が 16 あることを見せる（棚そのものは出さない）
 *  - 文字が読めなくても分かるように、状態は **絵・色・帯・スタンプ** で示す
 */

export const metadata: Metadata = {
  title: "ずかん | こども英語ひろば",
  description: "おぼえた ことばが、ずかんに たまっていくよ。",
};

/** 棚のカードに並べる「集めた絵」の数 */
const MINI_TILES = 5;

export default async function ZukanPage() {
  const user = await getCurrentUser();
  if (!user) {
    // (protected)/layout.tsx が先に /login へ送るので、ここは保険
    return null;
  }

  const input = await loadProgressInput(user.id);
  const readyCategories = playCategories.filter((category) => isArtReady(category.id));
  const shelves = zukanOf(input, readyCategories);

  const mastered = shelves.reduce((sum, shelf) => sum + shelf.mastered, 0);
  const total = shelves.reduce((sum, shelf) => sum + shelf.total, 0);
  const seals = shelves.filter((shelf) => shelf.seal).length;
  const hasNothingYet = mastered === 0;

  /* シールちょうは全棚ぶん。絵がまだ無い棚は「？」で並べる */
  const slots = playCategories.map((category) => {
    const shelf = shelves.find((entry) => entry.id === category.id);
    return {
      id: category.id,
      label: category.label,
      ready: shelf !== undefined,
      seal: shelf?.seal ?? false,
      art: shelf ? artPathForId(shelf.words[0].id) : null,
    };
  });

  return (
    <>
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-16 sm:px-6">
        <header className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-badge px-4 py-1.5 font-display text-[0.68rem] font-semibold tracking-[0.2em] text-cream shadow-[0_3px_0_rgba(61,50,41,0.25)]">
            ZUKAN
          </span>
          <h1 className="mt-4 text-[1.7rem] leading-tight font-extrabold tracking-tight text-ink sm:text-4xl">
            ずかん
          </h1>
          <p className="mt-3 text-[0.9rem] leading-relaxed font-bold text-[#5b4a3c] sm:text-base">
            おぼえた ことばが、ずかんに ふえていくよ。
            <br className="sm:hidden" />
            <span className="text-[#8f7a5e]">
              （クイズで {MASTERY_THRESHOLDS.correctForMastered} かい せいかい、または はつおんで ok で
              1 こ ふえるよ）
            </span>
          </p>
        </header>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
          <span className="rounded-full bg-[#eef7e2] px-3.5 py-2 text-[#3f6b1f]">
            あつめた ことば {mastered} / {total}
          </span>
          <span className="rounded-full bg-[#fff3d6] px-3.5 py-2 text-[#a85f08]">
            シール {seals} / {readyCategories.length}
          </span>
        </div>

        {hasNothingYet && <FirstStep />}

        <SealBook slots={slots} />

        <section className="mt-6" aria-labelledby="zukan-shelves">
          <h2 id="zukan-shelves" className="sr-only">
            ずかんの ほんだな
          </h2>
          <ul className="space-y-4">
            {shelves.map((shelf) => (
              <li key={shelf.id}>
                <ShelfCard shelf={shelf} />
              </li>
            ))}
          </ul>
        </section>

        <SoonShelves />

        <footer className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/progress"
            className="inline-flex min-h-11 items-center rounded-full border-[3px] border-badge/25 bg-white px-6 py-2.5 text-sm font-extrabold text-badge shadow-[0_4px_0_rgba(138,90,59,0.18)] transition hover:-translate-y-0.5 active:translate-y-0.5"
          >
            きろくを みる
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
/* シールちょう（全棚ぶんのマス）                                       */
/* ------------------------------------------------------------------ */

function SealBook({
  slots,
}: {
  slots: ReadonlyArray<{
    id: string;
    label: string;
    ready: boolean;
    seal: boolean;
    art: string | null;
  }>;
}) {
  return (
    <section className="mt-5 rounded-[28px] border-4 border-white bg-[#fff6e3] px-5 py-5 shadow-[0_8px_22px_rgba(122,104,87,0.12)] sm:px-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-extrabold text-ink">シールちょう</h2>
        <span className="text-[0.68rem] font-extrabold text-[#8f7a5e]">
          ぜんぶで {slots.length} まい
        </span>
      </div>

      <ul className="mt-3 grid grid-cols-8 justify-items-center gap-1.5 sm:gap-2">
        {slots.map((slot) => (
          <li key={slot.id}>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full border-2 sm:h-9 sm:w-9 ${
                slot.seal
                  ? "border-[#e0b21c] bg-white shadow-[0_2px_0_rgba(224,178,28,0.4)]"
                  : "border-[#e2d3bd] bg-[#fffdf8]"
              }`}
              title={`${slot.label}${slot.seal ? "：シール ゲット" : ""}`}
            >
              {slot.art ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={slot.art}
                  alt=""
                  width={28}
                  height={28}
                  className={slot.seal ? "h-6 w-6 sm:h-7 sm:w-7" : "h-6 w-6 opacity-25 sm:h-7 sm:w-7"}
                />
              ) : (
                <span aria-hidden className="text-sm font-extrabold text-[#c9b9a3]">
                  ?
                </span>
              )}
            </span>
            <span className="sr-only">{slot.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 棚（カテゴリ）                                                       */
/* ------------------------------------------------------------------ */

function ShelfCard({ shelf }: { shelf: ZukanCategory }) {
  const collected = shelf.words.filter((word) => word.level === "mastered").slice(0, MINI_TILES);
  /* まだ 1 こも無い棚は、最初の 5 語をシルエットで並べて「空きマス」を見せる */
  const preview = collected.length > 0 ? collected : shelf.words.slice(0, MINI_TILES);
  const showSilhouette = collected.length === 0;

  const masteredRate = shelf.total > 0 ? (shelf.mastered / shelf.total) * 100 : 0;
  const learningRate = shelf.total > 0 ? (shelf.learning / shelf.total) * 100 : 0;

  return (
    <Link
      href={`/zukan/${shelf.id}`}
      className="group block rounded-[26px] border-4 border-white bg-white/85 px-4 py-4 shadow-[0_8px_20px_rgba(122,104,87,0.14)] transition hover:-translate-y-1 hover:shadow-[0_14px_28px_rgba(122,104,87,0.2)] sm:px-5"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#eef7e2]">
          {shelf.seal ? <SealStamp /> : <BookMark />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-extrabold text-ink">{shelf.label}</span>
          <span className="block text-[0.68rem] font-extrabold text-[#8f7a5e]">
            {shelf.mastered} / {shelf.total} こ おぼえた
            {shelf.seal && <span className="ml-1.5 text-[#a85f08]">シール ゲット！</span>}
          </span>
        </span>
      </div>

      <div className="mt-3 flex items-end gap-2">
        {preview.map((word) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={word.id}
            src={artPathForId(word.id)}
            alt=""
            width={56}
            height={56}
            className={`h-14 w-14 shrink-0 ${showSilhouette ? "opacity-20" : ""}`}
            style={showSilhouette ? { filter: "brightness(0)" } : undefined}
          />
        ))}
        {shelf.total > preview.length && (
          <span className="pb-2 text-[0.7rem] font-extrabold text-[#8f7a5e]">
            +{shelf.total - preview.length}
          </span>
        )}
      </div>

      <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-[#efe6d9]">
        <span aria-hidden className="h-full bg-[#8fd06a]" style={{ width: `${masteredRate}%` }} />
        <span aria-hidden className="h-full bg-[#ffd93d]" style={{ width: `${learningRate}%` }} />
      </div>
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* まだ絵が無い棚（集める先を見せる）                                   */
/* ------------------------------------------------------------------ */

function SoonShelves() {
  const soon = playCategories.filter((category) => !isArtReady(category.id));
  if (soon.length === 0) return null;

  return (
    <section className="mt-6 rounded-[28px] border-4 border-white bg-white/60 px-5 py-5 shadow-[0_8px_22px_rgba(122,104,87,0.1)] sm:px-6">
      <h2 className="text-base font-extrabold text-ink">これから ふえる ずかん</h2>
      <p className="mt-1 text-[0.75rem] font-bold text-[#8f7a5e]">
        えを かいています。できたら ここに ふえるよ。
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {soon.map((category) => (
          <li
            key={category.id}
            className="rounded-full bg-[#fff6e3] px-3 py-1.5 text-[0.72rem] font-extrabold text-[#a89a86]"
          >
            {category.label}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* はじめの いっぽ                                                     */
/* ------------------------------------------------------------------ */

function FirstStep() {
  return (
    <section className="mt-5 rounded-[28px] border-4 border-white bg-[#f1ecff] px-5 py-6 text-center shadow-[0_10px_26px_rgba(122,104,87,0.14)] sm:px-8">
      <h2 className="text-lg font-extrabold text-ink sm:text-xl">まだ 0 こ だよ</h2>
      <p className="mx-auto mt-2 max-w-sm text-[0.86rem] leading-relaxed font-bold text-[#5b4a3c]">
        クイズで 3 かい せいかい すると、ずかんに 1 こ ふえるよ。
        <br />
        はじめは カードで ことばを みてみよう。
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/quiz"
          className="inline-flex min-h-12 items-center rounded-full bg-[#f4801f] px-6 py-3 text-base font-extrabold text-white shadow-[0_5px_0_#c25f0d] transition hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_#c25f0d]"
        >
          クイズで あそぶ
        </Link>
        <Link
          href="/flashcards"
          className="inline-flex min-h-12 items-center rounded-full border-[3px] border-[#8fd06a] bg-white px-6 py-3 text-base font-extrabold text-[#38702f] shadow-[0_5px_0_rgba(56,112,47,0.22)] transition hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_rgba(56,112,47,0.22)]"
        >
          カードを ひらく
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 小さな絵（絵文字を使わない）                                          */
/* ------------------------------------------------------------------ */

/** 本のしおり（まだシールが無い棚） */
function BookMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M6 4h12v16l-6-4.2L6 20Z"
        fill="#fffdf8"
        stroke="#8a5a3b"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** シール（カテゴリ制覇） */
function SealStamp({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.2" fill="#ffd93d" stroke="#cf7f1f" strokeWidth="2" />
      <path
        d="M12 7.4l1.5 3.2 3.4.4-2.5 2.4.7 3.4-3.1-1.7-3.1 1.7.7-3.4L7.1 11l3.4-.4Z"
        fill="#cf7f1f"
      />
    </svg>
  );
}

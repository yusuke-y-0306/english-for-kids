"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MuteToggle } from "@/components/audio/MuteToggle";
import { playBookPage, stopBookPlayback } from "@/lib/audio/book-playback";
import { isMuted, subscribeMuted } from "@/lib/audio/settings";
import { useAudioMuted } from "@/lib/audio/use-audio-muted";
import type { Book } from "@/lib/books/load";
import { sendProgress } from "@/lib/progress/client";

/**
 * 絵本リーダー — issue #91
 *
 * - 1 ページ = 1 文 + 絵 (絵文字)。ページ送りは「まえ / つぎ」と、下のドット
 * - 「きく」で 1 ページ、「ぜんぶ きく」で今のページから最後まで順に鳴らす
 *   (通し読み用の別ファイルは作らない。ページ表示と音がずれない)
 * - 最後のページまで来たら **1 回だけ** 読了を送る (`POST /api/progress/books`)。
 *   絵本 ID が冪等キーなので、再読・再送で冊数は増えない
 * - 音はアプリ共通のミュート設定 (#84) に従う
 */

type Props = {
  book: Book;
  /** すでに読み終えているか (一覧から来たときの表示用) */
  alreadyRead: boolean;
};

export default function BookReader({ book, alreadyRead }: Props) {
  const muted = useAudioMuted();
  const [pageIndex, setPageIndex] = useState(0);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [auto, setAuto] = useState(false);
  const recorded = useRef(false);

  const lastIndex = book.pages.length - 1;
  const page = book.pages[pageIndex];
  /* 最後のページまで来たら「よみおわり」。状態を増やさず、ページ位置から導く */
  const finished = pageIndex === lastIndex;
  const reading = !muted && playingIndex === pageIndex;
  const playingAll = !muted && auto;

  /* 読了は 1 回だけ送る (絵本 ID が冪等キー)。失敗しても読書は止めない */
  useEffect(() => {
    if (!finished || recorded.current) return;
    recorded.current = true;
    void sendProgress("/api/progress/books", { bookId: book.id }).then((ok) => {
      /* 送れなかったら印を戻す (前のページに戻ってくれば再挑戦する) — #183 */
      if (!ok) recorded.current = false;
    });
  }, [finished, book.id]);

  /* 画面を離れたら音を止める */
  useEffect(() => stopBookPlayback, []);

  /* ミュートにされたら止める (押せないボタンで鳴り続けない) */
  useEffect(
    () =>
      subscribeMuted(() => {
        if (!isMuted()) return;
        stopBookPlayback();
        setPlayingIndex(null);
        setAuto(false);
      }),
    [],
  );

  function play(index: number, sequential: boolean) {
    if (muted) return;
    const target = book.pages[index];
    if (!target) return;
    setPageIndex(index);
    setPlayingIndex(index);
    setAuto(sequential);
    playBookPage(target.audio.src, {
      onEnd: () => {
        if (!sequential) {
          setPlayingIndex(null);
          return;
        }
        if (index + 1 > lastIndex) {
          setPlayingIndex(null);
          setAuto(false);
          return;
        }
        play(index + 1, true);
      },
      onBlocked: () => {
        setPlayingIndex(null);
        setAuto(false);
      },
    });
  }

  function goTo(index: number) {
    stopBookPlayback();
    setPlayingIndex(null);
    setAuto(false);
    setPageIndex(Math.min(lastIndex, Math.max(0, index)));
  }

  const dots = book.pages.map((_, index) => index);

  return (
    <main className="app-shell app-shell--reader app-main flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2 rounded-full border-2 border-white bg-white/85 px-3 py-2 shadow-[0_5px_16px_rgba(122,104,87,0.12)] sm:px-4">
        <Link
          href="/books"
          className="rounded-full px-2 py-1.5 text-sm font-extrabold whitespace-nowrap text-ink-muted transition hover:bg-[#fff6e3] hover:text-ink"
        >
          ← いちらん
        </Link>
        <span className="flex min-w-0 items-center gap-1.5">
          <span aria-hidden className="text-lg">
            {book.emoji}
          </span>
          <h1 className="truncate text-base font-extrabold text-ink">{book.title}</h1>
        </span>
        <MuteToggle />
      </header>

      <section
        aria-live="polite"
        className="flex flex-1 flex-col justify-center rounded-[28px] border-4 border-white bg-white/85 px-5 py-8 text-center shadow-[0_10px_26px_rgba(122,104,87,0.14)] max-ipad-l:text-center ipad:px-10 ipad:py-8 ipad:text-left"
      >
        {/*
          iPad 横 (#163): 絵を主役にする。絵は幅いっぱい・高さいっぱいに近く取り、
          文とそうさは下の 1 段にまとめる (横長の画面に絵を最大化するため)。
          iPhone / iPad 縦は 絵 → 文 → そうさ の縦積み。
        */}
        <div className="flex flex-1 flex-col gap-5">
          <div className="flex flex-1 flex-col items-center justify-center">
            <p className="text-xs font-extrabold tracking-[0.2em] text-[#8f7a5e]">
              {pageIndex + 1} / {book.pages.length}
            </p>
            {page.image ? (
              <img
                src={page.image}
                alt=""
                aria-hidden
                className="mt-3 block aspect-video max-h-[calc(100dvh-19rem)] w-full rounded-2xl border-4 border-white object-contain shadow-[0_8px_22px_rgba(122,104,87,0.14)] ipad:border-[6px]"
              />
            ) : (
              <span aria-hidden className="mt-4 block text-[7rem] leading-none ipad:text-[10rem] max-ipad:text-[5.5rem]">
                {page.emoji}
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-2 ipad:flex-row ipad:items-center ipad:justify-between ipad:gap-6 ipad:text-left">
            <div className="flex flex-col items-center ipad:items-start">
              <p className="text-4xl leading-snug font-extrabold text-ink ipad:text-5xl max-ipad:text-[1.9rem]">
                {page.en}
              </p>
              <p className="mt-1 text-kid-body font-bold text-[#5b4a3c] ipad:mt-0 ipad:text-xl">
                {page.ja}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5 ipad:shrink-0 ipad:justify-end">
          <button
            type="button"
            onClick={() => play(pageIndex, false)}
            disabled={muted}
            className="inline-flex min-h-12 items-center gap-1.5 rounded-full border-2 border-[#ffc9d9] bg-[#ffeaf1] px-5 py-2.5 text-sm font-extrabold text-[#b03a63] transition hover:-translate-y-0.5 disabled:opacity-50"
          >
            <span aria-hidden>{reading ? "🔊" : "🔈"}</span>
            {reading ? "もういちど きく" : "この ページを きく"}
          </button>
          <button
            type="button"
            onClick={() => play(pageIndex, true)}
            disabled={muted}
            className="inline-flex min-h-12 items-center gap-1.5 rounded-full bg-[#f4801f] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_3px_0_rgba(61,50,41,0.22)] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50"
          >
            <span aria-hidden>{playingAll ? "⏸" : "▶"}</span>
            {playingAll ? "さいせいちゅう…" : "ぜんぶ きく"}
          </button>
            </div>
          </div>
          {muted && (
            <p className="text-center text-xs font-extrabold text-[#b03a63]">
              おとが OFF だよ（🔊 で つけてね）
            </p>
          )}
        </div>
      </section>

      <nav className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => goTo(pageIndex - 1)}
          disabled={pageIndex === 0}
          className="inline-flex min-h-12 items-center rounded-full border-2 border-white bg-white/85 px-5 py-2.5 text-sm font-extrabold text-[#5b4a3c] shadow-[0_3px_0_rgba(122,104,87,0.16)] transition hover:-translate-y-0.5 disabled:opacity-40"
        >
          ← まえ
        </button>
        <div className="flex flex-wrap items-center justify-center gap-1.5" role="group" aria-label="ページ">
          {dots.map((index) => (
            <button
              key={index}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`${index + 1} ページ`}
              aria-current={index === pageIndex ? "page" : undefined}
              className={`h-3.5 w-3.5 rounded-full transition ${
                index === pageIndex ? "scale-125 bg-[#f4801f]" : "bg-[#e2d3bd] hover:bg-[#c9b393]"
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => goTo(pageIndex + 1)}
          disabled={pageIndex === lastIndex}
          className="inline-flex min-h-12 items-center rounded-full bg-[#f4801f] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_3px_0_rgba(61,50,41,0.22)] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-40"
        >
          つぎ →
        </button>
      </nav>

      {finished && (
        <section className="rounded-[24px] border-4 border-[#cfeab7] bg-[#eef7e2] px-5 py-4 text-center">
          <p className="text-lg font-extrabold text-[#3f6b1f]">🎉 よみおわり！</p>
          <p className="mt-1 text-sm font-bold text-[#4c6b31]">
            {alreadyRead ? "なんども よめて すごいね。" : "1 さつ よめたね。バッジに ふえたよ。"}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => goTo(0)}
              className="inline-flex min-h-11 items-center rounded-full border-2 border-[#cfeab7] bg-white px-5 py-2 text-sm font-extrabold text-[#3f6b1f] transition hover:-translate-y-0.5"
            >
              ↻ もういちど よむ
            </button>
            <Link
              href="/books"
              className="inline-flex min-h-11 items-center rounded-full bg-[#3f6b1f] px-5 py-2 text-sm font-extrabold text-white shadow-[0_3px_0_rgba(61,50,41,0.22)] transition hover:-translate-y-0.5"
            >
              ほかの えほんを よむ
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}

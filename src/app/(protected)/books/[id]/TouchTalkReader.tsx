"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MuteToggle } from "@/components/audio/MuteToggle";
import { Button, LinkButton } from "@/components/ui";
import { playBookPage, stopBookPlayback } from "@/lib/audio/book-playback";
import { isMuted, subscribeMuted } from "@/lib/audio/settings";
import { useAudioMuted } from "@/lib/audio/use-audio-muted";
import {
  touchTalkWordAudioPath,
  type TouchTalkBook,
  type TouchTalkObject,
} from "@/lib/books/touch-talk";
import { sendProgress } from "@/lib/progress/client";

/**
 * タッチ＆トーク絵本のリーダー — issue #155 / #158
 *
 * 挿絵は「背景の画像」＋「重ねた モノの画像（PNG）」。重ねた画像は 1 枚ずつ
 * 別のボタンなので、タッチしても **その画像だけ** が大きくなる（背景は動かない）。
 *
 * - どのモノをタッチしても → その画像が「ぽん」と少し大きくなり、英単語を表示・読み上げる
 * - ページの **正解（`targetId`）** をタッチすると物語が進む（最後のページなら読了）。
 *   まちがったモノをタッチしても進まない（やさしく言い直すだけ）
 * - ページのナレーション音声はページを開くと自動で鳴る（初回だけ止められたら
 *   ボタンで鳴らす）
 * - 読了は **1 回だけ** 記録する（絵本 ID が冪等キー）
 */

type Props = {
  book: TouchTalkBook;
  alreadyRead: boolean;
};

/** タッチしたときの拡大率（背景は変えず、モノの画像だけを拡大する） */
const POP_SCALE = 1.18;
/** 「ぽん」と戻るまでの時間 (ms) */
const POP_MS = 600;

export default function TouchTalkReader({ book, alreadyRead }: Props) {
  const muted = useAudioMuted();
  const [pageIndex, setPageIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  /** いま「ぽん」と大きくなっているモノ */
  const [activeObjectId, setActiveObjectId] = useState<string | null>(null);
  /** いま表示している英単語 */
  const [spokenWord, setSpokenWord] = useState<string | null>(null);
  /** まちがったモノをタッチしたか（正解をタッチするまでやさしく言い直す） */
  const [wrong, setWrong] = useState(false);
  const popTimer = useRef<number | null>(null);
  const recorded = useRef(false);

  const page = book.pages[pageIndex];
  const lastPage = pageIndex === book.pages.length - 1;

  /* 読了を 1 回だけ記録する（失敗しても読書は止めない） */
  useEffect(() => {
    if (!done || recorded.current) return;
    recorded.current = true;
    void sendProgress("/api/progress/books", { bookId: book.id }).then((ok) => {
      /* 送れなかったら印を戻す (もう一度読めば再挑戦する) — #183 */
      if (!ok) recorded.current = false;
    });
  }, [done, book.id]);

  /* 画面を離れたら音を止める */
  useEffect(
    () => () => {
      stopBookPlayback();
      if (popTimer.current !== null) window.clearTimeout(popTimer.current);
    },
    [],
  );

  /* ミュートにされたら止める */
  useEffect(
    () =>
      subscribeMuted(() => {
        if (!isMuted()) return;
        stopBookPlayback();
        setPlaying(false);
      }),
    [],
  );

  const play = useCallback((audioUrl: string) => {
    playBookPage(audioUrl, {
      onStart: () => {
        setPlaying(true);
        setBlocked(false);
      },
      onEnd: () => setPlaying(false),
      onBlocked: () => {
        setPlaying(false);
        setBlocked(true);
      },
    });
  }, []);

  /* ページが変わったら自動で鳴らす */
  useEffect(() => {
    if (muted) return;
    play(page.audioUrl);
    return stopBookPlayback;
  }, [play, muted, page.audioUrl]);

  function listen() {
    if (muted) return;
    play(page.audioUrl);
  }

  function tap(object: TouchTalkObject) {
    if (done) return;

    /* その画像だけを「ぽん」と大きくする（背景は別の img なので動かない） */
    setActiveObjectId(object.id);
    if (popTimer.current !== null) window.clearTimeout(popTimer.current);
    popTimer.current = window.setTimeout(() => {
      setActiveObjectId(null);
      popTimer.current = null;
    }, POP_MS);

    /* 英単語を表示して読み上げる（どのモノでも） */
    setSpokenWord(object.word);
    if (!muted) {
      setPlaying(false);
      playBookPage(touchTalkWordAudioPath(book.id, object.id));
    }

    /* 正解（targetId）をタッチしたときだけ物語が進む（最後のページなら読了） */
    if (object.id === page.targetId) {
      setWrong(false);
      if (lastPage) {
        setDone(true);
      } else {
        setPageIndex((index) => index + 1);
        setSpokenWord(null);
      }
    } else {
      setWrong(true);
    }
  }

  function restart() {
    stopBookPlayback();
    setPlaying(false);
    recorded.current = false;
    setBlocked(false);
    setActiveObjectId(null);
    setSpokenWord(null);
    setWrong(false);
    setPageIndex(0);
    setDone(false);
  }

  return (
    <main className="app-shell app-shell--reader app-main flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2 rounded-full border-2 border-white bg-white/85 px-3 py-2 shadow-card sm:px-4">
        <Link
          href="/books"
          className="rounded-full px-2 py-1.5 text-kid-label font-extrabold whitespace-nowrap text-ink-muted transition hover:bg-surface-muted hover:text-ink"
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

      <section className="overflow-hidden rounded-card border-4 border-white bg-white/90 shadow-card">
        <p className="px-4 pt-4 text-center text-[1.35rem] leading-snug font-extrabold text-primary-ink sm:px-6 sm:text-[1.6rem]">
          {page.prompt}
        </p>

        {/* 挿絵（背景）＋重ねたモノの画像。重ねた画像だけがボタンで、別々に拡大される */}
        <div className="relative mx-4 mt-3 overflow-hidden rounded-2xl border-4 border-white shadow-card select-none">
          {/* eslint-disable-next-line @next/next/no-img-element -- 位置合わせのため、背景は通常の img で描く */}
          <img
            src={page.backgroundUrl}
            alt=""
            draggable={false}
            className="pointer-events-none block h-auto w-full"
          />
          {page.objects.map((object) => {
            const active = activeObjectId === object.id;
            return (
              <button
                key={object.id}
                type="button"
                aria-label={object.word}
                onClick={() => tap(object)}
                className="absolute block cursor-pointer appearance-none border-0 bg-transparent p-0"
                style={{
                  left: `${object.left}%`,
                  top: `${object.top}%`,
                  width: `${object.width}%`,
                  height: `${object.height}%`,
                  transform: active ? `scale(${POP_SCALE})` : "scale(1)",
                  transformOrigin: "center bottom",
                  transition:
                    "transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), filter 0.2s",
                  filter: active ? "drop-shadow(0 6px 10px rgba(0, 0, 0, 0.25))" : "none",
                  zIndex: active ? 5 : 1,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- 背景を透明にした PNG をそのまま重ねる */}
                <img
                  src={object.imageUrl}
                  alt=""
                  draggable={false}
                  className="pointer-events-none block h-full w-full object-contain"
                />
              </button>
            );
          })}

          {book.pages.length > 1 && (
            <span className="absolute top-2 right-2 rounded-chip bg-white/90 px-3 py-1 text-kid-caption font-extrabold text-ink-muted shadow-button">
              {pageIndex + 1} / {book.pages.length} ページめ
            </span>
          )}
        </div>

        {/* タッチしたモノの英単語 */}
        <div
          aria-live="polite"
          className="mt-3 min-h-10 px-4 text-center text-2xl font-extrabold text-focus"
        >
          {spokenWord ?? ""}
        </div>
        {wrong && (
          <p className="mt-1 text-center text-kid-caption font-extrabold text-danger">
            ちがう みたい。もう いちど さがしてね。
          </p>
        )}

        <div className="px-4 pt-1 pb-5 sm:px-6">
          <p className="text-center text-kid-body font-extrabold text-ink">{page.englishText}</p>
          <p className="mt-1 text-center text-kid-label font-bold text-ink-muted">
            {page.japaneseText}
          </p>

          <div className="mt-4 flex flex-col items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              onClick={listen}
              disabled={muted}
              aria-label="この ページの おとを きく"
            >
              <span aria-hidden>{playing ? "🔊" : "🔈"}</span>
              {playing ? "さいせいちゅう…" : "もう いちど きく"}
            </Button>
            {muted ? (
              <p className="text-kid-caption font-extrabold text-danger">
                おとが OFF だよ（🔊 で つけてね）
              </p>
            ) : (
              blocked && (
                <p className="text-kid-caption font-extrabold text-danger">
                  おとが とめられたよ。「きく」を おしてね
                </p>
              )
            )}
          </div>
        </div>
      </section>

      {done && (
        <section className="rounded-card border-4 border-[#cfeab7] bg-[#eef7e2] px-5 py-5 text-center shadow-card">
          <p className="text-lg font-extrabold text-success">🎉 おしまい！</p>
          <p className="mt-1 mb-4 text-kid-label font-bold text-[#4c6b31]">
            {alreadyRead ? "なんども よめて すごいね。" : "1 さつ よめたね。バッジに ふえたよ。"}
          </p>
          <div className="flex flex-row items-stretch justify-center gap-2 max-ipad:flex-col max-ipad:justify-stretch">
            <Button variant="secondary" size="lg" onClick={restart}>
              ↻ はじめから
            </Button>
            <LinkButton href="/books" variant="primary" size="lg">
              ほかの えほんを よむ
            </LinkButton>
          </div>
        </section>
      )}

      <p className="text-center text-kid-caption font-bold text-ink-muted">
        ただしい ものを タッチすると、おはなしが すすむよ。
      </p>
    </main>
  );
}

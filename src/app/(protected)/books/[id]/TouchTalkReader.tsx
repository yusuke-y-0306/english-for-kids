"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MuteToggle } from "@/components/audio/MuteToggle";
import { Button, LinkButton } from "@/components/ui";
import { playBookPage, stopBookPlayback } from "@/lib/audio/book-playback";
import { isMuted, subscribeMuted } from "@/lib/audio/settings";
import { useAudioMuted } from "@/lib/audio/use-audio-muted";
import {
  TOUCH_TALK_MIN_TAP_SIZE,
  TOUCH_TALK_VIEWBOX,
  type TouchTalkBook,
} from "@/lib/books/touch-talk";
import { TOUCH_TALK_SHAPES } from "@/lib/books/touch-talk-shapes";
import {
  TOUCH_TALK_BACKGROUND_ART,
  TOUCH_TALK_SHAPE_ART,
  TouchTalkDefs,
} from "./touch-talk-art";

/**
 * タッチ＆トーク絵本のリーダー — issue #155
 *
 * 分岐絵本 (`InteractiveBookReader`) との違いは **ページ送りが「絵の中の正解を
 * タッチ」で決まる** こと。まちがったものを触っても先へ進まず、正解だけが物語を進める。
 *
 * - ナレーション音声はページを開くと自動で鳴る（初回だけブラウザに止められたら
 *   ボタンで鳴らす）。
 * - まちがいは「ちがうよ」とやさしく伝えるだけで、ペナルティは無い。
 * - 読了は最後のページの正解をタッチしたとき **1 回だけ** 記録する（絵本 ID が冪等キー）。
 */

type Props = {
  book: TouchTalkBook;
  alreadyRead: boolean;
};

export default function TouchTalkReader({ book, alreadyRead }: Props) {
  const muted = useAudioMuted();
  const [pageIndex, setPageIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [wrongObjectId, setWrongObjectId] = useState<string | null>(null);
  const recorded = useRef(false);

  const page = book.pages[pageIndex];
  const lastPage = pageIndex === book.pages.length - 1;
  const targetObject = page.objects.find((object) => object.id === page.targetId) ?? page.objects[0];
  const targetLabel = TOUCH_TALK_SHAPES[targetObject.shape].label;
  const wrongObject = page.objects.find((object) => object.id === wrongObjectId);

  /* 読了を 1 回だけ記録する（失敗しても読書は止めない） */
  useEffect(() => {
    if (!done || recorded.current) return;
    recorded.current = true;
    void fetch("/api/progress/books", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bookId: book.id }),
    }).catch(() => {
      /* 記録できなくても、読めた事実は消えない */
    });
  }, [done, book.id]);

  /* 画面を離れたら音を止める */
  useEffect(() => stopBookPlayback, []);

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

  function tap(objectId: string) {
    if (done) return;
    if (objectId === page.targetId) {
      stopBookPlayback();
      setPlaying(false);
      setWrongObjectId(null);
      if (lastPage) {
        setDone(true);
      } else {
        setPageIndex((index) => index + 1);
      }
    } else {
      setWrongObjectId(objectId);
    }
  }

  function restart() {
    stopBookPlayback();
    setPlaying(false);
    recorded.current = false;
    setBlocked(false);
    setWrongObjectId(null);
    setPageIndex(0);
    setDone(false);
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:px-6 sm:py-8">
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

        <div className="relative mt-2">
          <svg
            viewBox={`0 0 ${TOUCH_TALK_VIEWBOX.width} ${TOUCH_TALK_VIEWBOX.height}`}
            className="h-auto w-full"
            role="group"
            aria-label={page.prompt}
          >
            <TouchTalkDefs />
            {TOUCH_TALK_BACKGROUND_ART[page.background]()}
            {page.objects.map((object) => {
              const Shape = TOUCH_TALK_SHAPE_ART[object.shape];
              const size = TOUCH_TALK_MIN_TAP_SIZE * object.scale;
              const isWrong = wrongObjectId === object.id;
              return (
                <g
                  key={object.id}
                  transform={`translate(${object.x} ${object.y}) scale(${object.scale})`}
                >
                  {/* 揺れは位置・拡大の外側ではなく内側に掛ける（transform を上書きしない） */}
                  <g className={isWrong ? "anim-shake" : undefined}>
                    <Shape />
                    <rect
                      x={-size / 2}
                      y={-size / 2}
                      width={size}
                      height={size}
                      fill="transparent"
                      pointerEvents="all"
                      role="button"
                      tabIndex={0}
                      aria-label={TOUCH_TALK_SHAPES[object.shape].label}
                      onClick={() => tap(object.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          tap(object.id);
                        }
                      }}
                    />
                  </g>
                  <text
                    y={size / 2 + 26}
                    textAnchor="middle"
                    fontSize="20"
                    fontFamily="var(--font-rounded)"
                    fontWeight="700"
                    fill="var(--color-ink)"
                    stroke="var(--color-bunny)"
                    strokeWidth="5"
                    strokeLinejoin="round"
                    paintOrder="stroke"
                  >
                    {TOUCH_TALK_SHAPES[object.shape].label}
                  </text>
                </g>
              );
            })}
          </svg>

          <span className="absolute top-2 right-2 rounded-chip bg-white/90 px-3 py-1 text-kid-caption font-extrabold text-ink-muted shadow-button">
            {pageIndex + 1} / {book.pages.length} ページめ
          </span>
        </div>

        <div aria-live="polite" className="px-4 pt-4 pb-5 sm:px-6">
          <p className="text-center text-kid-body font-extrabold text-ink">{page.englishText}</p>
          <p className="mt-1 text-center text-kid-label font-bold text-ink-muted">
            {page.japaneseText}
          </p>

          {wrongObject && (
            <p className="mt-3 text-center text-kid-caption font-extrabold text-danger">
              それは {TOUCH_TALK_SHAPES[wrongObject.shape].label}。{targetLabel} を さがしてね。
            </p>
          )}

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
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:justify-center">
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
        ただしい ものを さわると、おはなしが すすむよ。
      </p>
    </main>
  );
}

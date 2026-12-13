"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MuteToggle } from "@/components/audio/MuteToggle";
import { Button, LinkButton } from "@/components/ui";
import { playBookPage, stopBookPlayback } from "@/lib/audio/book-playback";
import { isMuted, subscribeMuted } from "@/lib/audio/settings";
import { useAudioMuted } from "@/lib/audio/use-audio-muted";
import type { TouchTalkBook, TouchTalkObject } from "@/lib/books/touch-talk";

/**
 * タッチ＆トーク絵本のリーダー — issue #155
 *
 * 挿絵の商品をタッチすると、その商品だけを画像から切り抜いたパーツが
 * 「ぽん」と浮き上がり、英単語を表示・読み上げる。正解（targetId）を
 * タッチすると物語が進む（最終ページなら読了）。
 *
 * - 音声ナレーションはページを開くと自動で鳴る（既存の絵本と同じ）
 * - 商品の単語は端末の speechSynthesis で読む（サンプル実装。後で生成音声に差し替え可）
 * - 読了は最後のページの正解をタッチしたとき 1 回だけ記録する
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
  /** いま「ぽん」と浮いている商品 */
  const [activeObjectId, setActiveObjectId] = useState<string | null>(null);
  /** いま表示している英単語 */
  const [spokenWord, setSpokenWord] = useState<string | null>(null);
  const recorded = useRef(false);

  const page = book.pages[pageIndex];
  const lastPage = pageIndex === book.pages.length - 1;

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

  function speakWord(word: string) {
    if (muted) return;
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  }

  function tap(object: TouchTalkObject) {
    if (done) return;

    /* ぽん、と浮き上がる */
    setActiveObjectId(object.id);
    window.setTimeout(() => setActiveObjectId(null), 500);

    /* 単語を表示して読み上げる */
    setSpokenWord(object.word);
    speakWord(object.word);

    /* 正解なら物語を進める */
    if (object.id === page.targetId) {
      stopBookPlayback();
      setPlaying(false);
      if (lastPage) {
        setDone(true);
      } else {
        setPageIndex((index) => index + 1);
      }
    }
  }

  function restart() {
    stopBookPlayback();
    setPlaying(false);
    recorded.current = false;
    setBlocked(false);
    setActiveObjectId(null);
    setSpokenWord(null);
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

        {/* 挿絵＋タップ領域 */}
        <div
          className="relative mx-4 mt-3 select-none overflow-hidden rounded-2xl border-4 border-white shadow-card"
          style={{ aspectRatio: "8 / 5" }}
        >
          {/* ベースの挿絵 */}
          <img
            src={page.imageUrl}
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          {/* 商品ごとの切り抜きレイヤー（タップで浮き上がる） */}
          {page.objects.map((object) => {
            const active = activeObjectId === object.id;
            return (
              <button
                key={object.id}
                type="button"
                aria-label={object.word}
                onClick={() => tap(object)}
                className="absolute inset-0 cursor-pointer appearance-none border-0 p-0"
                style={{
                  backgroundImage: `url(${page.imageUrl})`,
                  backgroundSize: "100% 100%",
                  clipPath: `inset(${object.clipTop}% ${object.clipRight}% ${object.clipBottom}% ${object.clipLeft}% round 12px)`,
                  transformOrigin: `${object.originX}% ${object.originY}%`,
                  transform: active ? "scale(1.08) translateY(-6px)" : "none",
                  filter: active ? "drop-shadow(0 8px 12px rgba(0,0,0,0.25))" : "none",
                  transition: "transform 0.35s cubic-bezier(0.34,1.56,0.64,1), filter 0.2s",
                  zIndex: active ? 5 : 1,
                }}
              />
            );
          })}
        </div>

        {/* タップした単語 */}
        <div
          aria-live="polite"
          className="mt-3 min-h-10 px-4 text-center text-2xl font-extrabold text-focus"
        >
          {spokenWord ?? ""}
        </div>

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
        えの なかの ものを タッチすると、なまえを おしえてくれるよ。
      </p>
    </main>
  );
}

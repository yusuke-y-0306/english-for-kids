"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { MuteToggle } from "@/components/audio/MuteToggle";
import { Button, LinkButton } from "@/components/ui";
import { playBookPage, stopBookPlayback } from "@/lib/audio/book-playback";
import { isMuted, subscribeMuted } from "@/lib/audio/settings";
import { useAudioMuted } from "@/lib/audio/use-audio-muted";
import type { InteractiveBook } from "@/lib/books/interactive";
import { sendProgress } from "@/lib/progress/client";

/**
 * 分岐絵本のリーダー — issue #91
 *
 * 直線絵本 (`BookReader`) との違いは **ページ送りが選択肢で決まる** こと。
 * 迷子にならないよう、次の 3 つだけを画面に出す。
 *
 * - 挿絵と英文（いま読む 1 ページ）
 * - 音を聞き直すボタン
 * - 次のページを選ぶ 2 つのボタン（最終ページなら「おしまい」）
 *
 * 「まえ」で戻る操作は作らない。分岐の途中で戻ると、選んだ道が消えて
 * 子どもが混乱するため。やり直したいときは「はじめから」を押す。
 *
 * 音はアプリ共通のミュート設定 (#84) に従う。ページをめくると自動で鳴らし、
 * ブラウザに止められたらボタンで鳴らせる（初回だけ自動再生が効かない）。
 *
 * 読了は最終ページに着いたとき **1 回だけ** 送る（絵本 ID が冪等キー）。
 */

type Props = {
  book: InteractiveBook;
  /** すでに読み終えているか（一覧から来たときの表示用） */
  alreadyRead: boolean;
};

export default function InteractiveBookReader({ book, alreadyRead }: Props) {
  const muted = useAudioMuted();
  /** 通ってきたページ。末尾がいま表示しているページ */
  const [trail, setTrail] = useState<string[]>([book.startPageId]);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const recorded = useRef(false);

  const pageId = trail[trail.length - 1] ?? book.startPageId;
  const page = book.pages[pageId];
  const choices = page.choices ?? [];
  const finished = choices.length === 0;

  /* 最終ページに着いたら 1 回だけ記録する（失敗しても読書は止めない） */
  useEffect(() => {
    if (!finished || recorded.current) return;
    recorded.current = true;
    void sendProgress("/api/progress/books", { bookId: book.id }).then((ok) => {
      /* 送れなかったら印を戻す (はじめから読めば再挑戦する) — #183 */
      if (!ok) recorded.current = false;
    });
  }, [finished, book.id]);

  /* 画面を離れたら音を止める */
  useEffect(() => stopBookPlayback, []);

  /* ミュートにされたら止める（押せないボタンで鳴り続けない） */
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

  /* ページが変わったら、読める子は音だけで追えるように自動で鳴らす */
  useEffect(() => {
    if (muted) return;
    play(page.audioUrl);
    return stopBookPlayback;
  }, [play, muted, page.audioUrl]);

  function listen() {
    if (muted) return;
    play(page.audioUrl);
  }

  function choose(nextPageId: string) {
    stopBookPlayback();
    setPlaying(false);
    setTrail((current) => [...current, nextPageId]);
  }

  function restart() {
    stopBookPlayback();
    setPlaying(false);
    recorded.current = false;
    setBlocked(false);
    setTrail([book.startPageId]);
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
        <div className="relative">
          <Image
            src={page.imageUrl}
            alt=""
            width={1280}
            height={714}
            priority
            className="h-auto w-full"
          />
          <span className="absolute top-2 right-2 rounded-chip bg-white/90 px-3 py-1 text-kid-caption font-extrabold text-ink-muted shadow-button">
            {trail.length} ページめ
          </span>
        </div>

        <div aria-live="polite" className="px-4 pt-4 pb-5 sm:px-6">
          <p className="text-center text-[1.35rem] leading-snug font-extrabold text-ink sm:text-[1.6rem]">
            {page.englishText}
          </p>
          <p className="mt-2 text-center text-kid-label leading-relaxed font-bold text-ink-muted">
            {page.japaneseText}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {page.vocabulary.map((entry) => (
              <span
                key={entry.word}
                className="inline-flex items-center gap-1.5 rounded-chip bg-surface-muted px-3 py-1.5 text-kid-caption font-extrabold text-ink"
              >
                <span className="text-secondary">{entry.word}</span>
                <span className="font-bold text-ink-muted">{entry.meaning}</span>
              </span>
            ))}
          </div>

          <div className="mt-5 flex flex-col items-center gap-2">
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

      {finished ? (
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
      ) : (
        <nav aria-label="つぎの ページを えらぶ" className="flex flex-col gap-2.5">
          {choices.map((choice, index) => (
            <button
              key={choice.nextPageId}
              type="button"
              onClick={() => choose(choice.nextPageId)}
              className="group flex min-h-14 w-full items-center gap-3 rounded-card border-4 border-white bg-white/90 px-5 py-3 text-left shadow-card transition hover:-translate-y-0.5 hover:border-[#ffd9a8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <span
                aria-hidden
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ffe9d1] text-base font-extrabold text-secondary"
              >
                {index + 1}
              </span>
              <span className="text-kid-body font-extrabold text-ink">{choice.label}</span>
              <span aria-hidden className="ml-auto text-lg text-ink-muted">
                →
              </span>
            </button>
          ))}
        </nav>
      )}

      <p className="text-center text-kid-caption font-bold text-ink-muted">
        えらんだ みちで おはなしが かわるよ。
      </p>
    </main>
  );
}

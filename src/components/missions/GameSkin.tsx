"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { MuteToggle } from "@/components/audio/MuteToggle";
import { cn } from "@/components/ui/cn";
import { Buddy, CustomerBunny } from "./Buddy";
import { CloseIcon, SpeakerIcon } from "./icons";
import { ProgressTrail } from "./ProgressTrail";
import type { MissionView } from "./skin-types";

/**
 * 見た目 B: ゲームのような画面 — issue #177
 *
 * - 画面ぜんたいが「おみせの なか」（ウェブページに見えないよう、全画面で重ねる）
 * - 1 画面に やることは 1 つ（聞く → 絵を選ぶ）
 * - バディがずっと そばにいて、短い一言を言う（同じ文を音声でも読み上げる）
 * - 進み具合は、いつも同じ場所に出す
 * - 正解は「せいかい！」、まちがいは「おしい！」。まちがいは責めずに、正解を見せる
 * - 終わりの画面のボタンは 2 つだけ（やめる / もういちど）
 *
 * 色はトークンだけ。動きは `motion-safe:` のときだけ。
 */

const BTN =
  "inline-flex min-h-14 select-none items-center justify-center gap-2 rounded-button px-8 text-[1.15rem] font-extrabold transition active:translate-y-1 active:shadow-none";

function Bubble({
  children,
  className,
  tail = "left",
}: {
  children: ReactNode;
  className?: string;
  tail?: "left" | "bottom";
}) {
  return (
    <div
      className={cn(
        "relative rounded-2xl border-4 border-white bg-white px-4 py-2 text-ink shadow-card",
        className,
      )}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          "absolute h-4 w-4 rotate-45 border-white bg-white",
          tail === "left" && "top-1/2 -left-2.5 -translate-y-1/2 border-b-4 border-l-4",
          tail === "bottom" && "-bottom-2.5 left-8 border-r-4 border-b-4",
        )}
      />
    </div>
  );
}

/** 答えのあとに、お客さんのセリフの中の「答えの語」に下線を引く */
function underlineTarget(sentence: string, word: string) {
  const index = sentence.toLowerCase().indexOf(word.toLowerCase());
  if (index < 0) return sentence;
  const end = index + word.length;
  return (
    <>
      {sentence.slice(0, index)}
      <u className="decoration-rainbow-orange decoration-4 underline-offset-4">
        {sentence.slice(index, end)}
      </u>
      {sentence.slice(end)}
    </>
  );
}

export default function GameSkin({ view }: { view: MissionView }) {
  const { state, mission } = view;
  const asking = state.phase === "asking";
  const answered = state.phase === "answered";
  const finished = state.phase === "finished";
  const playing = asking || answered;

  return (
    <div
      data-skin="game"
      className="fixed inset-0 z-50 flex flex-col overflow-hidden"
      style={{
        background:
          "linear-gradient(180deg, var(--color-cream) 0%, var(--color-surface-muted) 60%, var(--color-path) 100%)",
      }}
    >
      {/* おみせの ひさし（しましま）と カウンター */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-[7dvh] border-b-4 border-white"
        style={{
          backgroundImage:
            "repeating-linear-gradient(90deg, var(--color-rainbow-red) 0 6vw, var(--color-bunny) 6vw 12vw)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[34dvh] border-t-8 border-bear-deep"
        style={{
          background: "linear-gradient(180deg, var(--color-bear) 0%, var(--color-bear-deep) 100%)",
        }}
      />

      {/* うえの バー: 進み具合 / 見た目の切り替え / おと / やめる */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 pt-[calc(7dvh+0.5rem)] pb-1 landscape:px-5">
        {playing || finished ? (
          <ProgressTrail total={view.total} current={view.stepNumber} done={finished} />
        ) : (
          <span />
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Link
            href={view.switchHref}
            className="rounded-full bg-white/80 px-3 py-1.5 text-kid-caption font-extrabold whitespace-nowrap text-ink-muted"
          >
            みため：ゲーム → ふつう
          </Link>
          <MuteToggle />
          <Link
            href="/"
            aria-label="やめる"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink shadow-[0_2px_0_rgba(122,104,87,0.16)]"
          >
            <CloseIcon />
          </Link>
        </div>
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3 landscape:flex-row landscape:items-end landscape:gap-4 landscape:px-5">
        {/* バディ */}
        <aside className="flex shrink-0 items-end gap-2 landscape:w-[24vw] landscape:flex-col landscape:items-center landscape:gap-1">
          <Bubble tail="bottom" className="landscape:order-first max-w-[60vw] text-center landscape:max-w-full">
            <p aria-live="polite" className="text-[clamp(0.95rem,2.6dvh+0.4vw,1.35rem)] font-extrabold">
              {view.buddyText}
            </p>
          </Bubble>
          <Buddy
            mood={view.mood}
            className={cn(
              "h-[min(18dvh,22vw)] w-auto landscape:h-[min(32dvh,20vw)]",
              view.mood === "happy" && "motion-safe:animate-bounce",
            )}
          />
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col justify-end gap-2 landscape:gap-3 landscape:self-stretch">
          {/* はじめる */}
          {state.phase === "intro" && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4">
              <p className="rounded-2xl bg-white/90 px-5 py-3 text-center text-[clamp(1.1rem,3.4dvh+1vw,1.9rem)] font-extrabold text-ink shadow-card">
                {mission.title}
              </p>
              <button
                type="button"
                onClick={view.onStart}
                className={cn(BTN, "min-h-16 bg-primary text-primary-ink shadow-primary px-12 text-[1.4rem]")}
              >
                はじめる
              </button>
            </div>
          )}

          {/* お客さん（セリフ） */}
          {playing && (
            <div className="flex min-h-0 flex-1 items-center gap-3">
              <CustomerBunny className="h-[min(14dvh,20vw)] w-auto shrink-0 landscape:h-[min(26dvh,16vw)]" />
              <Bubble className="min-w-0 flex-1">
                <div className="flex items-center gap-3">
                  <p className="min-w-0 flex-1 text-[clamp(1rem,2.4dvh+1.6vw,2.1rem)] leading-tight font-extrabold">
                    {answered ? underlineTarget(view.step.english, view.target.word) : view.step.english}
                  </p>
                  <button
                    type="button"
                    onClick={view.onReplay}
                    disabled={view.muted}
                    aria-label="もういちど きく"
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-focus text-white shadow-button disabled:opacity-45"
                  >
                    <SpeakerIcon className="h-7 w-7" />
                  </button>
                </div>
              </Bubble>
            </div>
          )}

          {/* 3 枚の絵カード（カウンターの上） */}
          {playing && (
            <ul className="flex items-end justify-center gap-[3vw] pb-1">
              {view.choices.map((item) => {
                const isTarget = item.id === view.target.id;
                const chosen = state.chosenId === item.id;
                return (
                  <li
                    key={item.id}
                    data-choice={item.id}
                    data-correct={isTarget ? "true" : "false"}
                    className={cn(
                      "relative w-[min(26vw,22dvh)] landscape:w-[min(18vw,30dvh)]",
                      answered && !isTarget && !chosen && "opacity-60",
                    )}
                  >
                    <button
                      type="button"
                      aria-label={item.word}
                      disabled={!asking}
                      onClick={() => view.onChoose(item.id)}
                      className={cn(
                        "flex aspect-square w-full items-center justify-center rounded-2xl border-4 bg-white p-2 shadow-card transition active:scale-95",
                        answered && isTarget
                          ? "border-success ring-4 ring-rainbow-yellow"
                          : answered && chosen
                            ? "border-danger"
                            : "border-white",
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- 背景透明の PNG をそのまま出す */}
                      <img
                        src={item.imageUrl}
                        alt=""
                        draggable={false}
                        className="max-h-full max-w-full object-contain"
                      />
                    </button>
                    <button
                      type="button"
                      aria-label={`${item.word} を きく`}
                      onClick={() => view.onSpeak(item)}
                      disabled={view.muted}
                      className="absolute -top-3 -left-3 flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-rainbow-green text-white shadow-button disabled:opacity-45"
                    >
                      <SpeakerIcon className="h-6 w-6" />
                    </button>
                    {answered && isTarget && (
                      <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-success px-3 py-0.5 text-kid-label font-extrabold whitespace-nowrap text-white">
                        これ！
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      {/* せいかい / おしい */}
      {answered && (
        <div className="absolute inset-x-0 top-[calc(7dvh+7rem)] z-20 flex justify-center px-3 landscape:top-[calc(7dvh+3.5rem)]">
          <div
            role="status"
            className={cn(
              "flex max-w-[92vw] flex-col items-center gap-2 rounded-3xl border-4 px-6 py-3 shadow-float landscape:flex-row landscape:gap-4",
              state.correct ? "border-success bg-success-soft" : "border-danger bg-danger-soft",
            )}
          >
            <div className="text-center">
              <p
                className={cn(
                  "text-[clamp(1.6rem,6dvh+1vw,2.8rem)] leading-none font-extrabold whitespace-nowrap",
                  state.correct ? "text-success" : "text-danger",
                )}
              >
                {state.correct ? "せいかい！" : "おしい！"}
              </p>
              <p className="mt-1 text-[clamp(1rem,3dvh+0.6vw,1.4rem)] font-extrabold text-ink">
                {view.jaText}
              </p>
            </div>
            <button
              type="button"
              onClick={view.onNext}
              className={cn(BTN, "bg-primary text-primary-ink shadow-primary")}
            >
              {view.stepNumber >= view.total ? "けっか" : "つぎへ"}
            </button>
          </div>
        </div>
      )}

      {/* けっか: ボタンは 2 つだけ */}
      {finished && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-ink/30 px-3">
          <div
            role="status"
            className="flex max-w-[92vw] flex-col items-center gap-2 rounded-3xl border-4 border-white bg-white px-8 py-5 text-center shadow-float"
          >
            <p className="text-[clamp(1.1rem,3.4dvh+1vw,1.6rem)] font-extrabold text-rainbow-orange">
              ミッション クリア！
            </p>
            <p className="text-[clamp(2.4rem,10dvh+2vw,4rem)] leading-none font-extrabold text-ink">
              {state.score} / {view.total}
            </p>
            <p className="text-[clamp(1rem,3dvh+0.6vw,1.4rem)] font-extrabold text-ink">
              {view.resultText}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/"
                className={cn(BTN, "border-4 border-white bg-focus text-white shadow-button")}
              >
                やめる
              </Link>
              <button
                type="button"
                onClick={view.onRestart}
                className={cn(BTN, "bg-primary text-primary-ink shadow-primary")}
              >
                もういちど
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

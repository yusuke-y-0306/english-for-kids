"use client";

import Link from "next/link";
import { MuteToggle } from "@/components/audio/MuteToggle";
import { Button, LinkButton } from "@/components/ui";
import { cn } from "@/components/ui/cn";
import { SpeakerIcon } from "./icons";
import type { MissionView } from "./skin-types";
import { TidyRoom } from "./TidySpot";

/**
 * 見た目 A: 今のアプリの見た目（カード・ボタン・ヘッダー）に、ミッションの流れだけを足したもの。
 * issue #177
 */
export default function PlainSkin({ view }: { view: MissionView }) {
  const { state, mission } = view;
  const asking = state.phase === "asking";
  const answered = state.phase === "answered";

  return (
    <main className="app-shell app-shell--practice app-main flex flex-col gap-4" data-skin="plain">
      <header className="flex items-center justify-between gap-2 rounded-full border-2 border-white bg-white/85 px-3 py-2 shadow-card sm:px-4">
        <Link
          href="/missions"
          className="rounded-full px-2 py-1.5 text-kid-label font-extrabold whitespace-nowrap text-ink-muted transition hover:bg-surface-muted hover:text-ink"
        >
          ← もどる
        </Link>
        <h1 className="truncate text-base font-extrabold text-ink">{mission.title}</h1>
        <MuteToggle />
      </header>

      <section className="rounded-card border-4 border-white bg-white/90 px-4 py-5 shadow-card sm:px-6">
        {state.phase === "intro" && (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <p className="text-kid-title font-extrabold text-primary-ink">{view.buddyText}</p>
            <p className="text-kid-label font-bold text-ink-muted">
              えいごを きいて、ただしい ものを えらんでね。4 もん あるよ。
            </p>
            <Button size="lg" onClick={view.onStart}>
              はじめる
            </Button>
          </div>
        )}

        {(asking || answered) && (
          <div className="flex flex-col gap-4">
            <p className="text-center text-kid-label font-extrabold text-ink-muted">
              {view.stepNumber} / {view.total} もんめ
            </p>

            <div className="flex flex-col items-center gap-2 rounded-2xl bg-surface-muted px-4 py-4 text-center">
              <p className="text-kid-title font-extrabold text-ink">{view.step.english}</p>
              <Button variant="secondary" size="md" onClick={view.onReplay} disabled={view.muted}>
                <SpeakerIcon className="h-5 w-5" />
                もういちど きく
              </Button>
            </div>

            <ul className="mx-auto grid w-full max-w-md grid-cols-3 gap-3">
              {view.choices.map((item) => {
                const isTarget = item.id === view.target.id;
                const chosen = state.chosenId === item.id;
                return (
                  <li
                    key={item.id}
                    data-choice={item.id}
                    data-correct={isTarget ? "true" : "false"}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-2xl border-4 bg-white p-2 shadow-card transition",
                      answered && isTarget && "border-success",
                      answered && chosen && !isTarget && "border-danger opacity-70",
                      !answered && "border-white",
                      answered && !isTarget && !chosen && "border-white opacity-60",
                    )}
                  >
                    <button
                      type="button"
                      aria-label={item.word}
                      disabled={!asking}
                      onClick={() => view.onChoose(item.id)}
                      className="flex aspect-square w-full items-center justify-center rounded-xl p-1"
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
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-muted text-secondary"
                    >
                      <SpeakerIcon className="h-5 w-5" />
                    </button>
                  </li>
                );
              })}
            </ul>

            {answered && (
              <div
                aria-live="polite"
                className={cn(
                  "flex flex-col items-center gap-2 rounded-2xl px-4 py-4 text-center",
                  state.correct ? "bg-success-soft" : "bg-danger-soft",
                )}
              >
                <p
                  className={cn(
                    "text-kid-title font-extrabold",
                    state.correct ? "text-success" : "text-danger",
                  )}
                >
                  {view.buddyText}
                </p>
                <p className="text-kid-body font-extrabold text-ink">{view.jaText}</p>
                <Button size="lg" onClick={view.onNext}>
                  {view.stepNumber >= view.total ? "けっかを みる" : "つぎへ"}
                </Button>
              </div>
            )}
          </div>
        )}

        {state.phase === "finished" && (
          <div className="flex flex-col items-center gap-3 py-4 text-center" aria-live="polite">
            <p className="text-kid-hero font-extrabold text-primary-ink">
              {state.score} / {view.total}
            </p>
            <p className="text-kid-body font-extrabold text-ink">{view.resultText}</p>
            {mission.steps.at(-1)?.wearUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す
              <img src={mission.steps.at(-1)!.wearUrl} alt="したくが できた ウサギ" className="h-40 object-contain" />
            )}
            {mission.steps.some((step) => step.place) && (
              <div className="w-64">
                <TidyRoom mission={mission} />
              </div>
            )}
            {mission.dish && (
              // eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す
              <img src={mission.dish.resultUrl} alt={mission.dish.name} className="h-40 object-contain" />
            )}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <LinkButton href="/missions" variant="secondary" size="lg">
                やめる
              </LinkButton>
              <Button size="lg" onClick={view.onRestart}>
                もういちど
              </Button>
            </div>
          </div>
        )}
      </section>

      <p className="text-center text-kid-caption font-bold text-ink-muted">
        <Link href={view.switchHref} className="underline">
          みため：ふつう → ゲーム に かえる
        </Link>
      </p>
    </main>
  );
}

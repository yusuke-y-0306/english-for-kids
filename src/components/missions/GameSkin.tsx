"use client";

import Link from "next/link";
import { MuteToggle } from "@/components/audio/MuteToggle";
import { cn } from "@/components/ui/cn";
import { wearingOf } from "@/lib/missions/mission-state";
import { CloseIcon, SpeakerIcon } from "./icons";
import type { BuddyMood, MissionView } from "./skin-types";
import { TidyRoom, TidySpot } from "./TidySpot";
import styles from "./game.module.css";

/**
 * 見た目 B: ゲームのような画面 — issue #177
 *
 * - 画面ぜんたいが「おみせの なか」。左に お客さん（ウサギ）、右に バディ（クマ）
 * - 2 人の表情は、答えに合わせて変わる
 * - 正解は「せいかい！」、まちがいは「おしい！」。まちがいは責めずに、正解を見せる
 * - 終わりの画面のボタンは 2 つだけ（やめる / もういちど）
 *
 * 背景と表情違いは `scripts/generate-art.mjs` + `scripts/cutout-art.mjs` で作る。
 */

const ART = "/missions/otukai";
const MOODS: BuddyMood[] = ["normal", "happy", "sad"];

/* ふつうの顔と品物は、えほん「おつかい」の絵をそのまま使う。表情違いだけを作り足した */
const BOOK_ART = { bear: "buddy", bunny: "mom" } as const;

const artFor = (who: "bear" | "bunny", mood: BuddyMood) =>
  mood === "normal" ? `/books/otukai/items/${BOOK_ART[who]}.png` : `${ART}/${who}-${mood}.webp`;

type CharacterProps = {
  who: "bear" | "bunny";
  mood: BuddyMood;
  alt: string;
  /** 着替えた絵。あるときは、表情の絵のかわりにこれを出す */
  wear?: string | null;
};

function Character({ who, mood, alt, wear }: CharacterProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す
    <img
      src={wear ?? artFor(who, mood)}
      alt={alt}
      data-mood={mood}
      draggable={false}
      className={cn(styles.character, mood === "happy" ? styles.jump : styles.idle)}
    />
  );
}

function Star({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn(styles.star, className)}>
      <path d="m12 2 3 6.5 7 .8-5.200 4.800 1.400 7L12 17.600 5.800 21.100l1.400-7L2 9.300l7-.8Z" />
    </svg>
  );
}

/** 材料がたまっていくなべ。全部そろったら料理に変わる — issue #186 */
function Dish({ view }: { view: MissionView }) {
  const { mission, state } = view;
  const { dish } = mission;
  if (!dish) return null;
  const done = state.phase === "finished";
  /* 答えたら（まちがいでも正解を見せて）その材料を入れる。責めずに、必ず完成する */
  const count = done
    ? mission.steps.length
    : state.phase === "intro"
      ? 0
      : state.stepIndex + (state.phase === "answered" ? 1 : 0);
  const added = mission.steps
    .slice(0, count)
    .map((step) => mission.items.find((item) => item.id === step.targetId)!);

  return (
    <div className={styles.dish} data-dish={done ? "done" : added.length}>
      {done ? (
        // eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す
        <img src={dish.resultUrl} alt={dish.name} className={cn(styles.dishResult, styles.pop)} />
      ) : (
        <div className={styles.potBox}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す */}
          <img src={dish.potUrl} alt="なべ" className={styles.pot} />
          <ul className={styles.added} aria-label="いれた ざいりょう">
            {added.map((item) => (
              <li key={item.id} className={styles.pop}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す */}
                <img src={item.imageUrl} alt={item.word} />
              </li>
            ))}
          </ul>
        </div>
      )}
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
      <u>{sentence.slice(index, end)}</u>
      {sentence.slice(end)}
    </>
  );
}

/** いまの問いの片づけ場所。終わったら、片づいた場所を全部見せる — issue #189 */
function Tidy({ view }: { view: MissionView }) {
  const { mission, state, step } = view;
  if (!step.place || state.phase === "intro") return null;
  return (
    <div className={cn(styles.dish, styles.tidy)}>
      {state.phase === "finished" ? (
        <TidyRoom mission={mission} />
      ) : (
        <TidySpot key={step.id} mission={mission} step={step} placed={state.phase === "answered"} />
      )}
    </div>
  );
}

export default function GameSkin({ view }: { view: MissionView }) {
  const { state, mission, mood } = view;
  const asking = state.phase === "asking";
  const answered = state.phase === "answered";
  const finished = state.phase === "finished";
  const playing = asking || answered;
  /* なべや片づけ場所があるミッションは、ウサギの側を広げる */
  const tidying = mission.steps.some((step) => step.place);
  const wide = Boolean(mission.dish) || tidying;

  return (
    <div
      data-skin="game"
      className={styles.stage}
      style={{ "--scene": `url("${mission.backgroundUrl}")` } as React.CSSProperties}
    >
      <header className={styles.header}>
        {playing || finished ? (
          <ol
            className={styles.trail}
            aria-label={`${view.stepNumber} もんめ（ぜんぶで ${view.total} もん）`}
          >
            {Array.from({ length: view.total }, (_, index) => {
              const number = index + 1;
              const passed = finished || number < view.stepNumber;
              const now = !finished && number === view.stepNumber;
              return (
                <li key={number} aria-current={now ? "step" : undefined}>
                  <Star className={passed ? styles.starOn : now ? styles.starNow : undefined} />
                </li>
              );
            })}
          </ol>
        ) : (
          <span />
        )}
        <div className={styles.tools}>
          <Link href={view.switchHref} className={styles.switch}>
            みため：ゲーム → ふつう
          </Link>
          <MuteToggle />
          <Link href="/missions" aria-label="やめる" className={cn(styles.round, styles.quit)}>
            <CloseIcon />
          </Link>
        </div>
      </header>

      <main className={cn(styles.scene, wide && styles.kitchen, tidying && styles.bedroom)}>
        <div className={cn(styles.customer, wide && styles.cook)}>
          <Character
            who="bunny"
            mood={mood}
            wear={wearingOf(mission.steps, state)}
            alt={mission.dish ? "コックのウサギ" : "お客さんのウサギ"}
          />
          <Dish view={view} />
          <Tidy view={view} />
        </div>

        <section className={cn(styles.play, !playing && styles.center)}>
          {state.phase === "intro" && (
            <div className={cn(styles.result, styles.pop)}>
              <h1 className={styles.shout}>{mission.title}</h1>
              <button type="button" onClick={view.onStart} className={cn(styles.btn, styles.yellow)}>
                はじめる
              </button>
            </div>
          )}

          {asking && (
            <div key={view.step.id} className={cn(styles.bubble, styles.order, styles.pop)}>
              <p>{view.step.english}</p>
              <button
                type="button"
                onClick={view.onReplay}
                disabled={view.muted}
                aria-label="もういちど きく"
                className={cn(styles.round, styles.blue)}
              >
                <SpeakerIcon className="h-8 w-8" />
              </button>
            </div>
          )}

          {answered && (
            <div role="status" className={cn(styles.verdict, styles.pop)}>
              <p className={cn(styles.shout, !state.correct && styles.soft)}>
                {state.correct ? "せいかい！" : "おしい！"}
              </p>
              <p className={styles.bubble}>{underlineTarget(view.step.english, view.target.word)}</p>
              <p className={styles.bubble}>{view.jaText}</p>
            </div>
          )}

          {playing && (
            <ul key={`cards-${view.step.id}`} className={styles.cards}>
              {view.choices.map((item, index) => {
                const isTarget = item.id === view.target.id;
                const chosen = state.chosenId === item.id;
                return (
                  <li
                    key={item.id}
                    data-choice={item.id}
                    data-correct={isTarget ? "true" : "false"}
                    className={cn(styles.choice, styles.pop, answered && !isTarget && styles.dim)}
                    style={{ animationDelay: `${index * 90}ms` }}
                  >
                    <button
                      type="button"
                      aria-label={item.word}
                      disabled={!asking}
                      onClick={() => view.onChoose(item.id)}
                      className={styles.card}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す */}
                      <img src={item.imageUrl} alt="" draggable={false} />
                    </button>
                    <button
                      type="button"
                      aria-label={`${item.word} を きく`}
                      onClick={() => view.onSpeak(item)}
                      disabled={view.muted}
                      className={cn(styles.round, styles.green, styles.listen)}
                    >
                      <SpeakerIcon className="h-6 w-6" />
                    </button>
                    {answered && (isTarget || chosen) && (
                      <svg viewBox="0 0 100 100" aria-hidden className={cn(styles.mark, styles.pop)}>
                        {isTarget ? (
                          <circle cx="50" cy="50" r="44" stroke="#f27d1c" strokeWidth="9" />
                        ) : (
                          <path d="m22 22 56 56M78 22 22 78" stroke="#3688c6" strokeWidth="11" />
                        )}
                      </svg>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {answered && (
            <div className={styles.buttons}>
              <button type="button" onClick={view.onNext} className={cn(styles.btn, styles.yellow)}>
                {view.stepNumber >= view.total ? "けっか" : "つぎへ"}
              </button>
            </div>
          )}

          {finished && (
            <div role="status" className={cn(styles.result, styles.pop)}>
              <p className={styles.shout}>クリア！</p>
              <p className={cn(styles.shout, styles.soft)}>
                {state.score} / {view.total}
              </p>
              <p className={cn(styles.bubble, styles.say)}>{view.resultText}</p>
              <div className={styles.buttons}>
                <Link href="/missions" className={cn(styles.btn, styles.blue)}>
                  やめる
                </Link>
                <button
                  type="button"
                  onClick={view.onRestart}
                  className={cn(styles.btn, styles.yellow)}
                >
                  もういちど
                </button>
              </div>
            </div>
          )}
        </section>

        <div className={styles.buddy}>
          <p aria-live="polite" className={cn(styles.bubble, styles.say)}>
            {view.buddyText}
          </p>
          <Character who="bear" mood={mood} alt="バディのクマ" />
        </div>
      </main>

      {/* 表情の絵は先に読み込んで、切り替えでちらつかないようにする */}
      <div hidden>
        {[
          ...MOODS.flatMap((m) => [artFor("bear", m), artFor("bunny", m)]),
          ...mission.steps.flatMap((step) => [step.wearUrl, step.place?.furnitureUrl].filter((url) => url !== undefined)),
        ].map((src) => (
          // eslint-disable-next-line @next/next/no-img-element -- 先読みだけ
          <img key={src} src={src} alt="" />
        ))}
      </div>
    </div>
  );
}

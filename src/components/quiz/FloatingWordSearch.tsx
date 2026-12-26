"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
  type CSSProperties,
} from "react";

import { MuteToggle } from "@/components/audio/MuteToggle";
import { playPraise, playWordAudio, stopWordAudio } from "@/lib/audio/play";
import { useAudioMuted } from "@/lib/audio/use-audio-muted";
import { newClientId } from "@/lib/client-id";
import {
  buildFloatingQuestion,
  QUIZ_LENGTH,
  type QuizQuestion,
} from "@/lib/quiz";
import {
  clampBodies,
  createRng,
  hashSeed,
  hitTest,
  initialBodies,
  PERSONALITIES,
  stepBodies,
  visibleIndexes,
  type Bounds,
  type FloatingBody,
  type Personality,
} from "@/lib/quiz/floating";
import { findWordById } from "@/lib/words";
import styles from "./floating.module.css";

/**
 * うごく ことばさがし — issue #172（#85 きいて えらぶ の 派生モード）
 *
 * 音を きいて、画面を うごいている 単語の 中から 正しい 1 語を さがして タップする。
 * たのしさ第一 なので:
 *  - ラウンドの 終わりは ない。当てた 数だけ 控えめに 数える
 *  - ミスしても 文字も 赤い採点も 出さない。何度でも 触れる
 *  - 当てたら 弾けて 消える + ほめことば (#85 の playPraise) + 1.2 秒の 間
 *  - 押せることが 見えるように、常時 うっすら 枠と 影を 出す
 *
 * 物理・当たり判定の 計算は `src/lib/quiz/floating.ts` の 純関数。
 * ここは「DOM に 反映する」だけ。
 */

type Round = { turn: number; question: QuizQuestion };

type Press = { index: number; kind: "hit" | "miss"; seq: number };

type Packet = {
  id: string;
  results: { answerId: string; wordId: string | null; correct: boolean }[];
};

/** 正解を 見せてから 次の 問題へ 進むまでの 間 (ms) */
const CORRECT_PAUSE_MS = 1200;

/** 押した 手応え (枠の 光) を 消すまで (ms) */
const PRESS_MS = 380;

/** iPhone 縦では 4 語に 減らす (#172)。768px 未満 = `max-ipad` と同じ境目 */
const NARROW_QUERY = "(max-width: 767px)";
const WIDE_WORDS = 7;
const NARROW_WORDS = 4;

/** 風船の色。かざりで、正解とは 関係ない（濃い文字が 読める 明るさに そろえる） */
const BALLOON_COLORS = ["#ff8fa8", "#ffd93d", "#8fe36b", "#ffab47", "#c9a7ff", "#5fe0d0", "#ff9f8a"];

/** 当てたときに 飛びちる 星の 向き */
const STAR_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

const PERSONALITY_CLASS: Record<Personality, string> = {
  bouncy: "fw-hop",
  floaty: "fw-breathe",
  wobbly: "fw-sway",
};

/** テスト用フック (`?motion=off`) と OS の 動きを 減らす 設定 */
function prefersStill(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (new URLSearchParams(window.location.search).get("motion") === "off") return true;
  } catch {
    /* URL が 読めなくても 続ける */
  }
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function makeRound(turn: number, used: readonly string[] = []): Round {
  const rng = createRng(hashSeed(`floating:${turn}`));
  return { turn, question: buildFloatingQuestion(rng, used) };
}

/* ------------------------------------------------------------------ *
 * 端末の 設定は「外部ストア」として 読む（`useAudioMuted` と同じ流儀）。
 * SSR では 既定値、ハイドレーション後に 実際の値へ 揃う。
 * ------------------------------------------------------------------ */

function subscribeMedia(query: string, onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(query);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** うごきを 止めるか（`?motion=off` / OS の 設定） */
function stillSnapshot(): boolean {
  return prefersStill();
}

function subscribeStill(onChange: () => void): () => void {
  return subscribeMedia("(prefers-reduced-motion: reduce)", onChange);
}

/** iPhone 縦か（768px 未満） */
function narrowSnapshot(): boolean {
  return window.matchMedia(NARROW_QUERY).matches;
}

function subscribeNarrow(onChange: () => void): () => void {
  return subscribeMedia(NARROW_QUERY, onChange);
}

/* URL の `?motion=off` が 変わったときも 作り直す（テストの ため） */
function subscribeStillWithUrl(onChange: () => void): () => void {
  const off = subscribeStill(onChange);
  if (typeof window === "undefined") return off;
  window.addEventListener("popstate", onChange);
  return () => {
    off();
    window.removeEventListener("popstate", onChange);
  };
}

export function FloatingWordSearch({ onExit }: { onExit: () => void }) {
  const [round, setRound] = useState<Round>(() => makeRound(0));
  const [phase, setPhase] = useState<"playing" | "correct">("playing");
  const [press, setPress] = useState<Press | null>(null);
  const [found, setFound] = useState(0);
  const [audioHint, setAudioHint] = useState<"none" | "blocked" | "muted">("none");
  const [ready, setReady] = useState(false);
  const [measureTick, setMeasureTick] = useState(0);

  /* 動きを 止める設定（`?motion=off` / 端末設定）と 狭い画面か どうか */
  const still = useSyncExternalStore(subscribeStillWithUrl, stillSnapshot, () => false);
  const narrow = useSyncExternalStore(subscribeNarrow, narrowSnapshot, () => false);

  const muted = useAudioMuted();
  const { turn, question } = round;

  const word = question.wordId ? (findWordById(question.wordId)?.word ?? null) : null;

  /* --- 画面に 出す 単語（狭い画面では 4 語。正解は 必ず 残す） --- */
  const visible = useMemo(() => {
    const rng = createRng(hashSeed(`pick:${turn}`));
    const limit = narrow ? NARROW_WORDS : WIDE_WORDS;
    return visibleIndexes(question.choices.length, question.answer, limit, rng).map(
      (index) => ({ index, label: question.choices[index] }),
    );
  }, [question, narrow, turn]);

  /* --- 個性（動きの ちがい）は 表示順に 3 つを 配る --- */
  const personalities = useMemo(
    () =>
      visible.map(
        (_, i) => PERSONALITIES[(i + turn) % PERSONALITIES.length] as Personality,
      ),
    [visible, turn],
  );

  /* --- DOM / 物理の 参照 --- */
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const bodiesRef = useRef<FloatingBody[]>([]);
  const boundsRef = useRef<Bounds>({ width: 0, height: 0 });
  const pressSeqRef = useRef(0);
  const foundRef = useRef(0);
  const usedRef = useRef<string[]>([]);
  const pressTimerRef = useRef<number | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const packetRef = useRef<Packet | null>(null);

  if (packetRef.current == null) packetRef.current = { id: newClientId(), results: [] };

  /* --- フォントが あとから 来たら 文字の 幅を 測り直す --- */
  useEffect(() => {
    let active = true;
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    void fonts?.ready.then(() => {
      if (active) setMeasureTick((tick) => tick + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  /* --- 位置を DOM に 反映する（毎フレーム React を 通さない） --- */
  const applyPositions = useCallback(() => {
    bodiesRef.current.forEach((body, i) => {
      const slot = slotRefs.current[i];
      if (slot) slot.style.transform = `translate3d(${body.x}px, ${body.y}px, 0)`;
    });
  }, []);

  /* --- 初期配置（重ならない・シード付き） --- */
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;

    const bounds = { width: field.clientWidth, height: field.clientHeight };
    if (bounds.width < 40 || bounds.height < 40) {
      setReady(false);
      return;
    }

    const inputs = visible.map((item, i) => {
      const el = buttonRefs.current[i];
      return {
        id: item.label,
        width: el?.offsetWidth || 120,
        height: el?.offsetHeight || 64,
      };
    });
    const rng = createRng(hashSeed(`layout:${turn}:${bounds.width}x${bounds.height}`));
    bodiesRef.current = initialBodies(inputs, bounds, rng, personalities);
    boundsRef.current = bounds;
    applyPositions();
    setReady(true);
  }, [turn, narrow, measureTick, visible, personalities, applyPositions]);

  /* --- 画面の 大きさが 変わったら 中に 戻す --- */
  useEffect(() => {
    const field = fieldRef.current;
    if (!field || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const bounds = { width: field.clientWidth, height: field.clientHeight };
      if (bounds.width < 40 || bounds.height < 40) return;
      boundsRef.current = bounds;
      if (bodiesRef.current.length === 0) {
        setMeasureTick((tick) => tick + 1);
        return;
      }
      bodiesRef.current = clampBodies(bodiesRef.current, bounds);
      applyPositions();
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, [applyPositions]);

  /* --- うごかす（止めている ときは 何もしない） --- */
  useEffect(() => {
    if (!ready || still || phase !== "playing") return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      bodiesRef.current = stepBodies(bodiesRef.current, boundsRef.current, dt);
      applyPositions();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, still, phase, turn, applyPositions]);

  /* --- 出題した単語を 覚えて 続けて 出さない --- */
  useEffect(() => {
    const id = question.wordId;
    if (!id) return;
    usedRef.current = [...usedRef.current.filter((x) => x !== id), id].slice(-7);
  }, [question]);

  /* --- 出題と 同時に 音を 鳴らす（ベストエフォート #85） --- */
  useEffect(() => {
    if (!word) return;
    let active = true;
    void playWordAudio(word).then((outcome) => {
      if (!active) return;
      setAudioHint(outcome === "muted" ? "muted" : outcome === "played" ? "none" : "blocked");
    });
    return () => {
      active = false;
    };
  }, [word, question.id]);

  /* --- 片づけ --- */
  useEffect(
    () => () => {
      if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
      if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
      stopWordAudio();
      void audioCtxRef.current?.close().catch(() => {});
    },
    [],
  );

  function replayWord() {
    if (!word) return;
    void playWordAudio(word).then((outcome) => {
      setAudioHint(outcome === "muted" ? "muted" : outcome === "played" ? "none" : "blocked");
    });
  }

  /* --- 押した 手応えの 小さな 音（ミスでも 同じくらい 軽い） --- */
  function blip(freq: number) {
    if (muted) return;
    const Ctor = window.AudioContext;
    if (!Ctor) return;
    if (!audioCtxRef.current) audioCtxRef.current = new Ctor();
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") void ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t0 = ctx.currentTime;
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.05, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.18);
  }

  /* --- 進捗 (#76 / #85)。8 問ずつ の まとまりで 送る（`QUIZ_LENGTH` が上限） --- */
  function recordFound(wordId: string) {
    const packet = packetRef.current;
    if (!packet) return;
    packet.results.push({ answerId: newClientId(), wordId, correct: true });

    void fetch("/api/progress/quiz", {
      method: "POST",
      headers: { "content-type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        roundId: packet.id,
        level: "floating",
        results: packet.results,
      }),
    }).catch(() => {
      /* 通信できなくても 遊びは 止めない */
    });

    if (packet.results.length >= QUIZ_LENGTH) {
      packetRef.current = { id: newClientId(), results: [] };
    }
  }

  function advance() {
    nextTimerRef.current = null;
    const nextTurn = turn + 1;
    setRound(makeRound(nextTurn, usedRef.current.slice(-7)));
    setPhase("playing");
    setPress(null);
  }

  /* --- タップの 判定。指が 触れた 位置で 取る（#172） --- */
  function tap(index: number) {
    if (phase !== "playing") return;
    const item = visible[index];
    if (!item) return;

    const correct = item.index === question.answer;
    pressSeqRef.current += 1;
    setPress({ index, kind: correct ? "hit" : "miss", seq: pressSeqRef.current });
    if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
    pressTimerRef.current = window.setTimeout(() => setPress(null), PRESS_MS);
    blip(correct ? 880 : 330);

    if (!correct) return;

    /* 当てた: ほめことば（#85 と 同じ）＋ 弾けて 消える ＋ 短い 間 */
    playPraise("correct");
    setPhase("correct");
    const nextFound = foundRef.current + 1;
    foundRef.current = nextFound;
    setFound(nextFound);
    if (question.wordId) recordFound(question.wordId);

    nextTimerRef.current = window.setTimeout(() => advance(), CORRECT_PAUSE_MS);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>, index: number) {
    if (phase !== "playing") return;
    event.preventDefault();
    const field = fieldRef.current;
    if (!field) {
      tap(index);
      return;
    }
    const rect = field.getBoundingClientRect();
    const hit = hitTest(bodiesRef.current, {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
    tap(hit ?? index);
  }

  const alert =
    audioHint === "muted"
      ? "おとが オフ だよ。みぎうえの ボタンで つけてね"
      : audioHint === "blocked" && !muted
        ? "おとが でない ときは、きく ボタンを おしてね"
        : null;

  return (
    <main className={styles.scene}>
      <span aria-hidden className={styles.cloud} style={{ top: "14%", left: "8%" }} />
      <span aria-hidden className={styles.cloud} style={{ top: "34%", right: "10%", scale: 0.8 }} />
      <span aria-hidden className={styles.cloud} style={{ top: "60%", left: "38%", scale: 0.6 }} />
      <span aria-hidden className={styles.hill} style={{ left: "-20%", width: "80%", background: "#7ed957" }} />
      <span aria-hidden className={styles.hill} style={{ right: "-25%", width: "90%", background: "#59c23f" }} />

      <header className={styles.top}>
        <button type="button" onClick={onExit} className={styles.pill}>
          ← レベル
        </button>
        <h1 className="sr-only">うごく ことばさがし</h1>
        {/* 点数ではなく「当てた数」だけ (#172)。増えるたびに 弾ませる */}
        <p key={found} className={`${styles.pill} ${styles.score} ${found > 0 ? "fw-tap" : ""}`}>
          <span aria-hidden>★</span>
          <span data-testid="floating-found">あてた {found}</span>
        </p>
        <MuteToggle className="!h-12 !w-12 border-[3px] border-[#3a2414]" />
      </header>

      <div ref={fieldRef} className={styles.field}>
        {visible.map((item, i) => {
          const isFound = phase === "correct" && item.index === question.answer;
          const isPressed = press?.index === i;
          const personality = personalities[i] ?? "floaty";
          const motionClass = isFound
            ? ""
            : isPressed
              ? press?.kind === "hit"
                ? "fw-tap"
                : "fw-wiggle"
              : PERSONALITY_CLASS[personality];
          const spanKey = `${turn}-${i}-${isPressed ? press?.seq : "idle"}-${isFound ? "found" : ""}`;

          return (
            <div
              key={`${turn}-${item.label}`}
              ref={(el) => {
                slotRefs.current[i] = el;
              }}
              className="absolute top-0 left-0"
              style={{ willChange: "transform", visibility: ready ? "visible" : "hidden" }}
            >
              <button
                ref={(el) => {
                  buttonRefs.current[i] = el;
                }}
                type="button"
                data-testid="floating-word"
                data-word={item.label}
                aria-label={item.label}
                disabled={phase !== "playing"}
                onPointerDown={(event) => onPointerDown(event, i)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    tap(i);
                  }
                }}
                className={`${styles.balloon} focus-visible:ring-4 focus-visible:ring-focus focus-visible:outline-none ${
                  isFound ? "fw-found fw-pop" : ""
                } ${isPressed && !isFound ? "fw-glow" : ""}`}
              >
                <span
                  key={spanKey}
                  className={`${styles.skin} font-display text-kid-title font-semibold ${motionClass}`}
                  style={{ "--balloon": BALLOON_COLORS[(i + turn) % BALLOON_COLORS.length] } as CSSProperties}
                >
                  {item.label}
                </span>
              </button>
              {isFound && (
                <span aria-hidden data-testid="floating-burst" className={styles.burst}>
                  {STAR_ANGLES.map((angle) => (
                    <span key={angle} className={styles.star} style={{ "--angle": `${angle}deg` } as CSSProperties} />
                  ))}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className={styles.bottom}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す */}
        <img
          src={`/missions/otukai/${phase === "correct" ? "bear-happy" : "bear"}.webp`}
          alt=""
          className={`${styles.bear} ${phase === "correct" ? "fw-tap" : ""}`}
        />
        <p className={styles.say} data-alert={alert !== null}>
          {alert ?? (phase === "correct" ? "やったね！" : "おとを きいて、ことばを さがそう")}
        </p>
        <button type="button" onClick={replayWord} disabled={muted} aria-label="もう いちど きく" className={styles.speaker}>
          <span aria-hidden className="text-2xl">
            {muted ? "🔇" : "🔊"}
          </span>
          {muted ? "おと オフ" : "もう いちど"}
        </button>
      </div>
    </main>
  );
}

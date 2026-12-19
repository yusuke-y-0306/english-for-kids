"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import AppLink from "@/components/AppLink";
import { MuteToggle } from "@/components/audio/MuteToggle";
import {
  pauseChantPlayback,
  playChantLine,
  resumeChantPlayback,
  stopChantPlayback,
} from "@/lib/audio/chant-playback";
import type { ChantSpeed } from "@/lib/audio/chant-assets";
import { isMuted, subscribeMuted } from "@/lib/audio/settings";
import { chants, findChant } from "@/lib/chants";
import { activeWordIndex, lineProgress } from "@/lib/chants/karaoke";
import type { ChantLine } from "@/lib/chants/load";
import { pickPracticeWord, type PracticeCandidate } from "@/lib/chants/practice";
import { categories } from "@/lib/words";

/**
 * チャンツ（音遊び）— issue #89
 *
 * 歌詞は `content/chants/*.json`、語ごとのタイミングと音声は
 * `npm run chants:generate` の生成物。タイミングは TTS の WordBoundary なので、
 * ハイライトは音声とそのまま一致する（推測で補間しない）。
 *
 * 再生は「1 行 = 1 mp3」を順に鳴らす方式。行をまたぐと音が切れるが、
 * チャンツは 1 行が短く、行ごとに日本語の意味を見せたいのでこの粒度が合う。
 * 音はアプリ共通のミュート設定 (#84) に従う。
 */

const TINTS = [
  "bg-[#fff3d6] border-[#f0d59a]",
  "bg-[#ffeaf1] border-[#ffc9d9]",
  "bg-[#e6f6ff] border-[#c3e9fb]",
  "bg-[#eef7e2] border-[#cfeab7]",
  "bg-[#f1ecff] border-[#d9cdfa]",
  "bg-[#fffbe0] border-[#f0e3a3]",
];

const SPEEDS: Array<{ id: ChantSpeed; label: string; emoji: string }> = [
  { id: "normal", label: "ふつう", emoji: "🎵" },
  { id: "slow", label: "ゆっくり", emoji: "🐢" },
];

/** 表示語とタイミングの対応が崩れないよう、行は必ず同じ数に分ける */
function displayParts(line: ChantLine): string[] {
  const spaced = line.en.split(/\s+/).filter(Boolean);
  return spaced.length === line.tokens.length ? spaced : line.tokens;
}

/** 発音練習へ送る語。行の語のうち、既存語彙にあるものを 1 つ選ぶ (内容語優先) */
const WORD_BY_LOWER = new Map<string, PracticeCandidate>();
for (const category of categories) {
  for (const word of category.words) {
    const key = word.en.toLowerCase();
    if (!WORD_BY_LOWER.has(key)) WORD_BY_LOWER.set(key, { en: word.en, pos: word.pos });
  }
}

function practiceWordFor(line: ChantLine): string | null {
  return pickPracticeWord(line.tokens, WORD_BY_LOWER);
}

export default function ChantsPanel() {
  const [chantId, setChantId] = useState<string | null>(null);
  const [speed, setSpeed] = useState<ChantSpeed>("normal");
  const [repeat, setRepeat] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [lineIndex, setLineIndex] = useState(0);
  const [wordIndex, setWordIndex] = useState(-1);
  const [progress, setProgress] = useState(0);

  const muted = useSyncExternalStore(subscribeMuted, isMuted, () => false);
  const chant = chantId ? findChant(chantId) : null;

  /** 行を最初から鳴らす。`single` はその行だけで止める (行タップ) */
  function playLine(index: number, single: boolean, atSpeed: ChantSpeed = speed) {
    const line = chant?.lines[index];
    if (!line) return;
    setLineIndex(index);
    setWordIndex(-1);
    setProgress(0);
    setPlaying(true);

    playChantLine(line.audio[atSpeed].src, {
      onTime(ms) {
        const words = line.audio[atSpeed].words;
        setWordIndex(activeWordIndex(words, ms));
        setProgress(lineProgress(words, ms));
      },
      onEnd() {
        if (single) {
          setPlaying(false);
          setWordIndex(-1);
          setProgress(0);
          return;
        }
        const next = index + 1;
        if (next < (chant?.lines.length ?? 0)) {
          playLine(next, false, atSpeed);
          return;
        }
        /* 最後の行: リピートなら頭へ、そうでなければ止める */
        if (repeat) {
          playLine(0, false, atSpeed);
          return;
        }
        setPlaying(false);
        setWordIndex(-1);
        setProgress(0);
      },
      onBlocked() {
        setPlaying(false);
      },
    });
  }

  function stop() {
    stopChantPlayback();
    setPlaying(false);
    setWordIndex(-1);
    setProgress(0);
  }

  function startOrResume() {
    if (muted) return;
    if (playing) {
      pauseChantPlayback();
      setPlaying(false);
      return;
    }
    const resumed = resumeChantPlayback();
    if (resumed) {
      setPlaying(true);
      return;
    }
    playLine(lineIndex, false);
  }

  /* 画面を離れるときに鳴らしっぱなしにしない (外部システムの後始末だけ) */
  useEffect(() => stopChantPlayback, []);

  /* ミュートされた瞬間に止める (無音のまま光るだけにしない) */
  useEffect(
    () =>
      subscribeMuted(() => {
        if (!isMuted()) return;
        stopChantPlayback();
        setPlaying(false);
        setWordIndex(-1);
        setProgress(0);
      }),
    [],
  );

  function openChant(id: string) {
    stop();
    setChantId(id);
    setLineIndex(0);
  }

  function backToList() {
    stop();
    setChantId(null);
  }

  function changeSpeed(next: ChantSpeed) {
    if (next === speed) return;
    setSpeed(next);
    /* 仕様変更ではなく「今の行を新しい速さで鳴らし直す」 */
    if (playing) playLine(lineIndex, false, next);
  }

  /* ------------------------------------------------------------------ */
  /* 一覧                                                                */
  /* ------------------------------------------------------------------ */
  if (!chant) {
    return (
      <main className="app-shell app-main flex flex-col gap-4">
        <header className="flex items-center justify-between gap-2 rounded-full border-2 border-white bg-white/85 px-3 py-2 shadow-[0_5px_16px_rgba(122,104,87,0.12)] sm:px-4">
          <Link
            href="/"
            className="rounded-full px-2 py-1.5 text-sm font-extrabold whitespace-nowrap text-ink-muted transition hover:bg-[#fff6e3] hover:text-ink"
          >
            ←<span className="max-ipad:hidden"> ホーム</span>
          </Link>
          <h1 className="text-lg font-extrabold text-ink">チャンツ</h1>
          <MuteToggle />
        </header>

        <section className="rounded-card border-4 border-white bg-white/85 px-6 py-4 shadow-card max-ipad:px-4">
          <p className="text-kid-body font-bold text-ink">
            リズムで おぼえる うた。おとの きもちよさを たのしもう。
          </p>
          <p className="mt-1 text-kid-label font-bold text-ink-muted">
            1 本 8 行。ぜんぶ 8 本あるよ。
          </p>
        </section>

        <ul className="grid grid-cols-3 gap-3 max-ipad-l:grid-cols-2 max-ipad:grid-cols-1">
          {chants.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => openChant(item.id)}
                className={`flex h-full w-full items-center gap-3 rounded-card border-2 px-4 py-4 text-left shadow-button transition hover:-translate-y-0.5 ${TINTS[index % TINTS.length]}`}
              >
                <span aria-hidden className="text-4xl">
                  {item.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-kid-body font-extrabold text-ink">
                    {item.title}
                  </span>
                  <span className="block truncate text-kid-label font-bold text-ink-muted">
                    {item.en}
                  </span>
                  <span className="mt-1 block truncate text-kid-caption font-bold text-ink-muted">
                    {item.lines.length} 行 ・ {item.tags.join(" / ")}
                  </span>
                </span>
                <span aria-hidden className="text-2xl text-ink-muted">
                  ▶
                </span>
              </button>
            </li>
          ))}
        </ul>
      </main>
    );
  }

  /* ------------------------------------------------------------------ */
  /* 再生画面                                                            */
  /* ------------------------------------------------------------------ */
  return (
    <main className="app-shell app-main flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2 rounded-full border-2 border-white bg-white/85 px-3 py-2 shadow-[0_5px_16px_rgba(122,104,87,0.12)] sm:px-4">
        <button
          type="button"
          onClick={backToList}
          className="rounded-full px-2 py-1.5 text-sm font-extrabold whitespace-nowrap text-ink-muted transition hover:bg-[#fff6e3] hover:text-ink"
        >
          ← いちらん
        </button>
        <h1 className="truncate text-base font-extrabold text-ink sm:text-lg">
          {chant.emoji} {chant.title}
        </h1>
        <MuteToggle />
      </header>

      <section className="rounded-card border-4 border-white bg-white/85 px-5 py-4 shadow-card max-ipad:px-4">
        <p className="text-kid-label font-bold text-ink-muted">{chant.ja}</p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {SPEEDS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={speed === item.id}
              onClick={() => changeSpeed(item.id)}
              className={`min-h-11 rounded-chip border-2 px-4 py-2 text-kid-label font-extrabold transition ${
                speed === item.id
                  ? "border-transparent bg-secondary text-white shadow-[0_3px_0_var(--color-secondary-shadow)]"
                  : "border-white bg-surface-raised text-ink shadow-button hover:-translate-y-0.5"
              }`}
            >
              <span aria-hidden className="mr-1">
                {item.emoji}
              </span>
              {item.label}
            </button>
          ))}

          <button
            type="button"
            aria-pressed={repeat}
            onClick={() => setRepeat((value) => !value)}
            className={`min-h-11 rounded-chip border-2 px-4 py-2 text-kid-label font-extrabold transition ${
              repeat
                ? "border-transparent bg-secondary text-white shadow-[0_3px_0_var(--color-secondary-shadow)]"
                : "border-white bg-surface-raised text-ink shadow-button hover:-translate-y-0.5"
            }`}
          >
            <span aria-hidden className="mr-1">
              🔁
            </span>
            リピート
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={startOrResume}
            disabled={muted}
            aria-disabled={muted}
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary text-3xl text-primary-ink shadow-primary transition active:translate-y-0.5 active:shadow-none disabled:opacity-50"
            aria-label={playing ? "いちじ ていし" : "さいせい"}
          >
            {playing ? "⏸" : "▶"}
          </button>

          <div className="min-w-0 flex-1">
            <p className="text-kid-caption font-extrabold text-ink-muted">
              {muted
                ? "おとが OFF だよ（🔊 で つけてね）"
                : playing
                  ? `${lineIndex + 1} / ${chant.lines.length} ぎょうめ`
                  : "▶ で ぜんぶ きけるよ"}
            </p>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#f1e6d2]">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-150"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      <ol className="flex flex-col gap-2">
        {chant.lines.map((line, index) => {
          const isActive = index === lineIndex;
          const parts = displayParts(line);
          const practice = practiceWordFor(line);
          return (
            <li
              key={`${chant.id}-${index}`}
              className={`rounded-2xl border-2 px-3 py-3 transition sm:px-4 ${
                isActive ? "border-[#e0b21c] bg-[#fff8e1] shadow-button" : "border-white bg-white/70"
              }`}
            >
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (muted) return;
                    playLine(index, true);
                  }}
                  disabled={muted}
                  aria-disabled={muted}
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ffe9b8] text-sm font-extrabold text-[#8a5a00] transition hover:bg-[#ffd98a] disabled:opacity-50"
                  aria-label={`${index + 1} ぎょうめを きく`}
                >
                  {isActive && playing ? "♪" : index + 1}
                </button>

                <p className="min-w-0 flex-1 text-2xl leading-relaxed font-extrabold text-ink">
                  {parts.map((part, wordIdx) => {
                    const highlighted = isActive && wordIdx === wordIndex;
                    return (
                      <span
                        key={wordIdx}
                        data-testid="chant-word"
                        aria-current={highlighted ? "true" : undefined}
                        className={`mr-1 inline-block rounded-md px-1 transition ${
                          highlighted ? "scale-105 bg-[#ffd166] text-ink" : ""
                        }`}
                      >
                        {part}
                      </span>
                    );
                  })}
                </p>

                {practice ? (
                  <AppLink
                    href={`/pronunciation?word=${encodeURIComponent(practice)}`}
                    className="mt-0.5 shrink-0 rounded-full border-2 border-[#ffc9d9] bg-[#ffeaf1] px-2.5 py-1.5 text-kid-caption font-extrabold whitespace-nowrap text-[#b03a63] transition hover:-translate-y-0.5"
                  >
                    🎤 いう
                  </AppLink>
                ) : null}
              </div>
              <p className="mt-1 pl-11 text-kid-label font-bold text-ink-muted">{line.ja}</p>
            </li>
          );
        })}
      </ol>
    </main>
  );
}

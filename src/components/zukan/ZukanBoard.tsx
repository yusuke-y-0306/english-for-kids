"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import { artPathForId } from "@/lib/art/paths";
import { playWordAudio } from "@/lib/audio/play";
import { useAudioMuted } from "@/lib/audio/use-audio-muted";
import { MASTERY_THRESHOLDS, type MasteryLevel } from "@/lib/progress/summary";

/**
 * ずかんの見開き — issue #92
 *
 * 文字が読めない子が主役なので、状態は **絵と色** で示す。
 *  - おぼえた  … 色つきの絵＋⭐
 *  - れんしゅうちゅう … 色つきの絵＋正解数の 3 つの点
 *  - まだ      … 黒シルエット＋「？」（ポケモン図鑑風。中身は秘密）
 *
 * タップで下からシートが開き、**その場で音が鳴る**（こどもずかんと同じ）。
 * まだ の語は答えを出さず、クイズへの導線にする。
 */

export type BoardWord = {
  id: string;
  en: string;
  ja: string;
  audio: string | null;
  level: MasteryLevel;
  correct: number;
  remainingCorrect: number;
};

const DOTS = MASTERY_THRESHOLDS.correctForMastered;

export function ZukanBoard({ words }: { words: BoardWord[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const muted = useAudioMuted();
  const closeRef = useRef<HTMLButtonElement>(null);

  const open = words.find((word) => word.id === openId) ?? null;

  useEffect(() => {
    if (!openId) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openId]);

  function tap(word: BoardWord) {
    setOpenId(word.id);
    /* まだ の語は鳴らさない（音で答えを明かさない） */
    if (word.level !== "unseen") void playWordAudio(word);
  }

  return (
    <>
      <ul className="mt-5 grid grid-cols-4 gap-3 max-ipad:grid-cols-3 max-ipad:gap-2.5">
        {words.map((word) => (
          <li key={word.id}>
            <button
              type="button"
              onClick={() => tap(word)}
              aria-label={`${word.en}${
                word.level === "mastered" ? " おぼえた" : word.level === "learning" ? " れんしゅうちゅう" : " まだ ひみつ"
              }`}
              className={`relative flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-[22px] border-4 border-white shadow-[0_4px_0_rgba(122,104,87,0.12)] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none ${
                word.level === "unseen" ? "bg-[#f4efe6]" : "bg-white"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={artPathForId(word.id)}
                alt=""
                width={72}
                height={72}
                className={`h-20 w-20 max-ipad:h-16 max-ipad:w-16 ${
                  word.level === "unseen" ? "opacity-25" : ""
                }`}
                style={word.level === "unseen" ? { filter: "brightness(0)" } : undefined}
              />
              {word.level === "mastered" && (
                <span className="absolute top-1.5 right-1.5">
                  <StarIcon className="h-5 w-5" />
                </span>
              )}
              {word.level === "learning" && (
                <span className="absolute top-2 right-2 flex gap-0.5" aria-hidden>
                  {Array.from({ length: DOTS }, (_, index) => (
                    <span
                      key={index}
                      className={`h-1.5 w-1.5 rounded-full ${
                        index < word.correct ? "bg-[#ff9f43]" : "bg-[#e2d3bd]"
                      }`}
                    />
                  ))}
                </span>
              )}
              {word.level === "unseen" ? (
                <span aria-hidden className="absolute bottom-1.5 text-sm font-extrabold text-[#a89a86]">
                  ?
                </span>
              ) : (
                <span className="font-display text-[0.66rem] font-semibold tracking-[0.04em] text-ink">
                  {word.en}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      {open && (
        <WordSheet
          word={open}
          muted={muted}
          closeRef={closeRef}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* シート                                                              */
/* ------------------------------------------------------------------ */

function WordSheet({
  word,
  muted,
  closeRef,
  onClose,
}: {
  word: BoardWord;
  muted: boolean;
  closeRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const hidden = word.level === "unseen";

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      {/* 背景（タップで閉じる） */}
      <button
        type="button"
        aria-label="とじる"
        onClick={onClose}
        className="absolute inset-0 bg-[#3d3229]/35"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={hidden ? "まだ ひみつ" : word.en}
        className="anim-pop relative w-full max-w-md rounded-t-[28px] border-4 border-white bg-surface px-6 pt-5 pb-6 shadow-[0_-8px_30px_rgba(61,50,41,0.22)]"
      >
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={artPathForId(word.id)}
            alt=""
            width={96}
            height={96}
            className={`h-24 w-24 ${hidden ? "opacity-25" : ""}`}
            style={hidden ? { filter: "brightness(0)" } : undefined}
          />

          {hidden ? (
            <>
              <p className="mt-1 text-lg font-extrabold text-ink">まだ ひみつ</p>
              <p className="mt-2 text-[0.86rem] leading-relaxed font-bold text-ink-muted">
                クイズで {MASTERY_THRESHOLDS.correctForMastered} かい せいかい すると、
                <br />
                ここに でてくるよ。
              </p>
              <div className="mt-5 flex w-full flex-col gap-2.5">
                <Link
                  href="/quiz"
                  className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#f4801f] px-6 py-3 text-base font-extrabold text-white shadow-[0_5px_0_#c25f0d] transition hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_#c25f0d]"
                >
                  クイズへ
                </Link>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-12 items-center justify-center rounded-full border-2 border-[#e0cdb0] bg-white px-6 py-3 text-sm font-extrabold text-[#5b4a3c] transition hover:bg-[#fff6e3]"
                >
                  とじる
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 font-display text-2xl font-semibold tracking-wide text-ink">
                {word.en}
              </p>
              <p className="text-[0.95rem] font-bold text-ink-muted">{word.ja}</p>

              <button
                type="button"
                onClick={() => void playWordAudio(word)}
                disabled={muted}
                aria-label={`「${word.en}」の はつおんを きく`}
                className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-[#c98b5e] bg-white px-5 py-2 text-sm font-extrabold text-[#5b4a3c] shadow-[0_3px_0_rgba(122,104,87,0.16)] transition hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50"
              >
                <SpeakerIcon className="h-4 w-4" muted={muted} />
                {muted ? "おと オフ" : "きく"}
              </button>

              {word.level === "mastered" ? (
                <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#eef7e2] px-3 py-1.5 text-xs font-extrabold text-[#3f6b1f]">
                  <StarIcon className="h-4 w-4" /> おぼえた
                </p>
              ) : (
                <>
                  <div className="mt-4 flex items-center gap-1.5" aria-hidden>
                    {Array.from({ length: DOTS }, (_, index) => (
                      <span
                        key={index}
                        className={`h-2.5 w-2.5 rounded-full ${
                          index < word.correct ? "bg-[#ff9f43]" : "bg-[#e2d3bd]"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs font-extrabold text-ink-muted">
                    あと {word.remainingCorrect} かい せいかいで ⭐
                  </p>
                  {word.correct > 0 && (
                    <p className="mt-1 text-[0.7rem] font-bold text-[#8f7a5e]">
                      はつおんで ok でも いいよ
                    </p>
                  )}
                </>
              )}

              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full border-2 border-[#e0cdb0] bg-white px-6 py-3 text-sm font-extrabold text-[#5b4a3c] transition hover:bg-[#fff6e3]"
              >
                とじる
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 小さな絵（絵文字を使わない）                                          */
/* ------------------------------------------------------------------ */

function StarIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M12 3.6l2.6 5.4 5.9.8-4.3 4.2 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9L3.5 9.8l5.9-.8Z"
        fill="#ffd93d"
        stroke="#e0b21c"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SpeakerIcon({ className = "h-4 w-4", muted }: { className?: string; muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      <path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4Z" fill="#c98b5e" stroke="#8a5a3b" strokeWidth="1.6" strokeLinejoin="round" />
      {muted ? (
        <path d="M16 9.5l4 5M20 9.5l-4 5" stroke="#b03a63" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M15.5 8.8a4.4 4.4 0 010 6.4M18 6.6a7.6 7.6 0 010 10.8" stroke="#8a5a3b" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

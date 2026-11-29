/**
 * チャンツ行の再生 — issue #89
 *
 * 1 行 = 1 mp3 を、**モジュールで 1 個の `Audio` を使い回して**鳴らす
 * (`play.ts` と同じ方針)。単語の読み上げとは別の要素を持つが、
 * 画面側が同時に使わないので取り合いにはならない。
 *
 * ハイライト用に `ontimeupdate` で現在位置 (ms) を渡す。語の境目は
 * 生成時に取った WordBoundary なので、補間はしない。
 */

let player: HTMLAudioElement | null = null;

export type ChantLineCallbacks = {
  /** 再生位置 (行の先頭からの ms) */
  onTime?: (ms: number) => void;
  /** 最後まで鳴った */
  onEnd?: () => void;
  /** ブラウザに再生を止められた (自動再生ブロック等) */
  onBlocked?: () => void;
};

/** いま鳴っているものを止める (画面移動・ミュート時に使う) */
export function stopChantPlayback(): void {
  if (typeof window === "undefined" || !player) return;
  try {
    player.pause();
    player.currentTime = 0;
  } catch {
    /* 止められなくても致命的ではない */
  }
  player.onended = null;
  player.ontimeupdate = null;
  player.onerror = null;
}

/** 行を最初から鳴らす。新しい要求が来たら前の行は止まる */
export function playChantLine(src: string, callbacks: ChantLineCallbacks = {}): void {
  if (typeof window === "undefined") return;
  stopChantPlayback();
  if (!player) {
    player = new Audio();
    player.preload = "auto";
  }
  player.ontimeupdate = () => {
    callbacks.onTime?.(player ? player.currentTime * 1000 : 0);
  };
  player.onended = () => callbacks.onEnd?.();
  player.onerror = () => callbacks.onBlocked?.();
  player.src = src;
  player.currentTime = 0;
  void player.play().catch(() => callbacks.onBlocked?.());
}

/** 一時停止 (位置は保つ) */
export function pauseChantPlayback(): void {
  player?.pause();
}

/** 一時停止から再開。まだ何も鳴らしていなければ false */
export function resumeChantPlayback(): boolean {
  if (!player || !player.src) return false;
  void player.play().catch(() => {
    /* 押し直せば鳴る */
  });
  return true;
}

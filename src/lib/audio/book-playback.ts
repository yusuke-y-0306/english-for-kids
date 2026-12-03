/**
 * 絵本のページ音声の再生 — issue #91
 *
 * 1 ページ = 1 mp3 を、モジュールで 1 個の `Audio` を使い回して鳴らす
 * (`chant-playback.ts` と同じ方針)。通し読みは「ページの終わりで次を鳴らす」
 * だけなので、別の音声ファイルもタイミング補間も要らない。
 */

let player: HTMLAudioElement | null = null;

export type BookPageCallbacks = {
  /** 鳴り始めた（自動再生がブロックされた場合は呼ばれない） */
  onStart?: () => void;
  /** 最後まで鳴った */
  onEnd?: () => void;
  /** ブラウザに再生を止められた (自動再生ブロック等) */
  onBlocked?: () => void;
};

/** いま鳴っているものを止める (画面移動・ミュート時に使う) */
export function stopBookPlayback(): void {
  if (typeof window === "undefined" || !player) return;
  try {
    player.pause();
    player.currentTime = 0;
  } catch {
    /* 止められなくても致命的ではない */
  }
  player.onended = null;
  player.onerror = null;
}

/** ページを最初から鳴らす。新しい要求が来たら前のページは止まる */
export function playBookPage(src: string, callbacks: BookPageCallbacks = {}): void {
  if (typeof window === "undefined") return;
  stopBookPlayback();
  if (!player) {
    player = new Audio();
    player.preload = "auto";
  }
  player.onended = () => callbacks.onEnd?.();
  player.onerror = () => callbacks.onBlocked?.();
  player.src = src;
  player.currentTime = 0;
  void player
    .play()
    .then(() => callbacks.onStart?.())
    .catch(() => callbacks.onBlocked?.());
}

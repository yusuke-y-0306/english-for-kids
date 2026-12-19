"use client";

import { useEffect, type ReactNode } from "react";

/**
 * eval が許可されていない文書は、読み込み直す — issue #2
 *
 * CSP は文書ごとに固定なので、クライアント遷移で `/pronunciation` に来たときは
 * `'unsafe-eval'` が無いままになる (通常の導線は `AppLink` が full reload する)。
 * それでも (戻る/進む・bfcache・別の導線から) eval 不可の文書に当たった場合は、
 * **同じ URL を 1 回だけ読み込み直して** 正しい CSP の文書に作り直す。
 *
 * 読み込み直しても許可されない端末では、そのまま中身を出してエラーを表示する
 * (ループさせない)。中身は常に描画するので、ハイドレーションの食い違いも起きない。
 */

const RELOAD_KEY = "efk:eval-reload-at";
/** 連続 reload を防ぐ待ち時間。これを過ぎたらもう一度だけ試す */
const RELOAD_COOLDOWN_MS = 10_000;

function evalAllowed(): boolean {
  try {
    // CSP の script-src に 'unsafe-eval' が無ければ EvalError になる
    new Function("return 1");
    return true;
  } catch {
    return false;
  }
}

export default function EvalGuard({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (evalAllowed()) {
      try {
        sessionStorage.removeItem(RELOAD_KEY);
      } catch {
        // ストレージが使えなくても動作に影響しない
      }
      return;
    }

    let last = 0;
    try {
      last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    } catch {
      // 読めなければ 0 = まだ試していない
    }
    if (Date.now() - last <= RELOAD_COOLDOWN_MS) return;

    try {
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
      // 書けなくても reload はする
    }
    window.location.reload();
  }, []);

  return <>{children}</>;
}

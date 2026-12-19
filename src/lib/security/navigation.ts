/**
 * ページ遷移の判定 — issue #2
 *
 * CSP は **文書 (document) ごとに固定** される。`next/link` のクライアント遷移では
 * 新しい文書にならないため、遷移先のページ用に許可した `'unsafe-eval'` は反映されない
 * (`proxy.ts` の `allowEvalPath()` はレスポンスヘッダにしか効かない)。
 *
 * 文書コンテキストで eval を使うページ (端末内推論エンジンの embind 糊が
 * `new Function` を組み立てる `/pronunciation`) へは、**full reload (`<a>`) で入る**。
 * そうしないと「エンジンを かくにん中…」の段階で EvalError になる。
 */

const FULL_NAVIGATION_PATHS: readonly string[] = ["/pronunciation"];

/** href が「文書ごと読み込み直す」べきページか (クエリ・ハッシュは無視する) */
export function needsFullNavigation(href: string): boolean {
  const [path] = href.split(/[?#]/, 1);
  return FULL_NAVIGATION_PATHS.includes(path);
}

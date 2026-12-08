/**
 * 単語イラストの置き場所 — issue #92
 *
 * ずかんのタイルに出す絵は **自作 SVG** を `public/art/words/` に置き、`<img src>` で読む。
 * バンドルに入れないので、語数が増えても初期 JS は太らないし、ブラウザ / Service Worker の
 * キャッシュにも乗る。
 *
 * 依存を持たない (この module は純粋な関数と定数だけ) ので、`node --test` の型ストリッピングで
 * 直接 import できる。欠落の検査は `scripts/art-check.mjs` が CI で行う。
 */

/** 絵の置き場所 (public からのパス) */
export const ART_DIRECTORY = "/art/words";

/**
 * 絵のキャンバス。**全部同じ viewBox** にする。
 * タイルの大きさが変わっても絵の余白が揃い、96px でも形が同じ位置に出る。
 */
export const ART_VIEWBOX = "0 0 240 240";

/** 1 枚あたりの上限。手描きの SVG は 1〜2KB なので、20KB を超えるのは事故 */
export const ART_MAX_BYTES = 20 * 1024;

/**
 * 単語 ID (`<category>/<slug>`) から絵のパスを返す。
 * 例: `animals/dog` → `/art/words/animals/dog.svg`
 *
 * ID は不変 (語の綴りを直しても変わらない) なので、絵のファイル名も ID に合わせる。
 * `en` から組み立てると "I" のような大文字でパスが壊れる (#87 と同じ理由)。
 */
export function artPathForId(wordId: string): string {
  return `${ART_DIRECTORY}/${wordId}.svg`;
}

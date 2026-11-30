# 絵本リーダー — issue #91

単語と文法の練習だけでは「読めた」という体験にならない。8〜12 ページ・1 ページ 1 文の
繰り返し絵本で、**既知語彙の定着**と**読了感**を両方与える。

## 置き場所

```
content/books/<id>.json          # 本文（人が書く）
content/books/_audio.json        # ページ音声（npm run books:generate が書く）
public/audio/books/<id>/<n>.mp3  # 1 ページ = 1 mp3
src/lib/books/load.ts            # スキーマと検証（唯一の正）
src/lib/books/words.ts           # 未知語率の数え方（純粋関数）
src/lib/books/index.ts           # ファイル一覧（静的 import）
src/lib/audio/book-assets.ts     # 音声パスと予算
```

`data/` は学習履歴なので、**コンテンツを `data/` に置かない**（語彙・チャンツと同じ）。

## 本文

```json
{
  "id": "where-is-my-cat",
  "en": "Where Is My Cat?",
  "title": "ねこは どこ？",
  "emoji": "🐱",
  "ja": "ねこを さがしながら、in / on / under / behind を くりかえす おはなし。",
  "tags": ["prepositions", "animals"],
  "level": "pre-a1",
  "pages": [{ "emoji": "📦", "en": "Is it in the box?", "ja": "はこの なか？" }]
}
```

| フィールド | 必須 | 内容 |
| --- | --- | --- |
| `id` | ✅ | 不変のキー。lower-kebab-case。**ファイル名と一致** |
| `en` / `title` | ✅ | 英語タイトル / 日本語タイトル |
| `emoji` | ✅ | 表紙の絵 |
| `ja` | ✅ | 一覧に出す一言紹介 |
| `tags` | ✅ | 1〜4 個。**既存の語彙カテゴリ ID** だけ（`books:check` が検証） |
| `level` | ✅ | `pre-a1` / `a1` / `a2` |
| `pages` | ✅ | 8〜12 ページ。各 `{ emoji, en, ja }` |

- `en` は **1 ページ 1 文**（`. ! ?` で終わる）。1 ページ 10 語まで。
- 未知のフィールドは**エラー**（typo をビルドで止める）。

## 未知語率 5% 以下

`npm run books:check` が、各冊の英文を語に分けて **既存語彙 + サイトワード**と突き合わせる。

- 数え方は `src/lib/books/words.ts` の `unknownRateOf()`（**延べ語数**。同じ未知語を
  2 回使えば 2 語ぶん）。句読点は落とし、大文字小文字は無視する。
- 率が 5% を超えたら CI が落ちる。未知語があれば語も表示する。
- 現在の 3 冊は **0.0%**（`books:check` の出力で確認できる）。

語を足したいときは、先に語彙（`content/vocabulary/`）へ足す。本文だけ先に書くと
`books:check` が「未知語」として落とす。

## 音声

- 1 ページ 1 mp3。**通し読み用の別ファイルは作らない**（ページの mp3 を順に鳴らすので、
  ページ表示と音がずれない）。
- 生成: `npm run books:generate`（足りないページだけ）/ `-- --force` / `-- --dry-run`
- 実装はチャンツと同じ `scripts/chant-tts.py`（edge-tts + WordBoundary）。
  声は `en-US-JennyNeural`、速さは単語音声と同じ `-10%`。
- manifest には **読み上げた文 (`text`)** も残す。本文を直して音声を作り直し忘れると
  `buildBooks()` が落ちる（古い音声で新しい文を読ませない）。
- 予算: 1 ページ 60KB / 全冊 2MB（`book-assets.ts`）。

## 画面

- `/books` … 一覧。読了は ✅ で表示。上に「n / 3 さつ よんだ」。
- `/books/[id]` … リーダー。ページ送り・ドット・「この ページを きく」・
  「ぜんぶ きく」（今のページから最後まで順に鳴らす）・「もういちど よむ」。
- 最後のページで **🎉 よみおわり！** を出し、読了を記録する。
- 音はアプリ共通のミュート設定 (#84) に従う。

## 進捗

`data.content.<uid>.json` の `data.progress` に 2 つ持つ:

| キー | 内容 |
| --- | --- |
| `books[bookId].readAt` | 最初に読み終えた日時。**絵本 ID が冪等キー**（再読・再送で増えない） |
| `days[YYYY-MM-DD].books.read` | その日に読み終えた冊数 |

- 送信は `POST /api/progress/books` `{ bookId }`。`userId` はセッションからのみ。
- 読書も学習なので、**その日が学習日になり、ストリークに効く**（`streak.ts` /
  `longestStreakOf()` の判定に `books.read` を足してある）。
- ホームのバッジ（「n さつ よんだ」）と進捗ページの「えほん」カードに出る。
- 冊数は **用意されている絵本の ID** で数える（コンテンツから消えた本の記録が残っていても
  「4/3 冊」にならない）。

## 追加するとき

1. `content/books/<id>.json` を書く（8〜12 ページ、1 ページ 1 文、既知語彙だけで）
2. `src/lib/books/index.ts` に import と `bookSources` を足す
3. `npm run books:generate`
4. `npm run books:check`
5. 生成された mp3 と `_audio.json` を **コミットする**（CI はネットワークに出ない）

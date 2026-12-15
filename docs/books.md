# 絵本リーダー — issue #91

単語と文法の練習だけでは「読めた」という体験にならない。8〜12 ページ・1 ページ 1 文の
繰り返し絵本で、**既知語彙の定着**と**読了感**を両方与える。

## 置き場所

```
content/books/<id>.json          # 本文（人が書く）
content/books/<id>.ts            # 分岐絵本の本文（人が書く）
content/books/_audio.json        # ページ音声（npm run books:generate が書く）
public/audio/books/<id>/<n>.mp3  # 1 ページ = 1 mp3
public/books/<id>/<page>.webp    # 分岐絵本の挿絵（画像 AI で生成）
src/lib/books/load.ts            # スキーマと検証（唯一の正）
src/lib/books/interactive.ts     # 分岐絵本のスキーマと検証
src/lib/books/words.ts           # 未知語率の数え方（純粋関数）
src/lib/books/index.ts           # ファイル一覧（静的 import）
src/lib/books/interactive-books.ts # 分岐絵本のファイル一覧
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
  声は `en-US-JennyNeural`、速さは読み聞かせ用に `-25%`、声の高さを `+15Hz` に上げて抑揚をつける。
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

## 分岐する絵本（インタラクティブ絵本）

読み手が選んだ選択肢で話が変わる形式。既存の直線絵本とは別スキーマだが、
置き場所と検査の入口は同じにしてある。

```
content/books/<id>.ts                 # 本文（分岐・語彙・画像プロンプト）
public/books/<id>/<page>.webp         # 挿絵（ImageFX / Midjourney で生成）
public/audio/books/<id>/<page>.mp3    # ページ音声（TTS）
src/lib/books/interactive.ts          # スキーマと検証（唯一の正）
src/lib/books/interactive-books.ts    # ファイル一覧（静的 import）
```

**JSON ではなく TS** なのは、選択肢で分岐するぶん構造が深く、型と検証で守りたいため。
Node 24 の type stripping でそのまま import できるので、`books:check` も同じデータを読む。

### 制約

| 項目 | 規則 |
| --- | --- |
| `id` | lower-kebab-case。**ファイル名と一致** |
| `level` | `CEFR A1` / `CEFR A2` / `CEFR B1` |
| `startPageId` | 存在するページを指す |
| 深さ | 1 プレイ **5 ページまで**（分岐は合流してよい） |
| `choices` | 各ページ **ちょうど 2 つ**。最終ページだけ省略 |
| `vocabulary` | 1 ページ **2〜3 語**（`word` / `meaning` の組） |
| `imagePrompt` | 40 文字以上。**キャラクターの見た目を全ページで同一文にする** |
| `imageUrl` | `/books/<id>/<pageId>.webp` 固定 |
| `audioUrl` | `/audio/books/<id>/<pageId>.mp3` 固定 |

次の 4 つはエラーにする（読者が詰まるため）。

- **行き止まり** — 最終ページ以外で `choices` が無い
- **一周** — 同じページに戻る選択肢
- **到達不能** — `startPageId` から辿れないページ
- **5 ページ目に選択肢** — 深さが 6 ページになってしまう

### 挿絵と音声は後から

制作フローは「台本 → 挿絵 → 音声」の順なので、**データだけ先にコミットできる**。
`books:check` は未生成の枚数を警告として出すだけで通る。
音声が揃うまでは、リーダー側で `speechSynthesis` をフォールバックにする（未実装）。
リリース前は `npm run books:check -- --strict-assets` で欠けを落とす。

### 追加するとき

1. `content/books/<id>.ts` を書く（5 ページ以内・2 択・語彙 2〜3 語）
2. `src/lib/books/interactive-books.ts` に import と 1 行を足す
3. `imagePrompt` を画像 AI に渡し、`public/books/<id>/<pageId>.webp` に保存
4. `englishText` を TTS に渡し、`public/audio/books/<id>/<pageId>.mp3` に保存
5. `npm run books:check`（`--strict-assets` で欠けを検査）

## タッチ＆トーク絵本（さわって あそぶ えほん）— issue #155 / #158

背景の挿絵の上に、モノの画像（白い背景を透明にした PNG）を重ねる形式。
**どのモノもタッチできて**、タッチすると **その画像だけ** が少し大きくなり
（背景は動かさない）、英単語を表示・読み上げる。ページの **正解（`targetId`）** を
タッチすると物語が進む（分岐は無い 1 本道）。最後のページの正解で読了になる。

```
content/touch-talk/<id>.ts             # 本文（人が書く）
content/touch-talk/_audio.json         # ページ音声・単語音声（books:generate:touch-talk が書く）
public/books/<id>/*.jpg|png            # 背景の挿絵
public/books/<id>/items/<objectId>.png # 重ねる画像（背景は透明）
public/audio/books/<id>/<pageId>.mp3   # ページのナレーション
public/audio/books/<id>/words/<objectId>.mp3  # モノ 1 つずつの英単語
src/lib/books/touch-talk.ts            # スキーマと検証（唯一の正）
src/lib/books/touch-talk-books.ts      # ファイル一覧（静的 import）
src/app/(protected)/books/[id]/TouchTalkReader.tsx  # リーダー
```

### 制約

| 項目 | 規則 |
| --- | --- |
| `id` | lower-kebab-case。**ファイル名と一致** |
| `level` | `pre-a1` / `a1` |
| `pages` | **1〜10 ページ**。配列の順番がそのまま物語 |
| ページ `id` | `page-1`〜`page-N` の**連番** |
| `backgroundUrl` | `/books/...` の public パス |
| `objects` | 1 ページ **2〜8 個**。`word`・`imageUrl`・`left`/`top`/`width`/`height`（背景に対する %） |
| `targetId` | `objects` の中の 1 つ。タッチすると次のページへ（最後のページなら読了） |
| タップ領域 | 背景の外にはみ出さない・**重ならない**こと |
| `prompt` / `japaneseText` | **ひらがな・カタカナだけ**（漢字・英字は弾く） |
| `audioUrl` | `/audio/books/<id>/<pageId>.mp3` 固定 |
| 単語の音声 | `/audio/books/<id>/words/<objectId>.mp3` 固定。`word` をそのまま読み上げる |

### 挿絵（重ねる画像の作り方）

- 背景は普通の画像（jpg / png。例: 1280 x 800）。
- モノの画像は **背景を透明にした PNG**。白い背景は外周から塗りつぶして透明にする
  （モノの中の白いハイライトは残す）。
- `left` / `top` / `width` / `height` は背景の幅・高さに対するパーセント。
  `width` / `height` の比は PNG の縦横比と合わせる（引き伸ばさない）。
- リーダーは背景を通常の `<img>`、重ねる画像を 1 つずつ別のボタンとして描く。
  そのため拡大するのはタッチした画像だけで、背景は動かない。

### 音声

`npm run books:generate:touch-talk`（`--force` / `--dry-run` / `--voice=` / `--pitch=`）。
ページのナレーションは直線・分岐絵本と同じ読み聞かせ設定（#154）、モノの英単語は
単語音声と同じ `-10%`。生成物（mp3 と `_audio.json`）は **コミットする**（CI はネットワークに出ない）。

### 追加するとき

1. `content/touch-talk/<id>.ts` を書く
2. `src/lib/books/touch-talk-books.ts` に import と 1 行を足す
3. 背景画像とモノの PNG を `public/books/<id>/` に置く
4. `npm run books:generate:touch-talk`
5. `npm run books:check`
6. 生成された mp3 と `_audio.json` を **コミットする**

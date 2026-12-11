# コンテンツ制作ガイドライン — issue #94

語彙・サイトワード・フォニックス・チャンツ・絵本・挿絵を増やすときの**共通ルール**。
スキーマの詳細は種類ごとの文書に任せ、ここには「迷ったときに戻ってくる基準」を置く。

| 種類 | スキーマと手順 |
| --- | --- |
| 語彙（単語） | この文書の [語彙](#7-語彙単語の作り方) / `src/lib/vocabulary/load.ts` |
| サイトワード・フォニックス | `docs/phonics.md` |
| チャンツ | `docs/chants.md` |
| えほん | `docs/books.md` |
| 音声 | `docs/audio-assets.md` |
| 挿絵（単語の絵） | `docs/ui-system.md` の「イラスト」 |
| 画面の見た目 | `docs/ui-system.md` / 監修の観点は [`docs/content-review.md`](./content-review.md) |

---

## 1. 誰が書き、誰がレビューするか

| 役割 | やること | 現状の担当 |
| --- | --- | --- |
| 作者 | JSON / 本文 / 音声 / 挿絵を作る。`npm run content:check` を通す | 実装者（Steve） |
| 監修者 | 英語として自然か、年齢に合うか、文化的に適切かを判定する | **児童英語の知見を持つ人**（未アサイン。決定まで #94 のコメントで相談） |
| 実装レビュアー | スキーマ・ID 不変・CI・画面への影響を見る | Yusuke |

監修者が決まるまでの暫定運用は [`docs/content-review.md`](./content-review.md) に書く。
**監修が済んでいないコンテンツは `draft` 扱い**で、公開面（本番の棚・絵本一覧）には出さない。

## 2. 表記ルール

迷ったらここに従う。例外を作るときは PR 本文に理由を書く。

### 英語はアメリカ英語に寄せる

- 綴り: `color` / `favorite` / `center` / `organize`（`colour` / `favourite` は使わない）
- 語彙: `mom` / `cookie` / `pants`（`mum` / `biscuit` / `trousers` は `variants` に入れない）
- 日付・数字: 本文では数字を避け、`one / two / three` と綴る（幼児が読めないため）

理由: 音声は TTS のアメリカ英語で生成しており、表記と音がずれると子どもが混乱する。
既存データ（`content/`）はすべてアメリカ英語で書かれている。

### 句読点・記号

- 英文の文末は `.` `!` `?` のいずれか。日本語の「。」は英文に入れない
- 絵本の 1 ページは **1 文**。文末記号を必ず付ける（`books:check` が検証）
- 感嘆符は 1 ページ 1 個まで。`!!!` は使わない
- 引用符は `"` ではなく `'` を使わない（JSON の都合もあるため、原則として使わない）
- 日本語ラベルは「です・ます」ではなく**体言止め**（`いぬ`, `たべる`）

### 文字種と難易度

- 英単語はすべて小文字で持つ（文頭・固有名詞を除く）。表示側で capitalize する
- 固有名詞（`Tom`, `Monday`）は例外。`id` は小文字のまま（`animals/tom`）

### 絵文字と画像の使い分け

- **新規コンテンツでは絵文字を増やさない**。挿絵は `public/art/words/...` の SVG/WebP
- 既存スキーマの `emoji` は互換のため必須のまま。値は残すが、**画面では画像を優先**する
- 絵文字の全廃は #148（図鑑以外）で進める。新規に絵文字を描き起こさない
- UI アイコンは `src/components/icons/` の SVG（#148）。絵文字をアイコン代わりにしない

### 画像・音声のファイル名

- 単語の挿絵: `public/art/words/<category>/<slug>.svg`（`id` の `/` を `/` に、拡張子のみ）
- 単語の音声: `public/audio/words/<category>/<slug>.mp3`。**手で書かず** `npm run audio:generate`
- 絵本の音声: `public/audio/books/<book-id>/<page>.mp3`（1 ページ = 1 ファイル、1 始まり）
- すべて lower-kebab-case。大文字・空白・日本語をファイル名に入れない

## 3. 難易度タグ（`level`）の付け方

`pre-a1` / `a1` / `a2` の 3 段。**迷ったら下の段に置く**（子どもが「難しい」と感じる方が損失が大きい）。

| タグ | 目安 | 例 |
| --- | --- | --- |
| `pre-a1` | 3〜6 文字・1〜2 音節・フォニックスの基本規則で読める・具体名詞 | `cat`, `dog`, `red`, `sun`, `bus` |
| `a1` | 4〜8 文字・2〜3 音節・身近な動詞/形容詞・軽い不規則形 | `rabbit`, `yellow`, `jump`, `happy`, `water` |
| `a2` | 8 文字以上・3 音節以上・抽象語・結合語 | `elephant`, `beautiful`, `breakfast`, `hospital` |

判定の優先順位:

1. **音節数**（1〜2 → pre-a1、3 → a1、4 以上 → a2 寄り）
2. **フォニックス規則性**（規則的 → 低い方、`knife` `though` のような不規則 → 1 段上げる）
3. **抽象度**（目で見て分かる名詞は低い方、動詞・形容詞・抽象名詞は上げる）
4. **既習語との関係**（既存の同カテゴリの語より極端に長いなら上げる）

- 1 カテゴリ内で `pre-a1` ばかりにしない。**8 語なら 5:2:1 くらい**を目安に散らす
- `level` は学習履歴のキーではないので後から変更してよい（`id` は変えない）
- 変更したら `docs/progress.md` の集計に影響するため、PR 本文に「level 変更あり」と書く

## 4. 音声

- 生成は `npm run audio:generate` / `npm run books:generate` / `npm run chants:generate`
- 生成物は**コミットする**（CI はネットワークに出ない）
- 手で `audio` フィールドを書かない。`audioPathForId()` が唯一の正
- 生成し直したら `npm run audio:check`（予算・index.json の一致）を通す
- 詳細・予算・再生成の注意は `docs/audio-assets.md`

## 5. コンテンツを足す手順（共通）

1. 対象のスキーマ文書を読む（語彙なら下の「語彙」節、絵本なら `docs/books.md`）
2. 下書きを作る。`id` は**不変**にする（後から変えると学習履歴が切れる）
3. `npm run content:check` を通す（語彙・音声・チャンツ・絵本・挿絵をまとめて検証）
4. PR を出す。テンプレートの「コンテンツ」欄を埋める
5. 監修が必要な変更なら `content-review` ラベルを付け、[`docs/content-review.md`](./content-review.md) の手順で記録する
6. 監修 OK → 実装レビュー → マージ

`npm run content:check` の中身:

```bash
npm run vocabulary:check   # スキーマ・ID 重複・未知カテゴリ
npm run audio:check        # 音声の欠落・サイズ予算・index.json の一致
npm run chants:check       # 歌詞・語タイミング・語彙カバレッジ
npm run books:check        # ページ数・音声・未知語率 5% 以下
npm run art:check          # 挿絵の欠落・規格（240 角 / フィルタ不使用 / text 不使用）
```

## 6. CI で止まるもの

| 検証 | 落ちる条件 | 実装 |
| --- | --- | --- |
| `id` の一意性 | カテゴリ内・全体で重複 | `vocabulary:check` / `buildCategories()` |
| 必須フィールド | 欠落・型違い・空文字・未知フィールド（typo） | 同上 |
| 音声の存在 | `audio` が非 `null` なのにファイルが無い / パスが規約と違う | `audio:check` |
| 絵本の未知語率 | 5% を超える | `books:check` |
| 絵本の構造 | ページ数 8〜12 外・1 ページ 2 文以上・`tags` が未知カテゴリ | `books:check` |
| 挿絵の規格 | サイズ違い・フィルタ使用・`<text>` 入り・必須カテゴリの欠落 | `art:check` |

「故意に壊すと落ちる」ことは単体テストで固定してある
（`tests/unit/vocabulary.test.mjs` の「必須項目の欠落は落ちる」「未知フィールド (typo) は落ちる」など）。

## 7. 語彙（単語）の作り方

語彙（単語・意味・絵文字・音声パス）は **コードではなく JSON** に置く。
コードは「読む・検証する・引く」だけを持ち、語を足すのに `.ts` を触らなくてよい。

### 置き場所

```
content/vocabulary/<category>.json     # 1 カテゴリ = 1 ファイル
src/lib/vocabulary/load.ts             # スキーマと検証（唯一の正）
src/lib/vocabulary/registry.ts         # ファイル一覧（静的 import）
src/lib/words.ts                       # 互換アダプタ（画面はここを使い続ける）
```

`data/` は学習履歴（ユーザーごとの保存領域）で `.gitignore` 対象なので、
**コンテンツを `data/` に置かない**。

### カテゴリファイル

```json
{
  "id": "animals",
  "label": "動物",
  "emoji": "🐾",
  "color": "from-amber-300 to-orange-400",
  "words": [
    {
      "id": "animals/dog",
      "en": "dog",
      "ja": "いぬ",
      "emoji": "🐶",
      "pos": "noun",
      "level": "pre-a1",
      "audio": null
    }
  ]
}
```

| フィールド | 必須 | 内容 |
| --- | --- | --- |
| `id`（ファイル） | ✅ | カテゴリ ID。lower-kebab-case（`animals`, `body-parts`） |
| `label` | ✅ | 画面に出す日本語ラベル |
| `emoji` | ✅ | カードの絵文字（新規は増やさない。§2 参照） |
| `color` | ✅ | カード前面の Tailwind gradient クラス |
| `words` | ✅ | 1 語以上。空配列は不可 |

### 単語

| フィールド | 必須 | 内容 |
| --- | --- | --- |
| `id` | ✅ | **不変**の進捗キー。`<category>/<slug>`（例 `animals/dog`）。lower-kebab-case |
| `en` | ✅ | 表示する英単語。**後から直してよい**（`id` は変えない） |
| `ja` | ✅ | 日本語の意味 |
| `emoji` | ✅ | カード／クイズの絵 |
| `pos` | ✅ | 品詞（下記） |
| `level` | ✅ | CEFR（`pre-a1` / `a1` / `a2`）。付け方は §3 |
| `audio` | ✅ | 音声の public パス。未生成は `null`（キーは省略しない） |
| `image` | – | 画像の public パス。無ければ省略 or `null` |
| `homophones` | – | 同音異綴り（`two` → `["too","to"]`）。発音判定で正解扱い |
| `variants` | – | 意味は同じ別語（`mother` → `["mom"]`）。`close` 止まり |
| `pos` の値 | | `noun` / `verb` / `adjective` / `adverb` / `pronoun` / `determiner` / `numeral` / `preposition` / `conjunction` / `interjection` |

- `audio` / `image` は `null` か **`/` で始まる public パス**（例 `/audio/words/animals/dog.mp3`）。
- `audio` は手で書かない。`npm run audio:generate` が `audioPathForId()` の値で埋める
  （生成・予算・オフラインの詳細は `docs/audio-assets.md`）。
- 未知のフィールドは**エラー**（`levle` のような typo をビルドで止めるため）。
- `homophones` / `variants` は重複不可・空文字不可。

### `id` は不変 — ここが肝

進捗と発音の履歴は `words[id]` / `cards[id]` で保存されている（`docs/progress.md`）。
ID を `en` から組み立てると、**綴りを 1 文字直しただけで学習履歴が切れる**。
そのため:

- `id` は JSON に明記し、`en` とは独立に保つ
- `wordId()` は `word.id` を返すだけ（`en` を見ない）
- `en` を直すときは `id` を据え置く。`id` の変更は「別の語」とみなし、履歴を引き継がない

ID の形は `<category>/<slug>`。slug は表示語と一致している必要はないが、
最初は `en` と同じにしておくと読みやすい。

### 追加・変更の手順

1. `content/vocabulary/<category>.json` を編集（新カテゴリならファイルを追加）
2. 新カテゴリのときは `src/lib/vocabulary/registry.ts` に **import と sources の 1 行**を足す
3. 検証する

```bash
npm run vocabulary:check   # スキーマ検証（CI と同じ）
npm run test:unit          # ID 不変・重複・欠落のテスト
npm run build              # 実際の読み込み経路で検証
```

`registry.ts` への追加漏れは `tests/unit/vocabulary.test.mjs` が
（ディレクトリと参照の一致で）検出する。

### 検証されること

`src/lib/vocabulary/load.ts` の `buildCategories()` が次を検査し、
1 つでも違反があれば **ファイル名と位置付きで throw** する。
`next build` / `next dev` はこの module を評価するので、壊れた JSON では画面が出ない。

- 必須項目の欠落、型違い、空文字
- 未知フィールド（typo）
- `id` の形式違反、カテゴリ ID と接頭辞の不一致（= 未知カテゴリ）
- `id` の重複（カテゴリ・単語の両方）
- `pos` / `level` が列挙値以外
- `audio` / `image` が `null` でも `/` 始まりでもない
- `homophones` / `variants` の重複・空文字

## 8. 未着手

- 監修者のアサイン（児童英語の知見を持つ人）
- サイトワード・フォニックスの語彙拡張
- 挿絵の残り 15 カテゴリ / 192 語
- 絵文字の全廃（#148）
- `pos` / `level` のネイティブレビュー

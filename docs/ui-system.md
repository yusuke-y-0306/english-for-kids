# UI システム — トークンと部品 (#120)

最終更新: 2026-11-23

## なぜ作るのか

UI 監査で、見た目の貧弱さの原因は「ページごとに手で塗っていること」だった。

- `shadow-[…]` が **60 種類**、角丸が **6 種類**、CTA の色が **5 種類**
- 6 桁 hex の直書きが大量（`#5b4a3c` 66 回、`#8f7a5e` 29 回…）
- 10px の大文字英字ラベルが各所に散らばり、テンプレート感を出している

機能ではなく **語彙（トークン）と部品（コンポーネント）** を揃える。アートの方向性は
**A: 自作 SVG「Buddy & Friends」で統一**（競合分析は PR #115）。

## トークン（`src/app/globals.css` の `@theme`）

### 色 — 役割で選ぶ

| トークン | 値 | 用途 |
| --- | --- | --- |
| `surface` | `#fffdf8` | 画面の下地 |
| `surface-raised` | `#ffffff` | 浮いた面（カード） |
| `surface-muted` | `#fff6e3` | 補助のまとまり |
| `ink` | `#3d3229` | 本文・見出し |
| `ink-muted` | `#6b5a49` | 補助文（4.5:1 を満たす） |
| `primary` | `#f4801f` | その画面の主役 |
| `primary-ink` | `#3d3229` | primary 上の文字（白は 2.64:1 で不足） |
| `primary-shadow` | `#c25f0d` | primary の押し出し |
| `secondary` | `#7a4a2c` | 別の道・選択中 |
| `success` | `#357026` | 正解・できた（淡色の上でも 5.4:1） |
| `danger` | `#b03a63` | まちがい・取り消し |
| `focus` | `#1f6feb` | キーボードの現在地 |

> `primary` の上は **白ではなく `primary-ink`（濃い茶）**。白はコントラスト 2.64:1 で
> 4.5:1 に届かない。子ども向けでも読みやすさを犠牲にしない。

### 角丸 — 3 段だけ

| トークン | 値 | 用途 |
| --- | --- | --- |
| `radius-card` | 24px | カード・シート |
| `radius-button` | 999px | ボタン |
| `radius-chip` | 999px | チップ |

### 影 — 3 段だけ

| トークン | 用途 |
| --- | --- |
| `shadow-card` | 面が浮く |
| `shadow-button` | ボタンの押し出し（primary は `shadow-primary`） |
| `shadow-float` | モーダル・シート |

### 文字 — 子どもが読める大きさ

| トークン | サイズ / 行間 | 用途 |
| --- | --- | --- |
| `text-kid-caption` | 12px / 1.5 | キャプション（これ未満は禁止） |
| `text-kid-label` | 14px / 1.5 | 補助ラベル・ボタン |
| `text-kid-body` | 17px / 1.75 | 本文 |
| `text-kid-title` | 28px / 1.3 | 画面の見出し |
| `text-kid-hero` | 44px / 1.15 | ヒーロー |

## 端末とレイアウト — iPad 横が基準 (#163)

こどもは iPhone を持たない。使うのは **親が渡した iPad** で、しかも iPad は
**横に持って使う**のが基本 (カバーで立てる・キーボードを付ける)。だから UI の
「素の状態」は iPad 横 (1024×768)。iPhone は同じ設計を畳んで使えるようにする。

| 端末 | CSS px | 位置づけ |
| --- | --- | --- |
| **iPad 横** | **1024×768** | **基準 (素のクラスがこれ)** |
| iPad 縦・小さい iPad | 768×1024 | `max-ipad-l:` で詰める |
| iPhone 縦 | 390×844 | `max-ipad:` で 1 カラムに積む |

### ブレークポイント

`globals.css` の `@theme` で 2 つ足してある。Tailwind の `sm:` (640px) は
残っているが、**新しい判断はこの 2 つで書く**。

| variant | 効く幅 | 用途 |
| --- | --- | --- |
| (なし) | 0〜 | **iPad 横の見た目** |
| `max-ipad-l:` | < 1024px | iPad 縦・小さい iPad 用の詰め |
| `max-ipad:` | < 768px | iPhone 用の詰め (1 カラム・小さい文字) |

### 「向きで別のUI」になっているか

同じものを縮めるだけでは、iPad 横の広さが活きない。次の 3 つは **並べ方そのもの** が違う。

| 画面 | iPad 横 | iPhone 縦 |
| --- | --- | --- |
| ホーム | ヒーロー 2 カラム / メニュー 3 列 | 1 カラム |
| カード | カード左・そうさ右 | 上がカード、下にそうさ |
| えほん (直線) | 見開き (絵left・文right) | 絵 → 文 → そうさ の縦積み |

### 画面のガワ

ページごとに `px-4 sm:px-6` を書かない。`PageContainer` か `.app-shell` を使う。

```tsx
<PageContainer as="main" width="practice">…</PageContainer>
```

| クラス | 幅 (iPad 横) | 用途 |
| --- | --- | --- |
| `.app-shell` | 960px | ホーム・一覧 (iPad 縦では 864px) |
| `.app-shell--practice` | 768px | 学習の 1 カラム (縦では 704px) |
| `.app-shell--narrow` | 544px | 読み物・ログイン |
| `.app-shell--bar` | 1152px | ヘッダー (ナビ 6 つが 1 段で収まる幅) |
| `.app-main` | — | 学習画面の本体 (`100dvh` + 上下余白 + safe-area) |

- 左右の余白は iPhone のセーフエリア (`env(safe-area-inset-*)`) を避ける。
  `viewport` は `viewportFit: "cover"` を設定済み (`src/app/layout.tsx`)。
- `min-h-screen` ではなく `100dvh`。iPhone のツールバーで高さが変わっても
  下がはみ出さない。

### 押せる面

- ヘッダーとメニューの行き先は **44px 以上**。iPad では `Button` が
  `ipad:min-h-12` (48px) に育つ。
- ヘッダーのナビは、iPad 横で 6 つ全部、iPad 縦で主要 3 つ + `MobileMenu`、
  iPhone では `MobileMenu` だけ (48px ボタン + 2 カラムのシート)。
- ロゴの文字は折り返さない (`whitespace-nowrap`)。折り返すとヘッダーが 2 段になり、
  メニューボタンがユーザー表示に重なる。

### テスト

`playwright.config.ts` の project は 3 つ。**`ipad` (1024×768) が基準**。

| project | 端末 | 回す spec |
| --- | --- | --- |
| `ipad` | iPad 横 (1024×768) | 全部 |
| `ipad-tate` | iPad 縦 (768×1024) | `responsive.spec.ts` のみ |
| `iphone` | iPhone 縦 (390×844) | 全部 |

`responsive.spec.ts` が見ているもの:

- 主要 10 画面が横にはみ出さない (横スクロールする棚は除く)
- iPhone を横にしてもはみ出さない
- 端末ごとにヘッダーの出し方が変わる (横=ナビ6 / 縦=ナビ3+メニュー / iPhone=メニュー)
- ナビが 1 行に収まっている (折り返すとヘッダーが崩れる)
- ホームのメニューが iPad 横 3 列 / 縦 2 列 / iPhone 1 列
- 学習画面の幅が端末ごとの上限に収まる
- `meta viewport` が `width=device-width` + `viewport-fit=cover`

発音の画面だけは **JS を切って** 組版を見る。端末内エンジン (13MB の wasm +
pthread) の初期化はメモリの小さい検証 VM でレンダラごと落ちるため。
エンジンの挙動は `tests/unit/wasm-*.test.mjs` が担当する。

## 部品（`src/components/ui/`）

### Button / LinkButton

```tsx
<Button>はじめる</Button>
<Button variant="secondary" size="lg">メニューを みる</Button>
<Button variant="ghost">あとで</Button>
<Button disabled>押せない</Button>
<Button loading>保存中</Button>
<LinkButton href="/quiz">クイズへ</LinkButton>
```

- `variant`: `primary` / `secondary` / `ghost`
- `size`: `md`（44px）/ `lg`（56px）
- `primary` は **1 画面に 1 つ**。同じ強さの CTA を並べない
- リンクは `LinkButton`（`<a>` に button の見た目を付ける）

### Card

```tsx
<Card>...</Card>
<Card variant="soft" padding="lg">...</Card>
<Card variant="outline" padding="none">...</Card>
```

- `variant`: `raised` / `soft` / `outline`
- `padding`: `none` / `sm` / `md` / `lg`

### Chip

```tsx
<Chip selected>動物</Chip>
<Chip>たべもの</Chip>
```

- `selected` で `aria-pressed` が付く
- 44px を下回らない。選択中は `bg-secondary text-white`

### StatTile

```tsx
<StatTile label="れんぞく" value="5 日" tone="primary" />
```

- 値は 24px 以上。ラベルと値を同じ強さで書かない
- `tone`: `neutral` / `success` / `primary`

### SectionHeading / EmptyState

- 見出しのサイズを画面ごとに書かない
- 空状態は破線を使わない（子どもには「壊れている」に見える）

## ルール（レビューで見る）

1. 影は 3 段、角丸は 3 段。新しい値を作らない
2. 色はトークン経由。hex の直書きをしない
3. タップ領域は 44px 以上
4. hover だけで状態を伝えない。`:focus-visible` を必ず出す
5. 10px の大文字ラベルを作らない
6. 破線の枠を「準備中」に使わない
7. `prefers-reduced-motion` で動きを止める
8. 文字のコントラストは 4.5:1 以上（大きい文字は 3:1）

## カタログ

```bash
npm run dev
# http://localhost:3000/dev/ui
```

開発専用（本番は 404）。variant / size / disabled / loading をここで確認してから
画面に組み込む。

## 移行の順番

1. #120 トークンと部品（この文書）
2. #121 ホーム
3. #122 フラッシュカード
4. #123 クイズ
5. #124 Buddy と統一イラスト
6. #125 進捗
7. #126 アクセシビリティとビジュアル回帰

既存画面は一度に作り直さない。**部品 → 1 画面 → 回帰テスト** の順で、常に動く状態を保つ。

## イラスト（単語の絵 / #92）

ずかんのタイルに出す絵は **自作 SVG**。絵文字は使わない（理由は #92 と #148）。

- 置き場所: `public/art/words/<category>/<slug>.svg`。**ファイル名は単語 ID**（`animals/dog` →
  `animals/dog.svg`）。ID は不変なので、綴りを直しても絵のパスが切れない
- 読み方: `<img src={artPathForId(id)}>`。バンドルに入れない（200 枚でも初期 JS が増えない）
- キャンバス: **`viewBox="0 0 240 240"` に固定**。余白の取り方が揃うので、96px でも同じ位置に顔が出る

### スタイル — 「はり絵（紙の切り口）」

競合の比較で 3 案を実寸（240 / 160 / 96px）で描き比べ、**はり絵** を採用した。
クレヨン風（`feTurbulence` + `feDisplacementMap`）は 96px でノイズ状に潰れ、ブラウザ差も出るため不採用。

1. **SVG フィルタを使わない**（`feTurbulence` / `feDisplacementMap` / `feDropShadow` 禁止）。
   影は「同じ形を 4〜5px ずらして `#6b5a49` を 18%」で描く
2. **縁は「塗りより一段暗い同色」を 2.5〜3px**。黒い輪郭線にはしない（フラットアイコンに見える）
3. グラデーションを使わない。1 つの形につき塗り 1 色＋ハイライト 1 色まで
4. 色は `--color-bear` / `--color-meadow` / `--color-rainbow-*` から選ぶ。新しい色を作らない
5. 顔の記号は 3 つだけ: 黒目＋白いハイライト、頬のうすいピンク、小さな口
6. `<text>` を絵の中に入れない（端末のフォント依存になる）。文字が主役のサイトワードは
   画面側で「ことばカード」として組む

### 描き分け（200 語を現実的に揃える）

| 種類 | 語数 | 描き方 |
| --- | --- | --- |
| 名詞（物） | 約 100 | 物の単体イラスト。カテゴリごとに構図を揃える |
| 動詞・形容詞・前置詞 | 60 | **Buddy が演じる**（走る／大きい・小さい／箱の上）。1 キャラで世界観が揃う |
| サイトワード | 40 | 絵にしない。「ことばカード」タイル（大きな文字＋音声） |

### 確認と CI

```bash
npm run art:check     # 欠落・孤児・規格（240角 / filter / text / 20KB）
npm run dev           # http://localhost:3000/dev/art で 160px と 96px を並べて見る
```

`src/lib/art/coverage.ts` の **`ART_READY_CATEGORIES`** に、描き終わったカテゴリを足していく。
16 カテゴリ揃ったら全部を並べる（それまでは「描いていないカテゴリ」で CI を赤くしない）。

この定数は **画面と CI の両方が見る唯一の正**。`/zukan` はここに載っている棚だけを出し、
`art:check` はここに載っているカテゴリの絵が全部あるかを検査する。つまり
**この配列に足す = その棚を公開する** ということ。

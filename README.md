# English for Kids 🧒📚

子供向け英語学習アプリケーション。

## 概要

- **目的:** 子供たちが楽しく英語を学べるプラットフォーム
- **ステータス:** 開発中 (Next.js)

## 技術スタック

- **フレームワーク:** Next.js (App Router)
- **言語:** TypeScript
- **スタイリング:** Tailwind CSS
- **将来拡張:** API Routes / 音声認識 (Web Speech API) / PWA

## 機能

- [x] 英単語フラッシュカード (#1)
- [ ] 発音練習・音声認識 (#2)
- [x] クイズ・ゲーム (#3) / リスニング（音をきいて絵を選ぶ）(#85)
- [ ] 進捗管理 (#4)
- [x] サイトワード (#87) / フォニックス 26 文字 + CVC word family (#88)
- [x] ログイン（生体認証 / FIDO2・パスキー）(#23)

チケット管理は GitHub Issues で運用: https://github.com/yusuke-y-0306/english-for-kids/issues

## コントリビューション

このリポジトリは個人プロジェクトのため、**外部からの Pull Request は受け付けていません**。
fork から届いた PR は自動でコメントを付けてクローズします（[CONTRIBUTING.md](CONTRIBUTING.md)）。
不具合報告・提案は Issue で歓迎します。

## 公開サイト 🌐

Cloudflare Quick Tunnel を使っているため、URL は cloudflared の再起動時に変わることがあります。
**最新URLはこちら**（どちらも GitHub にログインしていなくても見られます）:

- **`Site URL` ワークフローの最新 run** — https://github.com/yusuke-y-0306/english-for-kids/actions/workflows/site-url.yml
  6 時間ごとに URL を確認・自己修復するので、ふだんはこれが一番新しい。run の Summary に `🌐 Live site: <URL>`
- **`Deploy` ワークフローの最新 run の Summary** — https://github.com/yusuke-y-0306/english-for-kids/actions/workflows/deploy.yml
  `🚀 Live site: <URL>`

> 補足: リポジトリの **Deployments / Environments ページは GitHub ログインが必要**で、
> 未ログインの訪問者には **404** になります。デプロイ記録はそこで管理していますが、公開向けの導線には使っていません。

## セットアップ

```bash
npm install
npm run dev
```

開発サーバー: http://localhost:3000

## 開発コマンド

| コマンド | 説明 |
|---|---|
| `npm run dev` | 開発サーバー起動 |
| `npm run build` | 本番ビルド |
| `npm start` | 本番サーバー起動 |
| `npm run lint` | ESLint チェック |
| `npm run auth:keygen` | 認証用の鍵（マスター鍵・セッション鍵）を生成 |
| `npm run auth:users` | ユーザープールの中身を確認（読み取りのみ） |

## ログイン機能（#23）

子どもは **ID / パスワードを入力しません**。アバターをタップして、
端末の指紋・顔（FIDO2 / パスキー、WebAuthn）でログインします。

### 構成

- **ユーザープールはテキストファイル** — `data/users.json`（DB は使いません）
- おうちの「合言葉」（保護者パスフレーズ）は **1 つだけ**。**AES-256-GCM で暗号化**して保存
- 端末の公開鍵（credential）も同じファイルに保存し、増減はアトミック更新
- セッションは **HMAC-SHA256 署名付き cookie**（30日）
- ユーザーごとの学習コンテンツは `data/content/<userId>.json`
  （ホームの「きょうの カード」と来訪回数がユーザーごとに変わります）
- `/` `/flashcards` `/build` `/quiz` はログイン必須。未ログインなら `/login` へ

### 初回セットアップ

```bash
npm run auth:keygen   # 出力された 2 行を .env.local に貼る
npm run dev
```

1. http://localhost:3000/login を開く
2. 「なまえ」「どうぶつ」「おうちの 合言葉（8文字以上）」を決めて入力
3. 「ゆび/かお を とうろく する」→ 端末の生体認証を実行

2 人目以降は「おうちの ひとは こちら」→「あたらしい こどもを ふやす」。
すでにいる子どもの端末を増やすときは「この たんまつを とうろく」。
**どちらも同じ「おうちの 合言葉」1 つ**で通ります（子どもごとの合言葉はありません）。

合言葉を忘れたときは、サーバー上で決め直せます:

```bash
npm run auth:passphrase -- "あたらしい-あいことば"
# 本番の systemd 運用なら EnvironmentFile を自動で読みます
```

環境変数の一覧は `.env.example` を参照してください。

### 本番で使うときの注意

- `WEBAUTHN_RP_ID` / `WEBAUTHN_ORIGIN` は **本番ドメインに固定**してください。
  未設定のあいだはリクエストのホストから推測します（一時トンネル用）。
- **RP ID を変えると、それ以前に登録した生体認証は使えなくなります**
  （再登録が必要）。ドメインが決まる前に本番運用を始めないのが吉。
- `data/` は `.gitignore` 済み。バックアップはこのディレクトリごと取得してください。
- `USERPOOL_MASTER_KEY` を失うと合言葉は復号できなくなります。

---

管理: OpenClaw (Steve Lobs) 🤖🎩

# チャンツ（音遊び） — issue #89

子どもは「意味」より先に「音の気持ちよさ」でことばを覚える。
8 行の短いチャンツを 8 本用意し、**音に合わせて語が光る**（カラオケ表示）画面を作った。

```
content/chants/*.json      人が書く（歌詞・日本語の意味・タグ）
content/chants/_audio.json 生成物（音声パス・語タイミング）  ← 手で編集しない
public/audio/chants/<id>/<行番号>-<速さ>.mp3
src/lib/chants/            読み込み・検証・カラオケの純粋関数
src/app/(protected)/chants 画面
```

## コンテンツ（8 本 / 64 行）

| id | ねらい | タグ |
| --- | --- | --- |
| `sun-up` | あさ・天気・色 | weather, colors |
| `cat-and-dog` | 動物 + 動詞 (run / jump) | animals, verbs |
| `big-bear` | 大小の対比 + 動詞 | animals, adjectives, verbs |
| `baby-family` | 家族 + できること | family, verbs |
| `colors` | 色 + 持ち物 | colors, clothes, animals |
| `numbers` | 1〜8 のかぞえうた | numbers, animals |
| `home` | in / on / under / near / by | home, prepositions |
| `actions` | からだの動詞 | verbs |

- 1 本 **8 行**（`CHANT_MIN_LINES` / `CHANT_MAX_LINES` で 8〜12 行に制約）。
- 1 行 **8 語まで**。長い行は子どもが追えない。
- 使用語彙は **既存語彙 + サイトワードで 100%**（下限は 95% — `npm run chants:check`）。
- 各行に日本語の意味。行ごとに「🎤 いう」から発音練習へ 1 行だけ送れる。

## 音声とタイミングの作り方

```bash
# 準備（初回だけ）
pip install edge-tts
# 環境によっては: pip install --target ~/.local/lib/edge-tts edge-tts
#   → PYTHONPATH=~/.local/lib/edge-tts を付けて実行

npm run chants:generate              # 足りない行だけ
npm run chants:generate -- --force   # 全部作り直す
npm run chants:generate -- --dry-run # 何を作るかだけ表示
```

- 声は単語音声と同じ `en-US-JennyNeural`。速さは **ふつう = `-10%` / ゆっくり = `-30%`**。
- タイミングは **edge-tts の WordBoundary**（`boundary="WordBoundary"`）をそのまま使う。
  推測・比例配分はしない。`scripts/chant-tts.py` が mp3 と語境界を同時に返す。
- 生成時に **歌詞の語数・語順と突き合わせ**、1 語でもずれたら落とす
  （画面のハイライトが音とずれたまま出荷されるのを防ぐ）。
- mp3・`_audio.json` は **コミットする**。CI は生成しない（ネットワーク不要）。

`_audio.json` の形:

```json
{
  "voice": "en-US-JennyNeural",
  "rates": { "normal": "-10%", "slow": "-30%" },
  "chants": {
    "sun-up": {
      "lines": [
        {
          "normal": { "src": "/audio/chants/sun-up/1-normal.mp3", "durationMs": 2686,
            "words": [{ "w": "Sun", "start": 106, "end": 506 }] },
          "slow":   { "...": "同形" }
        }
      ]
    }
  }
}
```

## 画面（`/chants`）

- 一覧 → チャンツを選ぶと再生画面。**ふつう / ゆっくり**、**🔁 リピート**、**▶ / ⏸**。
- 8 行を上から並べ、再生中の行を強調。**いま鳴っている語**を黄色で光らせる。
- 行の番号ボタンを押すと **その行だけ** 鳴る（1 行だけ練習したいとき）。
- 行の「🎤 いう」→ `/pronunciation?word=cat`。発音練習がその語から始まる
  （`PronunciationPanel` の `initialWord`）。
- 音はアプリ共通のミュート設定（#84）。ミュート中は再生ボタンを無効にし、
  再生中にミュートされたら止める。

### 再生の粒度

**1 行 = 1 mp3** を順に鳴らす。行をまたぐと一瞬切れるが、チャンツは 1 行が短く、
行ごとに日本語の意味を見せたいのでこの粒度が合う。語は `ontimeupdate`（約 4Hz）で
`activeWordIndex()` に渡して判定する。語の境界は生成物なので、ずれても高々 250ms。

## 追加するとき

1. `content/chants/<id>.json` を足す（8 行、既存語彙だけで書く）
2. `src/lib/chants/index.ts` に import と `chantSources` の 1 行を足す
3. `npm run chants:generate`
4. `npm run chants:check` / `npm run test:unit` / `npm run build`

`tests/unit/chants.test.mjs` が「ディレクトリと `index.ts` の一致」「8 本 / 64 行」
「語数とタイミングの一致」を検査する。

## 予算

| 対象 | 上限 | 実測 (2026-11) |
| --- | --- | --- |
| 1 行 | 120KB | 最大 ~20KB |
| 全体（128 ファイル） | 3MB | 約 2.2MB |

上限は破損・長すぎるファイルの検出線。超えたら `chants:check` が落ちる。

## 未対応

- Service Worker の先読み対象は単語音声だけ（`/audio/words/index.json`）。
  チャンツは初回再生時に取得し、その後は `/audio/` のキャッシュで動く。
  完全オフラインで先に持ちたい場合は、`_audio.json` から URL 一覧を書き出す
  ステップを足す（次の一手）。
- チャンツの視聴は進捗（カード）に記録していない。記録するなら、行の語ではなく
  「チャンツを見た」という別イベントを設計する必要がある（`/api/progress/cards`
  は単語 ID 前提）。

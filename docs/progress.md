# 進捗管理のデータ設計 — issue #4

学習履歴（いつ・どれだけ・何ができたか）の保存方針。実装は
`src/lib/progress/` にあり、この文書は **何を保存し、何を保存しないか** の合意事項。

## 保存するもの / しないもの

保存する（`data/content/<uid>.json` の `data.progress`）:

| キー | 内容 |
|---|---|
| `days["YYYY-MM-DD"]` | その日の `quiz.rounds / correct / total`、`pronunciation.attempts / ok`、`cards.views`、`books.read`（#91） |
| `words[wordId]` | 単語ごとの `correct / wrong / lastAt`（クイズの正誤 + 移行時の発音シード。下記 #66） |
| `cards[wordId]` | 単語ごとの `views / lastAt`（カードで意味を見た回数。クイズの正誤とは別勘定） |
| `books[bookId]` | 絵本を読み終えた日時（`readAt`）。絵本 ID が冪等キー（#91） |
| `quizRoundIds` | 直近に **完走した** クイズの `roundId`（ラウンド数の冪等キー。新しい順・最大 32 件） |
| `quizAnswerIds` | 直近に記録したクイズの `answerId`（1 問ぶんの冪等キー。新しい順・最大 256 件） |
| `cardEventIds` | 直近に記録したカード閲覧の `eventId`（冪等キー。新しい順・最大 64 件） |
| `longestStreak` | 最長の連続学習日数（#69 が更新） |
| `lastStudyAt` / `updatedAt` | ISO 8601 |
| `migratedFromPronunciation` | 既存の発音ストアから単語別の種を蒔いた印（#66。`true` のときだけ存在） |

**保存しないもの**:

- 音声・認識されたテキスト（#32 の方針を継承。保存しないものは漏れない）
- 端末名・IP・User-Agent（セッション側の役割）
- 自由記述のメモ

## 場所

- 1 ユーザー = 1 ファイル: `data/content/<uid>.json`（`src/lib/auth/content.ts`）
- 既存の発音ストア `data.pronunciation` と同じ名前空間を使い、キーで機能を分ける
- `data/` は **リポジトリに含めない**（`.gitignore` 済み）。デプロイで消えないよう、
  `deploy.yml` は `git reset --hard` + `.next` 削除だけで、`data/` には触らない
- 読み書きは必ず `getUserContent()` / `updateUserContent()` 経由（tmp + rename のアトミック更新）
- その tmp + rename は `src/lib/auth/atomic-write.ts` の `writeFileAtomic()` に 1 つだけ置く（#182）。
  Windows は読み手がファイルを開いていると `rename` を EPERM で拒否するので、
  EPERM / EACCES / EBUSY は短い間隔で数回やり直し、駄目なら `.tmp` を消してから投げる。
  同じ理由で `users.json` の保存（`pool.ts`）も同じ関数を通る

## 日付は JST

- 「きょう学習した」は `src/lib/progress/day.ts` の `dayKeyOf()`（Asia/Tokyo）で判定する
- `new Date().toISOString().slice(0, 10)` は **使わない**。UTC なので日本では 09:00 までが前日になる
- `src/lib/daily.ts` の `todayInTokyo` はこの関数の再エクスポート（実装を 2 つ持たない）

## 保持期間

- 日次: **直近 400 日**（`PROGRESS_RETENTION_DAYS`）。超えた古い日は保存時に落とす
- 単語: 語彙コンテンツ (`content/vocabulary/*.json`) の語数で自然に上限が決まる
- グラフ（7 日）や月次レビューには十分で、ファイルサイズも数十 KB に収まる

## クイズは 1 問ごとに記録する（#65 / #76）

カードは 1 枚めくれば記録されるのに、クイズは 8 問終えるまで記録されない——では
同じ「がんばり」の重さが違う。そこで **1 問答えるたび** に
`POST /api/progress/quiz` へ、その時点までの回答をまとめて送る。

- 途中でやめたラウンドも、**答えた問題は記録される**（ストリークもその日から伸びる）
- ラウンド数 (`quiz.rounds`) だけは、8 問そろった送信（サーバが `QUIZ_LENGTH` と
  突き合わせる）で **1 回だけ** 増える
- リロード / 二重タップ / 再送の水増しは 2 段で防ぐ:
  - `answerId`（1 問ぶんの UUID）… 直近 `QUIZ_ANSWER_MEMORY`（256）件を覚え、
    同じ回答は数えない
  - `roundId`（ラウンドの UUID）… 直近 `QUIZ_ROUND_MEMORY`（32）件を覚え、
    ラウンド数を二重に数えない
- クライアントは毎回「その時点までの回答」を送るので、**途中の送信が失敗しても
  次の回答の送信に前の回答が載り、自然に追いつく**（再送キューを持たない）
- 同じ回答だけが届いたとき（＝加算なし）は**ファイルに書かない**。
  `updatedAt` だけが動く空振り書き込みを避ける

`words[wordId]` は「単語に紐づく問題」だけを数える。中級・上級の文法問題は
単語を持たないので `wordId: null` で送り、日次の `rounds / correct / total` にだけ
反映する（単語別の得意・不得意を文法問題で汚さない）。

## カードの記録 — 見たことと正解を混ぜない（#76）

フラッシュカードで **意味を見た瞬間**（おもて → うら）に
`POST /api/progress/cards` へ `{ eventId, wordId }` を送る。

- `eventId`（クライアントが作る UUID）が **冪等キー**。同じ ID の再送は数えない
- 覚えるのは **新しい順に最大 `CARD_EVENT_MEMORY`（64）件**
- 日次の `cards.views` と、単語別の `cards[wordId].views` を 1 ずつ増やす
- **`words[wordId]` には触らない**。カードを見ただけで「正解した」ことにすると、
  習得度（クイズ 3 回正解で「おぼえた」）が水増しされるため
- 集計では `cards[wordId].views > 0` を「れんしゅうちゅう」の根拠にだけ使う
  （「おぼえた」にはしない）
- 同じページ表示中はクライアント側でも単語ごとに 1 回だけ送る。失敗したら印を戻し、
  次のめくりで再挑戦する（遊びは止めない）

## 送信の失敗とやり直し — #183

画面からの記録は `src/lib/progress/client.ts` の `sendProgress()` にまとめて送る。
`fetch` は通信できなかったときだけ reject し、HTTP 500 / 401 では resolve するので、
`fetch(...).catch(...)` だけでは**サーバのエラーを失敗と扱えない**（記録が黙って消える）。

- `res.ok` でない応答も失敗として扱う
- 一時的な失敗（5xx / 429 / 通信断）は `SEND_ATTEMPTS`（3）回まで、`SEND_RETRY_DELAY_MS`
  の倍数で待ってやり直す
- 401 / 403 / 400 / 404 は何度送っても同じ結果なので **1 回でやめる**
- やり直しは最初に作った本文をそのまま送る（`eventId` / `answerId` / `bookId` が
  冪等キーなので、二重に数えない）
- それでも送れなかったら「送信済み」の印を戻す（次のめくり・次の読了で再挑戦する）

## 同時更新

- `src/lib/store/lock.ts` の `withUserLock(userId, ...)` で **ユーザー単位に直列化**
- 進捗（#4）と発音（#32）は同じファイルを書くので、ロックを共有している
- 単一プロセス前提（PM2 等で多重化するならファイルロックが必要。今の構成では 1 プロセス）

## 発音の取り込み — 同じ試行を 2 回数えない（#66）

発音練習（#32）の結果は `data.pronunciation` に単語 ID・スコア・回数として入っている。
進捗ページで「発音もがんばった」を見せるため、その **日次だけ** を
`data.progress.days[...].pronunciation` にも載せる（`ok` のときだけ `ok` に数える）。

肝は **1 回の書き込みで両方を更新する** こと。

- `recordPronunciationAttempt()` は `withUserLock()` の中で 1 回だけ
  `getUserContent()` し、`pronunciation` と `progress` を **まとめて**
  `updateUserContent()` に渡す（tmp + rename は 1 回）
- 2 回書くと「発音は増えたが日次は増えていない」中途半端な状態が生まれる。
  その窓を作らないために、進捗ストア側の `recordPronunciationDay()` は **置いていない**
  （あとから呼べる道を残すと、いつか二重書き込みが復活する）

同じ事実を 2 か所で数えないための分担:

| 数字 | 正となる場所 |
|---|---|
| 発音の累計回数 | `pronunciation.totalAttempts` |
| 発音の日次（きょう何回） | `progress.days[...].pronunciation` |
| 発音の単語別（回数・直近スコア） | `pronunciation.byWord` |

集計（#67）はこの 3 つを混ぜない。「累計」と「日次合計」が一致するのは
**移行後に入力された試行だけ**（下記の理由で過去の日次は復元できない）。

### 既存ユーザーの移行（1 回きり）

機能を入れる前から発音をやっていた子は `data.pronunciation` しか持っていない。
`words[]` が空のままだと「単語別の手応え」が消えて見えるので、
**発音の記録時に一度だけ** `byWord` から `correct / wrong` を蒔く
（`seedWordsFromPronunciation()`）。その後 `migratedFromPronunciation: true` を立て、
2 回目以降は何もしない（再デプロイで数字が増えない）。

移行の限界（仕様として受け入れる）:

- **日次は遡及できない**。`byWord` は「回数」と「直近のスコア」しか持たないため、
  過去の「いつ・何回」は復元しない（移行後の試行から数え始める）
- `correct / wrong` は近似。直近が `ok` なら全回を正解、それ以外は全回を不正解として蒔く
- **クイズで既に数えている単語は触らない**（`words[wordId]` が既にあればスキップ）。
  発音の回数を足すと、同じ単語を 2 つの事実で二重に数えることになる
- 種まきは発音の記録が入口。発音を一度も記録せずクイズだけ遊んだ子は、
  種まきの機会が無い（`words[]` はクイズの実績だけになる）

## 壊れたデータの扱い

`normalizeProgressState()` が **落ちない** ことを最優先にしている。

- 未知のキー・型違い・負の数は捨てる / 0 に丸める
- `correct > total`、`ok > attempts` は上限に丸める（表示が 120% にならない）
- 日付キーの形が違うものは無視する
- 例外を投げないので、壊れたファイルでも進捗ページは「空」として開ける

## バックアップ

- `data/` を丸ごとコピーすれば復元できる（`users.json` と `content/*.json`）
- 復元時は `data/content/<uid>.json` の `data.progress` だけ差し替えてもよい（他キーは残す）
- 進捗は「あったら嬉しい」データなので、失っても学習そのものは壊れない設計にしておく

## 未実装（別 issue）

- 記録 API: クイズは #65、発音の取り込み（日次への反映と移行）は #66、
  カードの記録は #76 で実装済み
- 集計と取得 API: #67 で実装済み（下記）
- 画面: #68（進捗ページ）/ #69（ホームのストリークバッジ。判定ロジックは #67 で実装済み）
  / #70（保護者向け）

## 集計と取得 — `GET /api/progress`（#67）

画面（#68）と保護者向け（#70）が使う **読み取り口**。数字の作り方は
`src/lib/progress/summary.ts` と `src/lib/progress/streak.ts` の純粋関数だけで、
Route Handler は組み立てるだけ。

### リクエスト

| パラメータ | 動き |
|---|---|
| `days` | 直近何日ぶんの系列を返すか。**1〜90 にクランプ**（既定 7）。`0` / `-5` は 1、`91` / `1000` は 90、`abc` は既定の 7 |

- 不正値は **400 にしない**（URL をいじっただけで画面がエラーになる方が不親切）
- `uid` / `userId` は **クエリでもボディでも受け付けない**。ユーザーはセッションからだけ決める
- `cache-control: no-store`（個人の学習履歴を CDN / ブラウザに残さない）

### レスポンス

```jsonc
{
  "ok": true,
  "today": "2026-11-09",                  // JST
  "days": [                               // 古い順・必ず days 件（歯抜けは 0 で埋める）
    { "day": "2026-11-03",
      "quiz": { "rounds": 0, "correct": 0, "total": 0, "accuracy": 0 },
      "pronunciation": { "attempts": 0, "ok": 0 },
      "studied": false }
  ],
  "streak": { "current": 2, "longest": 5, "studiedToday": true, "lastStudyDay": "2026-11-09" },
  "words": { "animals/dog": { "id": "animals/dog", "level": "mastered", "correct": 3,
                              "wrong": 0, "pronunciation": { "attempts": 0, "ok": false },
                              "lastAt": "..." } },
  "categories": [ { "id": "animals", "label": "動物", "emoji": "🐾",
                    "total": 8, "mastered": 1, "learning": 1, "unseen": 6 } ],
  "pronunciation": { "totalAttempts": 3, "lastAttemptAt": "..." }
}
```

- `days[].quiz.accuracy` は **0〜100 の整数 %**（出題 0 なら 0）。`correct > total` は total に丸める
- `words` は **手を付けた単語だけ**（語彙 JSON の並び順）。全 200 語を毎回返すと payload が膨らむため
- `categories` は **未学習でも全カテゴリ返す**（画面が「まだ 0 / 8」を出せるように）
- `pronunciation.totalAttempts` は **累計の正**（発音ストア側）。日次合計とは一致しない
  （移行前の日次は遡及していないため。#66 参照）

### 習得度のしきい値

`MASTERY_THRESHOLDS`（`summary.ts`）に **1 か所だけ** 置く。

| レベル | 条件 |
|---|---|
| `mastered`（おぼえた） | クイズで 3 回正解、または クイズ 1 回正解 + 発音 `ok`、または **発音を 2 回以上やって `ok`**（#92） |
| `learning`（れんしゅうちゅう） | クイズの正誤がある、または発音を試した |
| `unseen`（まだ） | 記録が無い |

「発音だけで おぼえた」の **2 回** は近似だ。`data.pronunciation.byWord` が持つのは
**直近のスコアと試行回数だけ** で、「`ok` が何回あったか」は保存していない
（`recordPronunciationAttempt()` は毎回 `score` を上書きする）。正確に数えたくなったら
`byWord` に `okCount` を足す＝保存項目が増えるので、まずは近似で始める。

### 連続日数（ストリーク）の仕様

`streakOf(days, today)`（`streak.ts`）:

- 日付は **JST**。`today` は呼び出し側が `dayKeyOf()` で渡す（関数内で `new Date()` を呼ばない）
- **今日まだでも、昨日まで続いていれば `current` は維持**。`studiedToday: false` で「きょうも やろう」を出す
- 2 日以上空いたら `current = 0`
- 未来の日付キーは **無視**（端末の時計が進んでいても壊れない）
- 「学習した日」= クイズ 1 問以上（ラウンド完走を待たない）**または** カード 1 枚以上
  **または** 発音 1 回以上（画面を開いただけでは数えない）
- `longest` は日次から数え直した値。API は保存値 `longestStreak` との **大きい方** を返す
  （保存値は保持期間 400 日より前の記録を持っていることがある）
- `longestStreak` は **書き込みのたびに保存**する（`state.ts` の `longestStreakOf()`。
  `Math.max(保存値, 数え直した値)`）。日次は 400 日で切るので、再計算だけでは
  保持期間より前の最長記録が失われる

### ホームのバッジ（#69）

ホーム上部のあいさつ欄に、`/progress` への小さなリンクを置く。判定は `streakOf()`:

| 状態 | 表示 |
|---|---|
| 今日もう学習した | 🔥 n 日 れんぞく |
| 今日はまだ・昨日まで続いている | 🔥 きょうも やろう |
| まだ何もしていない（または途切れた） | 🌱 きょうから はじめよう |

「今日まだ」と「途切れた」は `studiedToday` と `current` で区別する。
### 依存の向き（なぜ引数で受け取るのか）

`summary.ts` / `streak.ts` は **import を 1 つも持たない**（`state.ts` / `day.ts` と同じ流儀）。
純粋関数を `node --test` の型ストリッピングで直接 import するため、単語一覧とカテゴリは
Route Handler が `words.ts`（語彙 JSON）から渡す。日付キーの加減算だけは `addDays()` と同じ計算を
各ファイルに 4 行だけ持つ（`import` すると解決できないため。計算内容は `day.ts` が正）。

## 画面 — `/progress`（#68）

ホームの「進捗管理」カードから入る画面。上から順に:

1. **ストリークのバッジ** — 🔥 n 日れんぞく。「今日やった」「今日まだ（でも続いている）」
   「途切れた」を文言で区別する（`studiedToday` を見る）
2. **きょうの できた** — クイズのラウンド数・正答率・発音の回数、累計の発音回数
3. **直近 7 日の棒グラフ** — **SVG を自前で描く**（外部ライブラリなし・`viewBox` で伸縮）
4. **カテゴリ別 できた かず** — おぼえた（緑）/ れんしゅうちゅう（黄）の帯
5. **ことばの ようす** — `<details>` による折りたたみ。**JS を使わない**ので CSP の
   nonce 経路に乗せる必要がない（inline script を増やさない）

### 数字は API と同じ 1 本の経路

画面は `loadProgressSnapshot()`（`snapshot.ts`）を通す。これは `GET /api/progress` と
**同じ関数**なので、SSR の表示と JSON が食い違わない。画面はクライアント fetch を
挟まない（数字がちらつかない）。

### 空状態

まだ何も記録が無い子には、グラフやカテゴリを出さず **責めない文言＋あそびへの導線**
（クイズ / カード）を出す。0 の棒だけの画面にしない。

### 幅

360px で横スクロールが出ないこと（`scrollWidth === clientWidth`）を確認済み。
固定幅を置かず、`w-full` と SVG の `viewBox` スケールに任せている。
スクリーンショットは `docs/screenshots/progress-{375,360}.png` と
`progress-empty-360.png`。

## フォニックスの記録 (#88)

`/phonics` の回答は **既存のカード閲覧 API** (`POST /api/progress/cards`) に
`wordId` を送る。専用の保存領域は作らない。

- 記録するのは「答えた語」の ID (`phonics/a` / `word-family-at/cat`)
- `findWordById()` は `categories` を引くので、フォニックスを **カード・クイズの
  一覧から外しても** (`playCategories`) 記録と集計はそのまま通る
- 進捗画面には `phonics` / `phonics-words` / `word-family-*` の帯が並ぶ
- クイズの `rounds / correct / total` には入らない (`/api/progress/quiz` の `level`
  はホワイトリスト制)。ラウンドとして数えたくなったら、レベルを増やすのではなく
  「練習セッション」という別の集計軸を作る方が筋が通る

## ずかん (#92)

「覚えた単語で図鑑が埋まる」ための集計は `summary.ts` の `zukanOf()` と
`sealOf()` に置く。**新しい保存領域は作らない** — 材料は `masteryOf()` だけで、
進捗ページの「おぼえた」と図鑑の⭐が食い違わない（条件は `MASTERY_THRESHOLDS` の 1 か所）。

- `zukanOf(input, categories)` は棚（＝カテゴリ）ごとに `total / mastered / learning /
  unseen / seal` と、語ごとの `level / correct / remainingCorrect / pronunciation` を返す
- `remainingCorrect` は「あと何回クイズで正解すれば ⭐か」。`mastered` なら 0。
  画面が「あと n かい」を出せるように、引き算はここで済ませる
- `seal` は **全語 `mastered`** のときだけ true。語が 0 このカテゴリは制覇にしない
  （空の棚にシールが貼られるのを防ぐ）
- フォニックス（`phonics` / `word-family-*`）は図鑑に **出さない**。記録は残るが、
  図鑑の棚は `playCategories`（16 カテゴリ・200 語）で組む
- 並び順は渡したカテゴリ・語の順（語彙 JSON の順）。画面の並びが毎回変わらない

`zukanOf()` が `categories` を引数で受け取るのは、この層を import 無しに保つため
（`summarizeCategories()` と同じ流儀）。単語一覧は Route Handler / Server Component が
`words.ts` から渡す。

## 画面 — `/zukan` と `/zukan/[category]`（#92）

「おぼえた ことばが 図鑑に たまる」画面。数字（進捗ページ）ではなく **絵が ふえる** ことを報酬にする。

- `/zukan` … **本棚**。棚（カテゴリ）ごとに「集めた絵」を並べ、緑＝おぼえた／黄＝れんしゅうちゅうの帯を
  進捗ページと同じ表現で出す。上に **シールちょう**（全 16 棚ぶんのマス）
- `/zukan/[category]` … **見開き**。タイルは 3 状態（おぼえた＝色＋⭐ / れんしゅうちゅう＝色＋正解数の点 /
  まだ＝黒シルエット＋「？」）。タップで下からシートが開き、その場で音が鳴る
- 制覇（全語 `mastered`）するとスタンプ。演出（紙ふぶき）は次の PR

**絵が 100% そろった棚だけ出す**（`src/lib/art/coverage.ts` の `ART_READY_CATEGORIES`）。
絵の無いタイルをシルエットで埋めると「まだ 描いていない」と「まだ 集めていない」が見分けられず、
子どもには「壊れている」に見えるため。棚が 1 つでも、シールちょうは全 16 マス出して
「集める先が 16 ある」ことを見せる。

数字は `loadProgressInput()` → `zukanOf()` の 1 本。**画面で習得判定を書き直さない**ので、
進捗ページの「おぼえた」と図鑑の⭐は食い違わない。新しい保存領域も API も作っていない。

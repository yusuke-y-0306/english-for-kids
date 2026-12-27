/**
 * 学習記録の送信 — issue #183
 *
 * これまで画面ごとに `void fetch(...).catch(...)` と書いていた。`fetch` は
 * 通信できなかったときだけ reject し、HTTP 500 / 401 では resolve するので、
 * `catch` は呼ばれない。サーバがエラーを返しても「送信済み」と同じ扱いになり、
 * 記録が黙って失われていた。
 *
 * ここに 1 つにまとめて、
 *  - `res.ok` でない応答も失敗として扱う
 *  - 一時的な失敗 (5xx / 429 / 通信断) は短い間隔で数回やり直す
 *  - 認証エラー (401) やリクエストの誤り (400 / 403 / 404 など) はやり直しても成功しないので 1 回でやめる
 *    (4xx のうち 408 / 425 / 429 は時間をおけば通るのでやり直す)
 *
 * 各 API は `eventId` / `answerId` / `bookId` で冪等なので、やり直しても二重に数えない
 * (`store.ts` の `duplicate`)。本文は送信のたびに作り直さず、最初に 1 回だけ
 * JSON にする (やり直しで中身が変わらない = 同じ記録を送り直す)。
 */

/** やり直しを含めた送信回数 */
export const SEND_ATTEMPTS = 3;
/** やり直しの待ち時間 (ms)。2 回目は 2 倍待つ */
export const SEND_RETRY_DELAY_MS = 400;

export type SendProgressOptions = {
  /** 画面を離れても送りきる (keepalive) */
  keepalive?: boolean;
  /** テストから差し替える (既定は globalThis.fetch) */
  fetchImpl?: typeof fetch;
  /** テストから差し替える (待たない) */
  sleep?: (ms: number) => Promise<void>;
  attempts?: number;
  retryDelayMs?: number;
};

/**
 * やり直せば成功する見込みがある応答か。401 / 403 / 400 は何度送っても同じ。
 *
 * 4xx は「要求を理解したうえで断られた」ので原則やり直さないが、
 * 408 (Request Timeout) / 425 (Too Early) / 429 (Too Many Requests) は
 * 時間をおけば通る種類なので 5xx と同じ扱いにする。
 */
export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * 学習記録を 1 件送る。送りきれたら `true`、諦めたら `false`。
 *
 * 呼び出し側は `false` のときだけ「送信済み」の印を戻す (次の操作で再挑戦できる)。
 * 遊びは止めないので、待ち時間は投げっぱなしにしてある。
 */
export async function sendProgress(
  path: string,
  body: unknown,
  options: SendProgressOptions = {},
): Promise<boolean> {
  const {
    keepalive = false,
    fetchImpl = fetch,
    sleep = defaultSleep,
    attempts = SEND_ATTEMPTS,
    retryDelayMs = SEND_RETRY_DELAY_MS,
  } = options;

  /* やり直しでも同じ本文を送る (途中で results が伸びても変わらない) */
  const payload = JSON.stringify(body);

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const res = await fetchImpl(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        keepalive,
        body: payload,
      });
      if (res.ok) return true;
      /* 認証エラーやリクエストの誤りは、何度送っても同じ結果になる */
      if (!isRetryableStatus(res.status)) return false;
    } catch {
      /* 通信できなかった。やり直す */
    }
    if (attempt < attempts) await sleep(retryDelayMs * attempt);
  }

  return false;
}

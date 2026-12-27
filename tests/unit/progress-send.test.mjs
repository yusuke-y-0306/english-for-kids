import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { SEND_ATTEMPTS, isRetryableStatus, sendProgress } from "../../src/lib/progress/client.ts";
import { applyCardView, emptyProgressState } from "../../src/lib/progress/state.ts";

/**
 * 学習記録の送信 — issue #183
 *
 * 固定したい主張:
 *  1. HTTP 500 は失敗として扱い、やり直す (以前は `fetch` が resolve するので
 *     `catch` が呼ばれず、送信済みと同じ扱いで記録が消えていた)
 *  2. やり直しは **同じ本文** を送る。各 API は eventId / answerId / bookId が
 *     冪等キーなので、サーバ側で二重に数えない
 *  3. 401 はやり直しても成功しないので、繰り返し送らない
 */

const okResponse = { ok: true, status: 200 };
const errorResponse = (status) => ({ ok: false, status });

/** fetch の代わり。返す応答を順番に並べる。呼ばれた回数と本文を覚える */
function fakeFetch(responses) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, ...init });
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];
    if (next instanceof Error) throw next;
    return next;
  };
  return { fetchImpl, calls };
}

const waits = () => {
  const ms = [];
  const sleep = async (value) => {
    ms.push(value);
  };
  return { sleep, ms };
};

describe("sendProgress — HTTP エラーを失敗として扱う (#183)", () => {
  test("500 のときはやり直し、200 が返ったら成功になる", async () => {
    const { fetchImpl, calls } = fakeFetch([errorResponse(500), okResponse]);
    const { sleep, ms } = waits();

    const ok = await sendProgress(
      "/api/progress/cards",
      { eventId: "e-1", wordId: "cat-a" },
      { fetchImpl, sleep, retryDelayMs: 10 },
    );

    assert.equal(ok, true, "2 回目で成功したら true");
    assert.equal(calls.length, 2, "500 のあとに 1 回やり直す");
    assert.equal(ms.length, 1, "やり直す前に 1 回だけ待つ");
    assert.equal(ms[0], 10, "待ち時間は retryDelayMs");
  });

  test("500 が続いたら SEND_ATTEMPTS 回で諦め、false を返す", async () => {
    const { fetchImpl, calls } = fakeFetch([errorResponse(500)]);
    const { sleep, ms } = waits();

    const ok = await sendProgress(
      "/api/progress/quiz",
      { roundId: "r-1", results: [] },
      { fetchImpl, sleep, retryDelayMs: 10 },
    );

    assert.equal(ok, false, "送りきれなかったら false (呼び出し側は印を戻す)");
    assert.equal(calls.length, SEND_ATTEMPTS);
    assert.equal(ms.length, SEND_ATTEMPTS - 1, "最後の失敗のあとは待たない");
    assert.ok(
      ms[1] > ms[0],
      "2 回目のやり直しは長めに待つ (サーバが混んでいるときに連打しない)",
    );
  });

  test("やり直しは同じ本文を送る (同じ冪等キーのまま)", async () => {
    const { fetchImpl, calls } = fakeFetch([errorResponse(500), okResponse]);
    const { sleep } = waits();
    const body = { eventId: "e-1", wordId: "cat-a" };

    await sendProgress("/api/progress/cards", body, { fetchImpl, sleep, retryDelayMs: 1 });

    assert.equal(calls.length, 2);
    assert.equal(calls[0].body, calls[1].body, "本文は同じ");
    assert.deepEqual(JSON.parse(calls[1].body), { eventId: "e-1", wordId: "cat-a" });
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].headers["content-type"], "application/json");
    assert.equal(calls[0].url, "/api/progress/cards");
  });

  test("送信後に呼び出し側が配列を伸ばしても、やり直しの本文は変わらない", async () => {
    /* クイズは `results` を送ったあとも push し続ける。参照のまま持つと、
       やり直しで「別の記録」を送ってしまう */
    const results = [{ answerId: "a-1", wordId: "cat-a", correct: true }];
    let seen = 0;
    const bodies = [];
    const fetchImpl = async (_url, init) => {
      bodies.push(JSON.parse(init.body).results.length);
      seen += 1;
      if (seen === 1) {
        results.push({ answerId: "a-2", wordId: "dog-a", correct: true });
        return errorResponse(500);
      }
      return okResponse;
    };
    const { sleep } = waits();

    await sendProgress("/api/progress/quiz", { roundId: "r-1", results }, { fetchImpl, sleep, retryDelayMs: 1 });

    assert.deepEqual(bodies, [1, 1], "やり直しも 1 問ぶんのまま (2 問ぶんに化けない)");
  });

  test("401 はやり直さず、1 回で終わる", async () => {
    const { fetchImpl, calls } = fakeFetch([errorResponse(401)]);
    const { sleep, ms } = waits();

    const ok = await sendProgress(
      "/api/progress/cards",
      { eventId: "e-1", wordId: "cat-a" },
      { fetchImpl, sleep, retryDelayMs: 10 },
    );

    assert.equal(ok, false, "未ログインは成功ではない");
    assert.equal(calls.length, 1, "401 は何度送っても同じなので繰り返さない");
    assert.equal(ms.length, 0, "待たない");
  });

  test("400 / 403 / 404 もやり直さない", async () => {
    for (const status of [400, 403, 404]) {
      const { fetchImpl, calls } = fakeFetch([errorResponse(status)]);
      const { sleep, ms } = waits();
      const ok = await sendProgress("/api/progress/books", { bookId: "b-1" }, { fetchImpl, sleep, retryDelayMs: 10 });
      assert.equal(ok, false, `${status} は失敗`);
      assert.equal(calls.length, 1, `${status} はやり直さない`);
      assert.equal(ms.length, 0);
    }
  });

  test("429 と 5xx はやり直す (サーバが一時的に断っているだけ)", () => {
    for (const status of [429, 500, 502, 503]) {
      assert.equal(isRetryableStatus(status), true, `${status} はやり直す`);
    }
    for (const status of [200, 400, 401, 403, 404]) {
      assert.equal(isRetryableStatus(status), false, `${status} はやり直さない`);
    }
  });

  test("4xx でも 408 / 425 はやり直す (時間をおけば通る種類)", async () => {
    for (const status of [408, 425]) {
      assert.equal(isRetryableStatus(status), true, `${status} はやり直す`);
      const { fetchImpl, calls } = fakeFetch([errorResponse(status), okResponse]);
      const { sleep } = waits();
      const ok = await sendProgress(
        "/api/progress/cards",
        { eventId: "e-408", wordId: "cat-a" },
        { fetchImpl, sleep, retryDelayMs: 1 },
      );
      assert.equal(ok, true, `${status} のあと成功すれば成功`);
      assert.equal(calls.length, 2, `${status} はやり直す`);
    }
  });

  test("通信できなかったとき (fetch が reject) もやり直す", async () => {
    const { fetchImpl, calls } = fakeFetch([new Error("network"), okResponse]);
    const { sleep } = waits();

    const ok = await sendProgress(
      "/api/progress/books",
      { bookId: "b-1" },
      { fetchImpl, sleep, retryDelayMs: 1 },
    );

    assert.equal(ok, true);
    assert.equal(calls.length, 2);
  });

  test("keepalive は指定したときだけ付ける", async () => {
    const kept = fakeFetch([okResponse]);
    await sendProgress("/api/progress/cards", { eventId: "e-1" }, { fetchImpl: kept.fetchImpl, keepalive: true });
    assert.equal(kept.calls[0].keepalive, true, "画面を離れても送りきる");

    const plain = fakeFetch([okResponse]);
    await sendProgress("/api/progress/books", { bookId: "b-1" }, { fetchImpl: plain.fetchImpl });
    assert.equal(plain.calls[0].keepalive, false);
  });

  test("やり直しで届いた同じ本文を 2 回処理しても、数えるのは 1 回だけ", async () => {
    /* サーバ側 (`store.ts` → `state.ts`) は eventId で冪等。やり直しで
       二重に数えないことを、送った本文をそのまま通して確かめる */
    const { fetchImpl, calls } = fakeFetch([errorResponse(500), okResponse]);
    const { sleep } = waits();

    await sendProgress(
      "/api/progress/cards",
      { eventId: "11111111-1111-4111-8111-111111111111", wordId: "cat-a" },
      { fetchImpl, sleep, retryDelayMs: 1 },
    );

    const day = "2026-11-05";
    let state = emptyProgressState();
    for (const call of calls) {
      const body = JSON.parse(call.body);
      state = applyCardView(state, { ...body, day, now: "2026-11-05T00:00:00.000Z" });
    }

    assert.equal(calls.length, 2, "2 回届いている");
    assert.equal(state.days[day].cards.views, 1, "同じ eventId は 1 回だけ数える");
    assert.equal(state.cards["cat-a"].views, 1);
  });
});

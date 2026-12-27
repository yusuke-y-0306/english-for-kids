import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { register } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { after, before, describe } from "node:test";
import { pathToFileURL } from "node:url";

register("./ts-loader.mjs", pathToFileURL(import.meta.filename));

/* 相対 import の拡張子を補う loader を先に登録してから、動的 import する */
const { recordVisit, updateUserContent } = await import("../../src/lib/auth/content.ts");
const { withUserLock } = await import("../../src/lib/store/lock.ts");

/**
 * 来訪の記録と進捗の保存が重なっても取りこぼさない — issue #182
 *
 * `recordVisit()` は `withUserLock` を通っていなかった。ログインの直後
 * (来訪を記録) と画面からの進捗保存が重なると、読み → 書き の間に
 * 入った側の更新が上書きされて消える。
 *
 * 固定したい主張:
 *  1. 同じ子の来訪を並行して数えても、回数が抜けない
 *  2. 来訪の記録と進捗の保存が並行しても、両方残る
 */

const USER = "u_visit000000000001";
let dir;

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "efk-visit-"));
  /* `dataDir()` は呼ばれるたびに環境変数を読むので、ここで差し替えればよい */
  process.env.AUTH_DATA_DIR = dir;
});

after(async () => {
  delete process.env.AUTH_DATA_DIR;
  await rm(dir, { recursive: true, force: true });
});

async function readContent(userId) {
  return JSON.parse(await readFile(path.join(dir, "content", `${userId}.json`), "utf8"));
}

describe("記録の取りこぼし防止 (#182)", () => {
  test("並行した来訪 10 回ぶんが、すべて数えられる", async () => {
    const userId = `${USER}-a`;
    await Promise.all(Array.from({ length: 10 }, () => recordVisit(userId)));

    const saved = await readContent(userId);
    assert.equal(saved.visits, 10, "読み書きが直列化され、1 回も落ちない");
  });

  test("来訪の記録と進捗の保存が並行しても、両方残る", async () => {
    const userId = `${USER}-b`;
    await recordVisit(userId);

    /* 進捗の保存は `withUserLock` の中で `updateUserContent()` を呼ぶ (本番と同じ形) */
    await Promise.all([
      recordVisit(userId),
      withUserLock(userId, () =>
        updateUserContent(userId, { progress: { days: {}, cards: { "cat-a": { correct: 1 } } } }),
      ),
    ]);

    const saved = await readContent(userId);
    assert.equal(saved.visits, 2, "来訪が消えない");
    assert.deepEqual(saved.data.progress, { days: {}, cards: { "cat-a": { correct: 1 } } }, "進捗も消えない");
  });
});

import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rename, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { after, describe } from "node:test";

import {
  RENAME_ATTEMPTS,
  isTransientRenameError,
  writeFileAtomic,
} from "../../src/lib/auth/atomic-write.ts";

/**
 * tmp + rename の保存 — issue #182
 *
 * 固定したい主張:
 *  1. `rename` が EPERM / EACCES / EBUSY を返したら、短い間隔で数回やり直す
 *  2. それでも駄目なら `.tmp` を残さずに投げる (失敗のたびにゴミが溜まらない)
 *  3. EPERM 以外 (ENOENT など) はやり直さない
 *
 * Windows でしか起きない失敗なので、Linux では `rename` を差し替えて作る。
 */

const dirs = [];

after(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true });
});

async function tempFile() {
  const dir = await mkdtemp(path.join(tmpdir(), "efk-atomic-"));
  dirs.push(dir);
  return { dir, file: path.join(dir, "data.json") };
}

const eperm = () => Object.assign(new Error("EPERM: operation not permitted, rename"), { code: "EPERM" });
const codeError = (code) => Object.assign(new Error(`${code}: rename failed`), { code });

const waits = () => {
  const ms = [];
  const sleep = async (value) => {
    ms.push(value);
  };
  return { sleep, ms };
};

describe("writeFileAtomic — EPERM のやり直し (#182)", () => {
  test("ふつうは 1 回で置き換わり、.tmp は残らない", async () => {
    const { dir, file } = await tempFile();
    await writeFileAtomic(file, "{\"visits\":1}\n");

    assert.equal(await readFile(file, "utf8"), "{\"visits\":1}\n");
    assert.deepEqual(await readdir(dir), ["data.json"], ".tmp が残らない");
    assert.equal((await stat(file)).mode & 0o777, 0o600, "作るファイルは 0600");
  });

  test("rename が EPERM を返しても、やり直して保存できる", async () => {
    const { dir, file } = await tempFile();
    const errors = [eperm(), eperm()];
    let renames = 0;
    const { sleep, ms } = waits();

    await writeFileAtomic(file, "ok", {
      renameImpl: async (from, to) => {
        renames += 1;
        const next = errors.shift();
        if (next) throw next;
        await rename(from, to);
      },
      sleep,
      retryDelayMs: 5,
    });

    assert.equal(renames, 3, "EPERM 2 回のあとに 3 回目で成功");
    assert.deepEqual(ms, [5, 10], "待ち時間は回数に応じて伸びる");
    assert.equal(await readFile(file, "utf8"), "ok", "一時ファイルの中身がそのまま入る");
    assert.deepEqual(await readdir(dir), ["data.json"], "置き換えたあとに .tmp は残らない");
  });

  test("EACCES / EBUSY もやり直す", async () => {
    for (const code of ["EACCES", "EBUSY"]) {
      const { file } = await tempFile();
      let renames = 0;
      const { sleep } = waits();
      await writeFileAtomic(file, "ok", {
        renameImpl: async () => {
          renames += 1;
          if (renames === 1) throw codeError(code);
        },
        sleep,
        retryDelayMs: 1,
      });
      assert.equal(renames, 2, `${code} は 1 回やり直せば通る`);
    }
  });

  test("EPERM が続いたら RENAME_ATTEMPTS 回で諦め、.tmp を消して投げる", async () => {
    const { dir, file } = await tempFile();
    let renames = 0;
    const { sleep, ms } = waits();

    await assert.rejects(
      writeFileAtomic(file, "ok", {
        renameImpl: async () => {
          renames += 1;
          throw eperm();
        },
        sleep,
        retryDelayMs: 5,
      }),
      (error) => error.code === "EPERM",
    );

    assert.equal(renames, RENAME_ATTEMPTS, "決めた回数でやめる");
    assert.equal(ms.length, RENAME_ATTEMPTS - 1, "最後の失敗のあとは待たない");
    assert.deepEqual(await readdir(dir), [], "失敗した .tmp は残さない");
  });

  test("ENOENT などはやり直さない (.tmp は消す)", async () => {
    const { dir, file } = await tempFile();
    let renames = 0;
    const { sleep, ms } = waits();

    await assert.rejects(
      writeFileAtomic(file, "ok", {
        renameImpl: async () => {
          renames += 1;
          throw codeError("ENOENT");
        },
        sleep,
        retryDelayMs: 5,
      }),
      (error) => error.code === "ENOENT",
    );

    assert.equal(renames, 1, "やり直しても同じなので 1 回だけ");
    assert.deepEqual(ms, [], "待たない");
    assert.deepEqual(await readdir(dir), [], ".tmp を残さない");
  });

  test("やり直せる失敗かどうかの判定", () => {
    for (const code of ["EPERM", "EACCES", "EBUSY"]) {
      assert.equal(isTransientRenameError(codeError(code)), true, code);
    }
    for (const code of ["ENOENT", "EISDIR", "EXDEV"]) {
      assert.equal(isTransientRenameError(codeError(code)), false, code);
    }
    assert.equal(isTransientRenameError(new Error("code なし")), false);
    assert.equal(isTransientRenameError(undefined), false);
  });
});

describe("保存は共通の writeFileAtomic を通る (#182)", () => {
  const FILES = ["src/lib/auth/content.ts", "src/lib/auth/pool.ts"];

  for (const file of FILES) {
    test(`${file} は rename / writeFile を直接呼ばない`, async () => {
      const source = await readFile(file, "utf8");
      assert.match(source, /import \{ writeFileAtomic \} from "\.\/(atomic-write)"/);
      assert.doesNotMatch(source, /\brename\(/, "rename のやり直しは atomic-write に任せる");
      assert.doesNotMatch(source, /\bwriteFile\(/, "一時ファイルの書き出しも任せる");
    });
  }
});

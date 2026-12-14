import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { after, before, describe } from "node:test";

import { encryptSecret } from "../../src/lib/auth/crypto.ts";

/**
 * #165 以前のインストールからの移行
 *
 * 旧「おうち 共通の合言葉」しか持たないプール (親アカウント 0 人) で、
 * - 合言葉を入れずに親登録しようとすると 403
 * - 合言葉を入れれば 1 回だけ移行できる
 * - 移行後は familySecret が消え、**合言葉では もう何もできない**
 *
 * 実行: npm run build && npm run test:api
 */

const SESSION_SECRET = randomBytes(32).toString("hex");
const MASTER_KEY = randomBytes(32);
const LEGACY = "legacy-family-passphrase";
const USER_ID = "u_legacy000000000000";

let baseUrl;
let server;
let dataDir;

async function freePort() {
  const srv = createServer();
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const { port } = srv.address();
  await new Promise((resolve) => srv.close(resolve));
  return port;
}

function post(pathname, body, cookie) {
  return fetch(`${baseUrl}${pathname}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "efk-parent-migrate-"));
  const now = new Date().toISOString();
  await writeFile(
    path.join(dataDir, "users.json"),
    JSON.stringify({
      version: 1,
      updatedAt: now,
      familySecret: encryptSecret(
        JSON.stringify({ guardianPassphrase: LEGACY }),
        MASTER_KEY,
      ),
      users: [
        {
          id: USER_ID,
          displayName: "ゆうすけ",
          avatar: "🐸",
          color: "#fff",
          credentials: [],
          createdAt: now,
          updatedAt: now,
        },
      ],
    }),
  );

  const port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;
  server = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "production",
        AUTH_DATA_DIR: dataDir,
        SESSION_SECRET,
        USERPOOL_MASTER_KEY: MASTER_KEY.toString("base64"),
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  let log = "";
  server.stdout.on("data", (chunk) => (log += chunk));
  server.stderr.on("data", (chunk) => (log += chunk));

  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      const res = await fetch(`${baseUrl}/login`);
      if (res.status) break;
    } catch {
      // まだ起動中
    }
    if (Date.now() > deadline) throw new Error(`サーバが起動しませんでした:\n${log}`);
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
});

after(async () => {
  server?.kill("SIGTERM");
  await rm(dataDir, { recursive: true, force: true });
});

describe("旧インストールの移行", () => {
  test("合言葉を入れない 親登録は 403", async () => {
    const res = await post("/api/auth/parents/register", {
      email: "ouchi@example.com",
      phrase: "kite-river-42-harbor",
    });
    assert.equal(res.status, 403);
    assert.match((await res.json()).error, /おうちの 合言葉/);
  });

  test("合言葉が違えば 403", async () => {
    const res = await post("/api/auth/parents/register", {
      email: "ouchi@example.com",
      phrase: "kite-river-42-harbor",
      legacyPassphrase: "not-the-passphrase",
    });
    assert.equal(res.status, 403);
  });

  test("正しい合言葉で 移行でき、合言葉は 消える", async () => {
    const res = await post("/api/auth/parents/register", {
      email: "ouchi@example.com",
      phrase: "kite-river-42-harbor",
      legacyPassphrase: LEGACY,
    });
    assert.equal(res.status, 200);
    const cookie = (res.headers.get("set-cookie") ?? "").split(";")[0];

    const pool = JSON.parse(await readFile(path.join(dataDir, "users.json"), "utf8"));
    assert.equal(pool.familySecret, undefined, "合言葉は 破棄される");
    assert.equal(pool.parents.length, 1);
    assert.equal(pool.users[0].secret, undefined);

    /* こどもの 一覧は 親セッションで取れる */
    const children = await post("/api/auth/setup/children", {}, cookie);
    assert.equal(children.status, 200);
    assert.equal((await children.json()).users.length, 1);

    /* 合言葉では もう 何もできない */
    const legacy = await post("/api/auth/setup/children", { guardianPassphrase: LEGACY });
    assert.equal(legacy.status, 403);
  });
});

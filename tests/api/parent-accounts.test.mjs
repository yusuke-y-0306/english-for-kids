import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { after, before, describe } from "node:test";

/**
 * 親アカウント — issue #165
 *
 * - メールアドレス + 管理フレーズで登録できる
 * - 管理フレーズは 12 文字以上・2 種類以上の文字種 (弱いものは 400)
 * - **他の親と同じフレーズは登録できない** (正規化後の完全一致)
 * - 登録時に 1 回だけ リカバリーコードが返る
 * - 忘れたときは メール + リカバリーコード + 新しいフレーズで リセットできる
 * - こども・端末の とうろくは **親セッションがある時だけ** 通る
 *
 * 実行: npm run build && npm run test:api
 */

const SESSION_SECRET = randomBytes(32).toString("hex");
const MASTER_KEY = randomBytes(32).toString("base64");

const EMAIL = "ouchi@example.com";
const PHRASE = "kite-river-42-harbor";
const OTHER_EMAIL = "ouchi2@example.com";

let baseUrl;
let server;
let dataDir;
let parentCookie;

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

function cookieFrom(res) {
  return (res.headers.get("set-cookie") ?? "").split(";")[0];
}

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "efk-parent-test-"));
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
        USERPOOL_MASTER_KEY: MASTER_KEY,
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

describe("親の登録", () => {
  test("短すぎる管理フレーズは 400", async () => {
    const res = await post("/api/auth/parents/register", {
      email: EMAIL,
      phrase: "short-1",
    });
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /12/);
  });

  test("よく使われる弱い語は 400", async () => {
    const res = await post("/api/auth/parents/register", {
      email: EMAIL,
      phrase: "my-password-123456",
    });
    assert.equal(res.status, 400);
  });

  test("メールアドレスが変なら 400", async () => {
    const res = await post("/api/auth/parents/register", {
      email: "not-an-email",
      phrase: PHRASE,
    });
    assert.equal(res.status, 400);
  });

  test("登録できて、リカバリーコードが 1 回だけ返る", async () => {
    const res = await post("/api/auth/parents/register", {
      email: EMAIL,
      phrase: PHRASE,
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.parent.email, EMAIL);
    assert.match(
      body.recoveryCode,
      /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/,
      "リカバリーコードは 4 文字 × 4 グループ",
    );
    parentCookie = cookieFrom(res);
    assert.match(parentCookie, /^efk_parent=/);
  });

  test("同じメールアドレスは 409", async () => {
    const res = await post("/api/auth/parents/register", {
      email: EMAIL,
      phrase: "another-strong-9-phrase",
    });
    assert.equal(res.status, 409);
  });

  test("他の親と同じフレーズは 409 (正規化後の完全一致)", async () => {
    /* 全角にしても NFKC で同じになる = 重複として弾かれる */
    const fullWidth = PHRASE.replace(/[0-9]/g, (d) => String.fromCharCode(d.charCodeAt(0) + 0xfee0));
    const res = await post("/api/auth/parents/register", {
      email: OTHER_EMAIL,
      phrase: fullWidth,
    });
    assert.equal(res.status, 409);
    assert.match((await res.json()).error, /ほかの おうちの ひと/);
  });
});

describe("親セッション", () => {
  test("無いと こどもの 一覧は返らない", async () => {
    const res = await post("/api/auth/setup/children", {});
    assert.equal(res.status, 403);
  });

  test("あると こどもの 一覧が返る", async () => {
    const res = await post("/api/auth/setup/children", {}, parentCookie);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.users, []);
  });

  test("ログアウトすると 親セッションが消える", async () => {
    const res = await post("/api/auth/parents/logout", {}, parentCookie);
    assert.equal(res.status, 200);
    const cleared = cookieFrom(res);
    assert.equal(cleared, "efk_parent=", "空にして 期限切れにする");
  });

  test("管理フレーズが違えば ログインできない", async () => {
    const res = await post("/api/auth/parents/login", {
      email: EMAIL,
      phrase: "wrong-phrase-1234",
    });
    assert.equal(res.status, 403);
  });

  test("正しい メール + フレーズで ログインできる", async () => {
    /* 直前の失敗で throttle が効くので、別の IP ではなく 1 回だけ試す */
    const res = await post("/api/auth/parents/login", {
      email: EMAIL,
      phrase: PHRASE,
    });
    assert.equal(res.status, 200);
    parentCookie = cookieFrom(res);
    assert.match(parentCookie, /^efk_parent=/);
  });
});

describe("リカバリーコードでのリセット", () => {
  test("コードが違えば 403", async () => {
    const res = await post("/api/auth/parents/reset", {
      email: EMAIL,
      recoveryCode: "AAAA-BBBB-CCCC-DDDD",
      newPhrase: "fresh-phrase-77-kite",
    });
    assert.equal(res.status, 403);
  });

  test("正しいコードで フレーズを 再設定できる (新しいコードが出る)", async () => {
    /* 最初の登録時に発行されたコードは テスト内で保持していないので、
       サーバー上の CLI と同じ経路 (親の再発行) を使わずに、
       登録 → リセット を 1 つの流れで確かめる */
    const registered = await post("/api/auth/parents/register", {
      email: "second@example.com",
      phrase: "reset-target-88-meadow",
    });
    assert.equal(registered.status, 200);
    const { recoveryCode } = await registered.json();

    const res = await post("/api/auth/parents/reset", {
      email: "second@example.com",
      recoveryCode,
      newPhrase: "after-reset-19-forest",
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.match(body.recoveryCode, /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$/);
    assert.notEqual(body.recoveryCode, recoveryCode, "コードは毎回 作り直す");

    /* 古いコードは 失効している */
    const reuse = await post("/api/auth/parents/reset", {
      email: "second@example.com",
      recoveryCode,
      newPhrase: "third-phrase-55-river",
    });
    assert.equal(reuse.status, 403);

    /* 新しいフレーズで ログインできる */
    const login = await post("/api/auth/parents/login", {
      email: "second@example.com",
      phrase: "after-reset-19-forest",
    });
    assert.equal(login.status, 200);

    /* 古いフレーズでは ログインできない */
    const old = await post("/api/auth/parents/login", {
      email: "second@example.com",
      phrase: "reset-target-88-meadow",
    });
    assert.equal(old.status, 403);
  });
});

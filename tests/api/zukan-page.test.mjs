import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { after, before, describe } from "node:test";

/**
 * ずかん — issue #92
 *
 * 固定したい主張:
 *  1. 未ログインなら `/zukan` は `/login` へ 307（default-deny のまま）
 *  2. 学習のある子には、集めた数・シール・棚が出る（数字は進捗と同じ `zukanOf()`）
 *  3. 発音だけで⭐になった語も図鑑に数える（#92 の決定）
 *  4. 絵がまだ無いカテゴリのページは **404**（絵の無いタイルを出さない）
 *  5. 制覇するとシールが入り、見開きに「ぜんぶ おぼえた」が出る
 *  6. 見開きは全 8 語を出し、まだの語は「ひみつ」（答えを文字で出さない）
 *
 * 実行: npm run build && npm run test:api
 */

const SESSION_SECRET = randomBytes(32).toString("hex");
const USER_A = "u_zukan00000000000";
const USER_EMPTY = "u_zukanempty000000";
const USER_SEAL = "u_zukanseal0000000";

let baseUrl;
let server;
let dataDir;
let contentDir;

function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", SESSION_SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function sessionCookie(uid) {
  const now = Math.floor(Date.now() / 1000);
  return signToken({ uid, iat: now - 60, exp: now + 3600, tv: 0, dv: 0 });
}

async function freePort() {
  const srv = createServer();
  await new Promise((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const { port } = srv.address();
  await new Promise((resolve) => srv.close(resolve));
  return port;
}

/** React は隣り合うテキストノードの間に `<!-- -->` を挟む */
function stripRscMarkers(html) {
  return html.replaceAll("<!-- -->", "");
}

async function fetchPage(pathname, { cookie, redirect = "manual" } = {}) {
  return fetch(`${baseUrl}${pathname}`, {
    redirect,
    headers: {
      accept: "text/html",
      ...(cookie ? { cookie: `efk_session=${cookie}` } : {}),
    },
  });
}

async function pageHtml(pathname, cookie) {
  const res = await fetchPage(pathname, { cookie });
  assert.equal(res.status, 200);
  return stripRscMarkers(await res.text());
}

/** 8 語すべておぼえた状態の words を作る */
function allAnimalsMastered() {
  return Object.fromEntries(
    ["dog", "cat", "bird", "fish", "lion", "elephant", "rabbit", "bear"].map((slug) => [
      `animals/${slug}`,
      { correct: 3, wrong: 0, lastAt: "2026-11-09T00:00:00.000Z" },
    ]),
  );
}

function userContent(uid, data) {
  return JSON.stringify({
    userId: uid,
    visits: 3,
    data,
  });
}

const BASE_PROGRESS = {
  version: 1,
  days: {},
  words: {},
  quizRoundIds: [],
  longestStreak: 0,
  lastStudyAt: null,
  updatedAt: "2026-11-09T00:00:00.000Z",
};

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "efk-zukan-test-"));
  contentDir = path.join(dataDir, "content");
  await mkdir(contentDir, { recursive: true });

  await writeFile(
    path.join(dataDir, "users.json"),
    JSON.stringify({
      version: 1,
      updatedAt: new Date().toISOString(),
      users: [USER_A, USER_EMPTY, USER_SEAL].map((id) => ({
        id,
        displayName: id,
        avatar: "fox",
        color: "#7dd3fc",
        credentials: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })),
    }),
  );

  /* dog = クイズ 3 回正解 / fish = 発音だけ（2 回トライして ok） */
  await writeFile(
    path.join(contentDir, `${USER_A}.json`),
    userContent(USER_A, {
      progress: {
        ...BASE_PROGRESS,
        words: { "animals/dog": { correct: 3, wrong: 0, lastAt: "2026-11-09T00:00:00.000Z" } },
      },
      pronunciation: {
        version: 1,
        totalAttempts: 2,
        lastAttemptAt: "2026-11-09T00:00:00.000Z",
        byWord: {
          "animals/fish": { score: "ok", attempts: 2, updatedAt: "2026-11-09T00:00:00.000Z" },
        },
      },
    }),
  );

  /* 何もしていない子 */
  await writeFile(
    path.join(contentDir, `${USER_EMPTY}.json`),
    userContent(USER_EMPTY, { progress: { ...BASE_PROGRESS } }),
  );

  /* どうぶつを制覇した子 */
  await writeFile(
    path.join(contentDir, `${USER_SEAL}.json`),
    userContent(USER_SEAL, {
      progress: { ...BASE_PROGRESS, words: allAnimalsMastered() },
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
        USERPOOL_MASTER_KEY: randomBytes(32).toString("base64"),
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
      await fetch(`${baseUrl}/api/auth/me`);
      break;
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

describe("未ログイン", () => {
  test("/zukan は 307 で /login へ送る (default-deny)", async () => {
    const res = await fetchPage("/zukan");
    assert.equal(res.status, 307);
    assert.ok((res.headers.get("location") ?? "").endsWith("/login"));
  });

  test("/zukan/animals も 307 で /login へ送る", async () => {
    const res = await fetchPage("/zukan/animals");
    assert.equal(res.status, 307);
  });
});

describe("ずかんの本棚", () => {
  test("集めた数・シール・棚が出る", async () => {
    const html = await pageHtml("/zukan", sessionCookie(USER_A));

    assert.match(html, /ずかん/);
    assert.match(html, /あつめた ことば 2 \/ 8/);
    assert.match(html, /シール 0 \/ 1/);
    assert.match(html, /動物/);
    assert.match(html, /2 \/ 8 こ おぼえた/);
    /* 棚から見開きへ行ける */
    assert.match(html, /href="\/zukan\/animals"/);
  });

  test("発音だけで⭐になった語も数える (#92)", async () => {
    const html = await pageHtml("/zukan", sessionCookie(USER_A));
    /* 見開きに出す 8 語のうち 2 語（dog と fish）が おぼえた */
    const detail = await pageHtml("/zukan/animals", sessionCookie(USER_A));
    assert.match(detail, /2 \/ 8 こ おぼえた/);
    assert.match(html, /あつめた ことば 2 \/ 8/);
  });

  test("何もしていない子でも、はじめの いっぽ が出る (エラーにしない)", async () => {
    const html = await pageHtml("/zukan", sessionCookie(USER_EMPTY));
    assert.match(html, /まだ 0 こ だよ/);
    assert.match(html, /href="\/quiz"/);
    assert.match(html, /href="\/flashcards"/);
    assert.match(html, /あつめた ことば 0 \/ 8/);
  });

  test("まだ絵が無いカテゴリは棚に出さない (「これから」に並べる)", async () => {
    const html = await pageHtml("/zukan", sessionCookie(USER_A));
    assert.match(html, /これから ふえる ずかん/);
    /* たべものの棚（見開きへのリンク）は無い */
    assert.doesNotMatch(html, /href="\/zukan\/food"/);
  });

  test("シールちょうは全 16 棚ぶん並ぶ", async () => {
    const html = await pageHtml("/zukan", sessionCookie(USER_A));
    assert.match(html, /ぜんぶで 16 まい/);
  });
});

describe("見開き", () => {
  test("8 語ぶんのタイルが出る", async () => {
    const html = await pageHtml("/zukan/animals", sessionCookie(USER_A));
    for (const slug of ["dog", "cat", "bird", "fish", "lion", "elephant", "rabbit", "bear"]) {
      assert.match(html, new RegExp(`src="/art/words/animals/${slug}\\.svg"`), slug);
    }
  });

  test("まだの語は文字を出さない (「ひみつ」)", async () => {
    const html = await pageHtml("/zukan/animals", sessionCookie(USER_EMPTY));
    /* 未習得の語は aria-label が「まだ ひみつ」で、英語の綴りは出さない */
    assert.match(html, /aria-label="dog まだ ひみつ"/);
    assert.doesNotMatch(html, /aria-label="dog おぼえた"/);
  });

  test("絵がまだ無いカテゴリのページは 404", async () => {
    const res = await fetchPage("/zukan/food", { cookie: sessionCookie(USER_A) });
    assert.equal(res.status, 404);
  });

  test("存在しないカテゴリも 404", async () => {
    const res = await fetchPage("/zukan/unknown", { cookie: sessionCookie(USER_A) });
    assert.equal(res.status, 404);
  });

  test("制覇するとスタンプが出る", async () => {
    const html = await pageHtml("/zukan/animals", sessionCookie(USER_SEAL));
    assert.match(html, /ぜんぶ おぼえた！/);
    assert.match(html, /シールを 1 まい ゲット/);
  });

  test("制覇すると本棚のシールも 1 / 1 になる", async () => {
    const html = await pageHtml("/zukan", sessionCookie(USER_SEAL));
    assert.match(html, /シール 1 \/ 1/);
    assert.match(html, /8 \/ 8 こ おぼえた/);
    assert.match(html, /シール ゲット！/);
  });
});

describe("ホームからの導線", () => {
  test("メニューに ずかん がある (#92)", async () => {
    const html = await pageHtml("/", sessionCookie(USER_A));
    assert.match(html, /href="\/zukan"/);
    assert.match(html, /ずかん/);
  });
});

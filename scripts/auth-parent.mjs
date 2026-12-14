#!/usr/bin/env node
/**
 * 親アカウントの管理 (issue #165) — サーバー上での復旧用。
 *
 *   npm run auth:parent -- list
 *   npm run auth:parent -- reset <email> ["あたらしい 管理フレーズ"]
 *   npm run auth:parent -- recovery <email>
 *
 * - `reset`    : 管理フレーズを 決め直す。フレーズを 省略すると 強い フレーズを 生成する。
 *                リカバリーコードも 新しく 発行して 表示する (古いコードは失効)。
 * - `recovery` : リカバリーコードだけ 再発行する (管理フレーズは そのまま)。
 *
 * メール送信の インフラが 無いため、コードも フレーズも 失った場合の 最後の
 * 手段が これ。サーバーに触れる人 (= おうちの ひと) だけが 実行できる前提。
 *
 * 本番 (systemd) では `~/.config/english-for-kids/auth.env` から
 * AUTH_DATA_DIR / USERPOOL_MASTER_KEY / SESSION_SECRET を読む。
 */
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { randomInt } from "node:crypto";

import {
  issueRecoveryCode,
  listParents,
  ParentError,
  setParentPhraseByEmail,
} from "../src/lib/auth/parents.ts";

const ENV_FILE = path.join(homedir(), ".config", "english-for-kids", "auth.env");

/** 本番の EnvironmentFile を読む (既に環境変数がある場合は触らない) */
async function loadEnvFile() {
  let raw;
  try {
    raw = await readFile(ENV_FILE, "utf8");
  } catch {
    return;
  }
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    if (process.env[key] !== undefined) continue;
    process.env[key] = trimmed.slice(eq + 1).trim();
  }
}

/** 打ち間違いしにくい 単語リスト (ローマ字) */
const WORDS = [
  "amber", "bamboo", "candle", "dolphin", "ember", "forest", "ginger", "harbor",
  "island", "jungle", "kettle", "ladder", "meadow", "nutmeg", "orbit", "pepper",
  "quartz", "river", "saddle", "timber", "umbrella", "velvet", "walnut", "yarrow",
  "zebra", "anchor", "breeze", "copper", "dune", "falcon", "glacier", "hollow",
];

/** 12 文字以上・2 種類以上の文字種を満たす フレーズを 生成する */
function generatePhrase() {
  const pick = () => WORDS[randomInt(WORDS.length)];
  const number = String(randomInt(10, 100));
  return `${pick()}-${pick()}-${pick()}-${number}`;
}

function usage() {
  console.error(
    [
      "つかいかた:",
      "  npm run auth:parent -- list",
      '  npm run auth:parent -- reset <email> ["あたらしい 管理フレーズ"]',
      "  npm run auth:parent -- recovery <email>",
    ].join("\n"),
  );
}

await loadEnvFile();

const [command, email, ...rest] = process.argv.slice(2);

try {
  if (command === "list") {
    const parents = await listParents();
    if (parents.length === 0) {
      console.log("親アカウントは まだ ありません。");
      process.exit(0);
    }
    for (const parent of parents) {
      console.log(
        [
          `- ${parent.email}`,
          `id=${parent.id}`,
          `リカバリー=${parent.hasRecovery ? "あり" : "なし"}`,
          `最終ログイン=${parent.lastUsedAt ?? "-"}`,
        ].join("  "),
      );
    }
  } else if (command === "reset") {
    if (!email) {
      usage();
      process.exit(1);
    }
    const given = rest.join(" ").trim();
    const nextPhrase = given === "" ? generatePhrase() : given;
    const { parent, recoveryCode } = await setParentPhraseByEmail(email, nextPhrase);
    console.log(`管理フレーズを 更新しました: ${parent.email}`);
    if (given === "") {
      console.log("");
      console.log(`  あたらしい 管理フレーズ: ${nextPhrase}`);
      console.log("  ↑ この画面を とじると 二度と 表示されません。メモしてください。");
    }
    console.log("");
    console.log(`  あたらしい リカバリーコード: ${recoveryCode}`);
    console.log("  ↑ 同じく 1 回だけの 表示です。");
  } else if (command === "recovery") {
    if (!email) {
      usage();
      process.exit(1);
    }
    const { parent, recoveryCode } = await issueRecoveryCode(email);
    console.log(`${parent.email} の リカバリーコードを 再発行しました。`);
    console.log("");
    console.log(`  ${recoveryCode}`);
    console.log("");
    console.log("これまでの コードは 失効しました。");
  } else {
    usage();
    process.exit(1);
  }
} catch (error) {
  if (error instanceof ParentError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}

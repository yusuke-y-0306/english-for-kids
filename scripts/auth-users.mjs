#!/usr/bin/env node
/**
 * ユーザープールの中身を確認する (読み取り専用)。
 *
 *   npm run auth:users
 *
 * 秘密・公開鍵そのものは表示しない (存在と件数だけ)。
 */

import { readFile } from "node:fs/promises";
import path from "node:path";

const dataDir = process.env.AUTH_DATA_DIR
  ? path.resolve(process.env.AUTH_DATA_DIR)
  : path.resolve(process.cwd(), "data");
const file = path.join(dataDir, "users.json");

try {
  const raw = await readFile(file, "utf8");
  const pool = JSON.parse(raw);
  const users = Array.isArray(pool.users) ? pool.users : [];
  console.log(`ユーザープール: ${file}`);
  console.log(`最終更新: ${pool.updatedAt ?? "-"}`);
  console.log(`ユーザー数: ${users.length}`);
  const parents = Array.isArray(pool.parents) ? pool.parents : [];
  console.log(`親アカウント数: ${parents.length}`);
  for (const parent of parents) {
    console.log(
      [
        `  - ${parent.email}`,
        `id=${parent.id}`,
        `リカバリー=${parent.recoveryHash ? "あり" : "なし"}`,
        `最終ログイン=${parent.lastUsedAt ?? "-"}`,
      ].join("  "),
    );
  }
  if (pool.familySecret || users.some((user) => user.secret)) {
    console.log(
      "旧「おうち 共通の 合言葉」が 残っています (最初の 親登録で 移行できます)\n",
    );
  } else {
    console.log("");
  }
  for (const user of users) {
    const credentials = Array.isArray(user.credentials) ? user.credentials : [];
    console.log(
      [
        `- ${user.avatar ?? "?"} ${user.displayName}`,
        `id=${user.id}`,
        `端末=${credentials.length}`,
        `作成=${user.createdAt ?? "-"}`,
      ].join("  "),
    );
  }
} catch (error) {
  if (error.code === "ENOENT") {
    console.log(`ユーザープールはまだ空です (${file})`);
    process.exit(0);
  }
  throw error;
}

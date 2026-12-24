#!/usr/bin/env node
/**
 * ミッションの E2E カバレッジを測る — issue #185
 *
 * ソースマップ付きでビルドし直してから、ミッションの E2E を流し、
 * `src/components/missions` と `src/lib/missions` の行カバレッジが 80% 未満なら失敗する。
 * Windows でも動くように、npm / npx は使わず node で直接呼ぶ。
 */
import { spawnSync } from "node:child_process";
import { readFile, rm } from "node:fs/promises";
import { coverageReport } from "./coverage-report.mjs";

const THRESHOLD = 80;
const env = { ...process.env, E2E_COVERAGE: "1" };
const run = (...args) => {
  const result = spawnSync(process.execPath, args, { stdio: "inherit", env });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

await rm(".e2e/coverage-missions", { recursive: true, force: true });
run("scripts/asr-engine.mjs");
run("node_modules/next/dist/bin/next", "build");
run("scripts/e2e/prepare.mjs");
run("node_modules/@playwright/test/cli.js", "test", "tests/e2e/missions");

await coverageReport().generate();
const { total } = JSON.parse(await readFile(".e2e/coverage-missions/coverage-summary.json", "utf8"));
console.log(`ミッションの E2E 行カバレッジ: ${total.lines.pct}% (下限 ${THRESHOLD}%)`);
process.exit(total.lines.pct >= THRESHOLD ? 0 : 1);

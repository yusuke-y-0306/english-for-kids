#!/usr/bin/env node
/**
 * ミッションの検証 — issue #177
 *
 * 1. 本文のスキーマ (`buildMissions()` = ビルドと同じ規則)
 * 2. 絵・単語の音声・セリフの音声・バディの音声が、public にそろっていること
 * 3. 音声 manifest（読み上げた文）が本文と一致していること
 * 4. `src/lib/missions/missions.ts` のレジストリと `content/missions/` の一致
 *
 * 使い方: npm run missions:check
 */

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import { MAX_TOUCH_TALK_PAGE_AUDIO_BYTES } from "../src/lib/audio/book-assets.ts";
import { BUDDY_LINE_IDS } from "../src/lib/missions/mission.ts";
import { missionSources, missions } from "../src/lib/missions/missions.ts";

const DIRECTORY = path.join("content", "missions");
const MANIFEST = path.join(DIRECTORY, "_audio.json");

const problems = [];
const report = (message) => problems.push(message);

async function fileSize(publicPath) {
  const info = await stat(path.join("public", publicPath)).catch(() => null);
  return info ? info.size : 0;
}

async function checkRegistry() {
  const onDisk = (await readdir(DIRECTORY))
    .filter((name) => name.endsWith(".ts") && !name.startsWith("_"))
    .map((name) => `content/missions/${name}`)
    .sort();
  const registered = missionSources.map((source) => source.path).sort();
  if (JSON.stringify(onDisk) !== JSON.stringify(registered)) {
    report(
      `registry とディレクトリが一致しません\n  ディレクトリ: ${onDisk.join(", ")}\n  registry: ${registered.join(", ")}`,
    );
  }
}

async function checkAssets(manifest) {
  for (const mission of missions) {
    for (const item of mission.items) {
      if ((await fileSize(item.imageUrl)) === 0) report(`${mission.id}: ${item.imageUrl} がありません`);
      if ((await fileSize(item.wordAudioUrl)) === 0) {
        report(`${mission.id}: ${item.wordAudioUrl} がありません`);
      }
    }

    /* ゲーム画面の絵 (scripts/cutout-art.mjs の出力) */
    /* 表情違いは全ミッション共通 (otukai)。背景と料理はミッションごと */
    const art = [
      mission.backgroundUrl,
      mission.coverUrl,
      ...(mission.dish ? [mission.dish.potUrl, mission.dish.resultUrl] : []),
      ...mission.steps.flatMap((step) => [step.wearUrl, step.place?.furnitureUrl].filter(Boolean)),
      ...["bear", "bunny"].flatMap((who) => [
        `/missions/otukai/${who}-happy.webp`,
        `/missions/otukai/${who}-sad.webp`,
      ]),
    ];
    for (const src of art) {
      if ((await fileSize(src)) === 0) report(`${mission.id}: ${src} がありません`);
    }

    const recorded = manifest.missions?.[mission.id];
    if (!recorded) {
      report(`${mission.id}: ${MANIFEST} に記録がありません（npm run missions:generate）`);
      continue;
    }

    const wanted = [
      ...mission.items
        .filter((item) => item.wordAudioUrl.startsWith("/audio/missions/"))
        .map((item) => ({ group: "words", key: item.id, text: item.word, src: item.wordAudioUrl })),
      ...mission.steps.map((step) => ({
        group: "steps",
        key: step.id,
        text: step.english.trim(),
        src: step.audioUrl,
      })),
      ...BUDDY_LINE_IDS.map((line) => ({
        group: "buddy",
        key: line,
        text: mission.buddy[line].text.trim(),
        src: mission.buddy[line].audioUrl,
      })),
    ];
    for (const entry of wanted) {
      const saved = recorded[entry.group]?.[entry.key];
      const label = `${mission.id} ${entry.group}/${entry.key}`;
      if (!saved) {
        report(`${label}: 音声の記録がありません`);
        continue;
      }
      if (saved.text !== entry.text) {
        report(`${label}: 本文を直したのに音声が古いままです (npm run missions:generate -- --force)`);
      }
      if (saved.src !== entry.src) report(`${label}: 記録の src が本文と違います`);
      const size = await fileSize(entry.src);
      if (size === 0) report(`${label}: ${entry.src} がありません`);
      else if (size > MAX_TOUCH_TALK_PAGE_AUDIO_BYTES) report(`${label}: 音声が大きすぎます (${size} bytes)`);
    }
  }
}

async function main() {
  await checkRegistry();
  let manifest = { missions: {} };
  try {
    manifest = JSON.parse(await readFile(MANIFEST, "utf8"));
  } catch {
    report(`${MANIFEST} を読めません（npm run missions:generate）`);
  }
  await checkAssets(manifest);

  if (problems.length > 0) {
    console.error(`ミッションの検証に失敗 (${problems.length} 件):`);
    for (const problem of problems) console.error(`- ${problem}`);
    process.exit(1);
  }
  console.log(`ミッション: ${missions.length} 件 OK`);
}

main().catch((error) => {
  console.error(`ミッションの検証に失敗しました: ${error.message}`);
  process.exit(1);
});

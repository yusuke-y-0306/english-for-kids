#!/usr/bin/env node
/**
 * ミッションの音声を生成する — issue #177
 *
 * 2 種類の音声を作る:
 *  - お客さんのセリフ: `steps[].english` を英語の声で 1 本ずつ
 *  - バディの一言: `buddy.<line>.text` を日本語の声で 1 本ずつ
 *  - 単語: `wordAudioUrl` がそのミッションの /audio/missions/<id>/ の品物だけ（ほかから借りる音声は作らない）
 *
 * TTS は絵本と同じ実装 (`scripts/chant-tts.py` = edge-tts)。読み上げた文は
 * `content/missions/_audio.json` に残すので、本文を直して音声を作り直し忘れると
 * `npm run missions:check` が落ちる。
 *
 * 使い方:
 *   npm run missions:generate              # 足りないものだけ
 *   npm run missions:generate -- --force   # 全部作り直す
 *   npm run missions:generate -- --dry-run # 何を作るかだけ表示
 *
 * 環境変数: `EDGE_TTS_PYTHON` (既定 `python3`)
 */

import { spawn } from "node:child_process";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { MAX_TOUCH_TALK_PAGE_AUDIO_BYTES } from "../src/lib/audio/book-assets.ts";
import { BUDDY_LINE_IDS } from "../src/lib/missions/mission.ts";
import { missions } from "../src/lib/missions/missions.ts";

/** 読み上げた文の記録。`_` 始まりなので本文としては読み込まれない */
const MANIFEST = path.join("content", "missions", "_audio.json");

/** お客さん（英語）。絵本の読み聞かせと同じ声で、少しゆっくり */
export const EN_VOICE = { voice: "en-US-JennyNeural", rate: "-15%", pitch: "+15Hz" };
/** バディ（日本語）。やさしく、明るく */
export const JA_VOICE = { voice: "ja-JP-NanamiNeural", rate: "-5%", pitch: "+10Hz" };

function parseArgs(argv) {
  const options = { force: false, dryRun: false };
  for (const arg of argv) {
    if (arg === "--force") options.force = true;
    else if (arg === "--dry-run") options.dryRun = true;
    else throw new Error(`unknown option: ${arg}`);
  }
  return options;
}

async function readManifest() {
  try {
    const data = JSON.parse(await readFile(MANIFEST, "utf8"));
    if (data && typeof data.missions === "object" && data.missions !== null) return data;
  } catch {
    /* 無ければ作り直す */
  }
  return { en: EN_VOICE, ja: JA_VOICE, missions: {} };
}

function exists(file) {
  return stat(file).then(
    (info) => info.size > 0,
    () => false,
  );
}

function runPython({ python, jobsFile, outFile }) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      python,
      [path.join("scripts", "chant-tts.py"), "--jobs", jobsFile, "--out", outFile],
      { stdio: ["ignore", "inherit", "inherit"] },
    );
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`TTS が失敗しました (exit ${code})`));
    });
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const python = process.env.EDGE_TTS_PYTHON ?? "python3";
  const manifest = await readManifest();

  /** @type {{ mission: string, group: "steps"|"buddy", key: string, text: string, src: string, tts: typeof EN_VOICE }[]} */
  const jobs = [];
  const next = { en: EN_VOICE, ja: JA_VOICE, missions: {} };

  for (const mission of missions) {
    const entries = { words: {}, steps: {}, buddy: {} };
    const wanted = [
      ...mission.items
        .filter((item) => item.wordAudioUrl.startsWith(`/audio/missions/${mission.id}/`))
        .map((item) => ({
          group: "words",
          key: item.id,
          text: item.word,
          src: item.wordAudioUrl,
          tts: EN_VOICE,
        })),
      ...mission.steps.map((step) => ({
        group: "steps",
        key: step.id,
        text: step.english.trim(),
        src: step.audioUrl,
        tts: EN_VOICE,
      })),
      ...BUDDY_LINE_IDS.map((line) => ({
        group: "buddy",
        key: line,
        text: mission.buddy[line].text.trim(),
        src: mission.buddy[line].audioUrl,
        tts: JA_VOICE,
      })),
    ];
    for (const item of wanted) {
      const cached = manifest.missions?.[mission.id]?.[item.group]?.[item.key];
      const canReuse =
        !options.force &&
        cached &&
        cached.text === item.text &&
        cached.src === item.src &&
        (await exists(path.join("public", cached.src)));
      if (canReuse) {
        entries[item.group][item.key] = cached;
      } else {
        jobs.push({ mission: mission.id, ...item });
        entries[item.group][item.key] = null;
      }
    }
    next.missions[mission.id] = entries;
  }

  if (options.dryRun) {
    console.log(`生成する音声: ${jobs.length}`);
    for (const job of jobs) console.log(`  [${job.group}] ${job.mission} ${job.key}: ${job.text}`);
    return;
  }

  if (jobs.length > 0) {
    const jobsFile = path.join(tmpdir(), `efk-ms-jobs-${process.pid}.json`);
    const outFile = path.join(tmpdir(), `efk-ms-out-${process.pid}.json`);
    const payload = jobs.map((job) => ({
      text: job.text,
      voice: job.tts.voice,
      rate: job.tts.rate,
      pitch: job.tts.pitch,
      out: `public${job.src}`,
    }));
    await writeFile(jobsFile, JSON.stringify(payload), "utf8");
    await runPython({ python, jobsFile, outFile });
    const results = JSON.parse(await readFile(outFile, "utf8"));
    if (results.length !== jobs.length) {
      throw new Error(`TTS の結果数が合いません (${results.length} / ${jobs.length})`);
    }
    for (const [i, job] of jobs.entries()) {
      const result = results[i];
      if (!result.ok) throw new Error(`${job.mission} ${job.key}: ${result.error}`);
      const info = await stat(path.join("public", job.src));
      if (info.size > MAX_TOUCH_TALK_PAGE_AUDIO_BYTES) {
        throw new Error(`${job.mission} ${job.key}: 音声が大きすぎます (${info.size} bytes)`);
      }
      next.missions[job.mission][job.group][job.key] = {
        src: job.src,
        durationMs: result.durationMs,
        text: job.text,
      };
    }
  }

  /* 未生成が残っていないか（既存ファイルも含めて確認） */
  for (const mission of missions) {
    for (const group of ["words", "steps", "buddy"]) {
      for (const [key, entry] of Object.entries(next.missions[mission.id][group])) {
        if (!entry) throw new Error(`${mission.id} ${key}: 音声情報がありません`);
        if (!(await exists(path.join("public", entry.src)))) {
          throw new Error(`${mission.id} ${key}: ${entry.src} がありません`);
        }
      }
    }
  }

  await mkdir(path.dirname(MANIFEST), { recursive: true });
  await writeFile(MANIFEST, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  console.log(`ミッション音声: ${jobs.length} 本生成 / ${MANIFEST} を更新しました`);
}

main().catch((error) => {
  console.error(`ミッション音声の生成に失敗しました: ${error.message}`);
  process.exit(1);
});

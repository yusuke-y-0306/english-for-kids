#!/usr/bin/env node
/**
 * チャンツ音声の生成 — issue #89
 *
 * `content/chants/*.json` の各行を、ふつう / ゆっくり の 2 速度で mp3 にし、
 * `public/audio/chants/<id>/<行番号>-<速度>.mp3` へ置く。あわせて
 * `content/chants/_audio.json` (音声パス・語タイミング) を書き出す。
 *
 * タイミングは edge-tts の WordBoundary をそのまま使う (推測しない)。
 * 生成時に「歌詞の語数・語順」と突き合わせ、ずれたら **その場で落とす**。
 *
 * 準備: `pip install edge-tts` (+ 環境によって `PYTHONPATH`)
 *
 * 使い方:
 *   npm run chants:generate              # 足りない行だけ
 *   npm run chants:generate -- --force   # 全部作り直す
 *   npm run chants:generate -- --dry-run # 何を作るかだけ表示
 *
 * 環境変数: `EDGE_TTS_PYTHON` (既定 `python3`)
 */

import { spawn } from "node:child_process";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  CHANT_SPEEDS,
  MAX_CHANT_LINE_AUDIO_BYTES,
  MAX_TOTAL_CHANT_AUDIO_BYTES,
  chantAudioFile,
  chantAudioPath,
} from "../src/lib/audio/chant-assets.ts";
import { normalizeWord, tokenizeLine } from "../src/lib/chants/karaoke.ts";

const DIRECTORY = path.join("content", "chants");
const MANIFEST = path.join(DIRECTORY, "_audio.json");
const DEFAULT_VOICE = "en-US-JennyNeural";
/** 単語音声と同じ「ふつう」と、チャンツ用にさらに落とした「ゆっくり」 */
const RATES = { normal: "-10%", slow: "-30%" };

function parseArgs(argv) {
  const options = { force: false, dryRun: false, voice: DEFAULT_VOICE };
  for (const arg of argv) {
    if (arg === "--force") options.force = true;
    else if (arg === "--dry-run") options.dryRun = true;
    else if (arg.startsWith("--voice=")) options.voice = arg.slice("--voice=".length);
    else throw new Error(`unknown option: ${arg}`);
  }
  return options;
}

async function readChants() {
  const names = (await readdir(DIRECTORY))
    .filter((name) => name.endsWith(".json") && !name.startsWith("_"))
    .sort();
  const chants = [];
  for (const name of names) {
    const file = path.join(DIRECTORY, name);
    const data = JSON.parse(await readFile(file, "utf8"));
    if (!Array.isArray(data.lines)) {
      throw new Error(`${file}: lines がありません`);
    }
    chants.push({ file, id: data.id, lines: data.lines });
  }
  return chants;
}

async function readManifest() {
  try {
    const data = JSON.parse(await readFile(MANIFEST, "utf8"));
    if (data && typeof data.chants === "object" && data.chants !== null) return data;
  } catch {
    /* 無ければ作り直す */
  }
  return { voice: DEFAULT_VOICE, rates: RATES, chants: {} };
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
      { stdio: ["ignore", "ignore", "inherit"] },
    );
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`chant-tts.py が失敗しました (exit ${code})`));
    });
  });
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const python = process.env.EDGE_TTS_PYTHON ?? "python3";
  const chants = await readChants();
  const previous = await readManifest();

  /** 既存 manifest を引き継ぐ (--force でなければ再利用する) */
  const manifest = {
    voice: options.voice,
    rates: { ...RATES },
    chants: {},
  };

  const jobs = [];
  const jobMeta = [];
  let reused = 0;

  for (const chant of chants) {
    const lines = [];
    for (let index = 0; index < chant.lines.length; index += 1) {
      const line = chant.lines[index];
      const tokens = tokenizeLine(String(line?.en ?? ""));
      if (tokens.length === 0) {
        throw new Error(`${chant.file}: lines[${index}] に英単語がありません`);
      }

      const entry = {};
      for (const speed of CHANT_SPEEDS) {
        const file = chantAudioFile(chant.id, index + 1, speed);
        const src = chantAudioPath(chant.id, index + 1, speed);
        const cached = previous.chants?.[chant.id]?.lines?.[index]?.[speed];
        const canReuse =
          !options.force &&
          cached &&
          cached.src === src &&
          Array.isArray(cached.words) &&
          cached.words.length === tokens.length &&
          (await exists(file));

        if (canReuse) {
          entry[speed] = cached;
          reused += 1;
          continue;
        }

        jobs.push({ text: line.en, voice: options.voice, rate: RATES[speed], out: file });
        jobMeta.push({ chantId: chant.id, lineIndex: index, speed, file, src, tokens });
        entry[speed] = null;
      }
      lines.push(entry);
    }
    manifest.chants[chant.id] = { lines };
  }

  console.log(
    `chants: ${chants.length} / lines: ${chants.reduce((total, chant) => total + chant.lines.length, 0)} / jobs: ${jobs.length} / reused: ${reused}`,
  );

  if (options.dryRun) {
    for (const job of jobs) console.log(`  - ${job.out}`);
    console.log("dry-run: 何も書きませんでした");
    return;
  }

  if (jobs.length > 0) {
    await mkdir(path.join(tmpdir(), "efk-chants"), { recursive: true });
    const jobsFile = path.join(tmpdir(), "efk-chants", "jobs.json");
    const outFile = path.join(tmpdir(), "efk-chants", "results.json");
    await writeFile(jobsFile, JSON.stringify(jobs));
    await rm(outFile, { force: true });
    await runPython({ python, jobsFile, outFile });

    const results = JSON.parse(await readFile(outFile, "utf8"));
    if (results.length !== jobs.length) {
      throw new Error(`結果の数が合いません (${results.length} / ${jobs.length})`);
    }

    for (let index = 0; index < results.length; index += 1) {
      const result = results[index];
      const meta = jobMeta[index];
      if (!result.ok) {
        throw new Error(`${meta.file}: ${result.error}`);
      }

      /* 歌詞とタイミングの語数・語順をここで固定する (画面のハイライトがずれる前に) */
      if (result.words.length !== meta.tokens.length) {
        throw new Error(
          `${meta.file}: 語数が歌詞と違います (歌詞 ${meta.tokens.length} / 音声 ${result.words.length})`,
        );
      }
      result.words.forEach((word, wordIndex) => {
        const expected = normalizeWord(meta.tokens[wordIndex]);
        if (normalizeWord(word.w) !== expected) {
          throw new Error(
            `${meta.file}: 語が歌詞と違います ("${word.w}" / 期待 "${meta.tokens[wordIndex]}")`,
          );
        }
      });

      const size = (await stat(meta.file)).size;
      if (size > MAX_CHANT_LINE_AUDIO_BYTES) {
        throw new Error(
          `${meta.file}: ${Math.round(size / 1024)}KB — 1 行の上限 ${Math.round(MAX_CHANT_LINE_AUDIO_BYTES / 1024)}KB を超えています`,
        );
      }

      const audio = { src: meta.src, durationMs: result.durationMs, words: result.words };
      manifest.chants[meta.chantId].lines[meta.lineIndex][meta.speed] = audio;
      console.log(
        `  ✓ ${meta.chantId} line ${meta.lineIndex + 1} ${meta.speed} (${result.durationMs}ms, ${result.words.length} words)`,
      );
    }
  }

  /* 全行そろっているか (過去に生成したが歌詞が増えた場合の取りこぼし防止) */
  for (const [chantId, entry] of Object.entries(manifest.chants)) {
    entry.lines.forEach((line, index) => {
      for (const speed of CHANT_SPEEDS) {
        if (!line[speed]) {
          throw new Error(
            `content/chants/_audio.json: ${chantId} line ${index + 1} ${speed} が欠けています`,
          );
        }
      }
    });
  }

  let total = 0;
  for (const [chantId, entry] of Object.entries(manifest.chants)) {
    for (let index = 0; index < entry.lines.length; index += 1) {
      for (const speed of CHANT_SPEEDS) {
        total += (await stat(chantAudioFile(chantId, index + 1, speed))).size;
      }
    }
  }

  await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(
    `wrote ${MANIFEST} — ${Object.keys(manifest.chants).length} chants / total ${(total / 1024).toFixed(0)}KB (limit ${Math.round(MAX_TOTAL_CHANT_AUDIO_BYTES / 1024)}KB)`,
  );
  if (total > MAX_TOTAL_CHANT_AUDIO_BYTES) {
    throw new Error(
      `チャンツ音声の合計が上限を超えました (${Math.round(total / 1024)}KB > ${Math.round(MAX_TOTAL_CHANT_AUDIO_BYTES / 1024)}KB)`,
    );
  }
}

main().catch((error) => {
  console.error(`chants generate failed — ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});

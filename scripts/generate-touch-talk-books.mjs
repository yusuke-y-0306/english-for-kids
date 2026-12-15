#!/usr/bin/env node
/**
 * タッチ＆トーク絵本の音声を生成する — issue #155 / #158
 *
 * 2 種類の音声を作る:
 *  - ページのナレーション: `englishText` を 1 本の mp3 にし、データの `audioUrl` へ置く
 *  - モノの英単語: `objects[].word` を 1 語ずつ mp3 にし、`/audio/books/<id>/words/<objectId>.mp3` へ置く
 *
 * TTS は直線絵本・分岐絵本と同じ実装 (`scripts/chant-tts.py` = edge-tts) を使う。
 * 読み上げた文は `content/touch-talk/_audio.json` に残すので、本文を直して
 * 音声を作り直し忘れると `npm run books:check` が落ちる。
 *
 * 準備: `pip install edge-tts` (+ 環境によって `PYTHONPATH`)
 *
 * 使い方:
 *   npm run books:generate:touch-talk              # 足りないものだけ
 *   npm run books:generate:touch-talk -- --force   # 全部作り直す
 *   npm run books:generate:touch-talk -- --dry-run # 何を作るかだけ表示
 *
 * 環境変数: `EDGE_TTS_PYTHON` (既定 `python3`)
 */

import { spawn } from "node:child_process";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  MAX_TOUCH_TALK_PAGE_AUDIO_BYTES,
  MAX_TOTAL_BOOK_AUDIO_BYTES,
} from "../src/lib/audio/book-assets.ts";
import { touchTalkWordAudioPath } from "../src/lib/books/touch-talk.ts";
import { touchTalkBooks } from "../src/lib/books/touch-talk-books.ts";

/** 読み上げた文の記録。`_` 始まりなので本文としては読み込まれない */
const MANIFEST = path.join("content", "touch-talk", "_audio.json");
const DEFAULT_VOICE = "en-US-JennyNeural";
/** 声の高さ（Hz）。単調な読み上げに抑揚をつける */
const DEFAULT_PITCH = "+15Hz";
/** 読み聞かせ用の速さ */
const RATE = "-25%";
/** モノの英単語の速さ（単語音声と同じ） */
const WORD_RATE = "-10%";

function parseArgs(argv) {
  const options = { force: false, dryRun: false, voice: DEFAULT_VOICE, pitch: DEFAULT_PITCH };
  for (const arg of argv) {
    if (arg === "--force") options.force = true;
    else if (arg === "--dry-run") options.dryRun = true;
    else if (arg.startsWith("--voice=")) options.voice = arg.slice("--voice=".length);
    else if (arg.startsWith("--pitch=")) options.pitch = arg.slice("--pitch=".length);
    else throw new Error(`unknown option: ${arg}`);
  }
  return options;
}

async function readManifest() {
  try {
    const data = JSON.parse(await readFile(MANIFEST, "utf8"));
    if (data && typeof data.books === "object" && data.books !== null) return data;
  } catch {
    /* 無ければ作り直す */
  }
  return { voice: DEFAULT_VOICE, rate: RATE, pitch: DEFAULT_PITCH, wordRate: WORD_RATE, books: {} };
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

  /** @type {{ book: string, kind: "page"|"word", key: string, text: string, out: string, src: string, rate: string }[]} */
  const jobs = [];
  const next = {
    voice: options.voice,
    rate: RATE,
    pitch: options.pitch,
    wordRate: WORD_RATE,
    books: {},
  };

  for (const book of touchTalkBooks) {
    const pages = {};
    for (const page of book.pages) {
      const text = String(page.englishText ?? "").trim();
      if (text === "") throw new Error(`${book.id} ${page.id}: englishText が空です`);
      const src = page.audioUrl;
      const cached = manifest.books?.[book.id]?.pages?.[page.id];
      const canReuse =
        !options.force &&
        cached &&
        cached.text === text &&
        cached.src === src &&
        (await exists(path.join("public", cached.src)));
      if (canReuse) {
        pages[page.id] = cached;
        continue;
      }
      jobs.push({ book: book.id, kind: "page", key: page.id, text, src, out: `public${src}`, rate: RATE });
      pages[page.id] = null;
    }

    const words = {};
    const seen = new Set();
    for (const page of book.pages) {
      for (const object of page.objects) {
        if (seen.has(object.id)) continue;
        seen.add(object.id);
        const text = String(object.word ?? "").trim();
        if (text === "") throw new Error(`${book.id} ${object.id}: word が空です`);
        const src = touchTalkWordAudioPath(book.id, object.id);
        const cached = manifest.books?.[book.id]?.words?.[object.id];
        const canReuse =
          !options.force &&
          cached &&
          cached.text === text &&
          cached.src === src &&
          (await exists(path.join("public", cached.src)));
        if (canReuse) {
          words[object.id] = cached;
          continue;
        }
        jobs.push({ book: book.id, kind: "word", key: object.id, text, src, out: `public${src}`, rate: WORD_RATE });
        words[object.id] = null;
      }
    }

    next.books[book.id] = { pages, words };
  }

  if (options.dryRun) {
    console.log(`生成する音声: ${jobs.length}`);
    for (const job of jobs) console.log(`  [${job.kind}] ${job.book} ${job.key}: ${job.text}`);
    return;
  }

  if (jobs.length > 0) {
    const jobsFile = path.join(tmpdir(), `efk-tt-jobs-${process.pid}.json`);
    const outFile = path.join(tmpdir(), `efk-tt-out-${process.pid}.json`);
    const payload = jobs.map((job) => ({
      text: job.text,
      voice: options.voice,
      rate: job.rate,
      pitch: options.pitch,
      out: job.out,
    }));
    await writeFile(jobsFile, JSON.stringify(payload), "utf8");
    await runPython({ python, jobsFile, outFile });
    const results = JSON.parse(await readFile(outFile, "utf8"));
    if (results.length !== jobs.length) {
      throw new Error(`TTS の結果数が合いません (${results.length} / ${jobs.length})`);
    }
    for (const [i, job] of jobs.entries()) {
      const result = results[i];
      if (!result.ok) throw new Error(`${job.book} ${job.key}: ${result.error}`);
      const info = await stat(path.join("public", job.src));
      if (info.size > MAX_TOUCH_TALK_PAGE_AUDIO_BYTES) {
        throw new Error(
          `${job.book} ${job.key}: 音声が大きすぎます (${info.size} bytes / 上限 ${MAX_TOUCH_TALK_PAGE_AUDIO_BYTES})`,
        );
      }
      const entry = { src: job.src, durationMs: result.durationMs, text: job.text };
      if (job.kind === "page") next.books[job.book].pages[job.key] = entry;
      else next.books[job.book].words[job.key] = entry;
    }
  }

  /* 未生成が残っていないか（既存ファイルも含めて確認） */
  let totalBytes = 0;
  for (const book of touchTalkBooks) {
    for (const page of book.pages) {
      const entry = next.books[book.id].pages[page.id];
      if (!entry) throw new Error(`${book.id} ${page.id}: 音声情報がありません`);
      const info = await stat(path.join("public", entry.src)).catch(() => null);
      if (!info || info.size === 0) throw new Error(`${book.id} ${page.id}: ${entry.src} がありません`);
      totalBytes += info.size;
      for (const object of page.objects) {
        const word = next.books[book.id].words[object.id];
        if (!word) throw new Error(`${book.id} ${object.id}: 単語の音声情報がありません`);
        const wordInfo = await stat(path.join("public", word.src)).catch(() => null);
        if (!wordInfo || wordInfo.size === 0) throw new Error(`${book.id} ${object.id}: ${word.src} がありません`);
        totalBytes += wordInfo.size;
      }
    }
  }

  if (totalBytes > MAX_TOTAL_BOOK_AUDIO_BYTES) {
    throw new Error(`絵本音声の合計が大きすぎます (${totalBytes} bytes)`);
  }

  await mkdir(path.dirname(MANIFEST), { recursive: true });
  await writeFile(MANIFEST, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  console.log(`タッチ＆トーク音声: ${jobs.length} 本生成 / ${MANIFEST} を更新しました`);
}

main().catch((error) => {
  console.error(`タッチ＆トーク音声の生成に失敗しました: ${error.message}`);
  process.exit(1);
});

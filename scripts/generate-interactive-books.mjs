#!/usr/bin/env node
/**
 * 分岐絵本のページ音声を生成する — issue #91
 *
 * `content/books/<id>.ts` の各ページ `englishText` を 1 本の mp3 にし、
 * データに書かれた `audioUrl` (`/audio/books/<id>/<pageId>.mp3`) の場所へ置く。
 * 出力先を **データ側の URL から決める** ので、画面が鳴らすファイルと必ず一致する。
 *
 * TTS は直線絵本・チャンツと同じ実装 (`scripts/chant-tts.py` = edge-tts) を使う。
 * 読み上げた文は `content/books/_interactive-audio.json` に残すので、
 * 本文を直して音声を作り直し忘れると `npm run books:check` が落ちる。
 *
 * 準備: `pip install edge-tts` (+ 環境によって `PYTHONPATH`)
 *
 * 使い方:
 *   npm run books:generate:interactive              # 足りないページだけ
 *   npm run books:generate:interactive -- --force   # 全部作り直す
 *   npm run books:generate:interactive -- --dry-run # 何を作るかだけ表示
 *
 * 環境変数: `EDGE_TTS_PYTHON` (既定 `python3`)
 */

import { spawn } from "node:child_process";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  MAX_INTERACTIVE_PAGE_AUDIO_BYTES,
  MAX_TOTAL_BOOK_AUDIO_BYTES,
} from "../src/lib/audio/book-assets.ts";
import { interactiveBooks } from "../src/lib/books/interactive-books.ts";

/** 読み上げた文の記録。`_` 始まりなので本文としては読み込まれない */
const MANIFEST = path.join("content", "books", "_interactive-audio.json");
const DEFAULT_VOICE = "en-US-JennyNeural";
/** 声の高さ (Hz)。少し上げて、単調な読み上げに抑揚をつける */
const DEFAULT_PITCH = "+15Hz";
/** 読み聞かせ用の速さ (単語音声 -10% よりゆっくり) */
const RATE = "-25%";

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
  return { voice: DEFAULT_VOICE, rate: RATE, pitch: DEFAULT_PITCH, books: {} };
}

function exists(file) {
  return stat(file).then(
    (info) => info.size > 0,
    () => false,
  );
}

/** 本文が同じで実ファイルもあるページは作り直さない */
async function reusable(manifest, id, pageId, text) {
  const entry = manifest.books?.[id]?.pages?.[pageId];
  if (!entry || entry.text !== text) return null;
  if (!(await exists(path.join("public", entry.src)))) return null;
  return { src: entry.src, durationMs: entry.durationMs, text };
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

  /** @type {{ book: string, pageId: string, text: string, out: string, src: string }[]} */
  const jobs = [];
  const next = { voice: options.voice, rate: RATE, pitch: options.pitch, books: {} };

  for (const book of interactiveBooks) {
    const pages = {};
    for (const page of Object.values(book.pages)) {
      const text = String(page.englishText ?? "").trim();
      if (text === "") throw new Error(`${book.id} ${page.id}: englishText が空です`);
      const src = page.audioUrl;
      const kept = options.force ? null : await reusable(manifest, book.id, page.id, text);
      if (kept) {
        pages[page.id] = kept;
        continue;
      }
      jobs.push({ book: book.id, pageId: page.id, text, src, out: `public${src}` });
      pages[page.id] = null;
    }
    next.books[book.id] = { pages };
  }

  if (options.dryRun) {
    const total = interactiveBooks.reduce((n, book) => n + Object.keys(book.pages).length, 0);
    console.log(`生成するページ: ${jobs.length} / 全 ${total}`);
    for (const job of jobs) console.log(`  ${job.book} ${job.pageId}: ${job.text}`);
    return;
  }

  let generatedBytes = 0;
  if (jobs.length > 0) {
    const jobsFile = path.join(tmpdir(), `efk-ibook-jobs-${process.pid}.json`);
    const outFile = path.join(tmpdir(), `efk-ibook-out-${process.pid}.json`);
    const payload = jobs.map((job) => ({
      text: job.text,
      voice: options.voice,
      rate: RATE,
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
      if (!result.ok) throw new Error(`${job.book} ${job.pageId}: ${result.error}`);
      const info = await stat(path.join("public", job.src));
      if (info.size > MAX_INTERACTIVE_PAGE_AUDIO_BYTES) {
        throw new Error(
          `${job.book} ${job.pageId}: 音声が大きすぎます (${info.size} bytes / 上限 ${MAX_INTERACTIVE_PAGE_AUDIO_BYTES})`,
        );
      }
      generatedBytes += info.size;
      next.books[job.book].pages[job.pageId] = {
        src: job.src,
        durationMs: result.durationMs,
        text: job.text,
      };
    }
  }

  /* 未生成が残っていないか（既存ファイルも含めて確認） */
  let totalBytes = 0;
  for (const book of interactiveBooks) {
    for (const pageId of Object.keys(book.pages)) {
      const entry = next.books[book.id].pages[pageId];
      if (!entry) throw new Error(`${book.id} ${pageId}: 音声情報がありません`);
      const info = await stat(path.join("public", entry.src)).catch(() => null);
      if (!info || info.size === 0) throw new Error(`${book.id} ${pageId}: ${entry.src} がありません`);
      totalBytes += info.size;
    }
  }

  void generatedBytes;
  if (totalBytes > MAX_TOTAL_BOOK_AUDIO_BYTES) {
    throw new Error(`絵本音声の合計が大きすぎます (${totalBytes} bytes)`);
  }

  await mkdir(path.dirname(MANIFEST), { recursive: true });
  await writeFile(MANIFEST, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  console.log(`分岐絵本の音声: ${jobs.length} ページ生成 / ${MANIFEST} を更新しました`);
}

main().catch((error) => {
  console.error(`分岐絵本の音声生成に失敗しました: ${error.message}`);
  process.exit(1);
});

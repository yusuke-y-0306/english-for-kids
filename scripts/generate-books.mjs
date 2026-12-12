#!/usr/bin/env node
/**
 * 絵本のページ音声を生成する — issue #91
 *
 * `content/books/*.json` の 1 ページ = 1 文を mp3 にし、
 * `public/audio/books/<id>/<ページ番号>.mp3` へ置く。あわせて
 * `content/books/_audio.json` (音声パス・長さ・読み上げた文) を書き出す。
 *
 * TTS はチャンツと同じ実装 (`scripts/chant-tts.py`) を使う。
 * edge-tts の WordBoundary から長さを取り、余韻を足すだけ。
 * **読み上げた文を manifest に残す**ので、本文を直して音声を作り直し忘れると
 * ビルドが落ちる (古い音声で新しい文を読ませない)。
 *
 * 準備: `pip install edge-tts` (+ 環境によって `PYTHONPATH`)
 *
 * 使い方:
 *   npm run books:generate              # 足りないページだけ
 *   npm run books:generate -- --force   # 全部作り直す
 *   npm run books:generate -- --dry-run # 何を作るかだけ表示
 *
 * 環境変数: `EDGE_TTS_PYTHON` (既定 `python3`)
 */

import { spawn } from "node:child_process";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import {
  MAX_BOOK_PAGE_AUDIO_BYTES,
  MAX_TOTAL_BOOK_AUDIO_BYTES,
  bookAudioPath,
} from "../src/lib/audio/book-assets.ts";

const DIRECTORY = path.join("content", "books");
const MANIFEST = path.join(DIRECTORY, "_audio.json");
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

async function readBooks() {
  const names = (await readdir(DIRECTORY))
    .filter((name) => name.endsWith(".json") && !name.startsWith("_"))
    .sort();
  const books = [];
  for (const name of names) {
    const file = path.join(DIRECTORY, name);
    const data = JSON.parse(await readFile(file, "utf8"));
    if (!Array.isArray(data.pages)) {
      throw new Error(`${file}: pages がありません`);
    }
    books.push({ file, id: data.id, pages: data.pages });
  }
  return books;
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

/** 既存の manifest から、本文が同じで実ファイルもあるページを再利用する */
async function reusable(manifest, id, index, text) {
  const entry = manifest.books?.[id]?.pages?.[index];
  if (!entry || entry.text !== text) return null;
  const file = path.join("public", entry.src);
  if (!(await exists(file))) return null;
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
  const books = await readBooks();
  const manifest = await readManifest();

  /** @type {{ book: string, index: number, text: string, out: string }[]} */
  const jobs = [];
  /** 再利用ぶんも含めた最終的な manifest */
  const next = { voice: options.voice, rate: RATE, pitch: options.pitch, books: {} };

  for (const book of books) {
    const pages = [];
    for (const [index, page] of book.pages.entries()) {
      const text = String(page.en ?? "").trim();
      if (text === "") throw new Error(`${book.file}: pages[${index}].en が空です`);
      const src = bookAudioPath(book.id, index + 1);
      const out = `public${src}`;
      const kept = options.force ? null : await reusable(manifest, book.id, index, text);
      if (kept) {
        pages.push(kept);
        continue;
      }
      jobs.push({ book: book.id, index, text, out });
      /* 結果は生成後に埋める */
      pages.push(null);
    }
    next.books[book.id] = { pages };
  }

  if (options.dryRun) {
    const totalPages = books.reduce((n, book) => n + book.pages.length, 0);
    console.log(`生成するページ: ${jobs.length} / 全 ${totalPages}`);
    for (const job of jobs) console.log(`  ${job.book} p${job.index + 1}: ${job.text}`);
    return;
  }

  if (jobs.length > 0) {
    const jobsFile = path.join(tmpdir(), `efk-book-jobs-${process.pid}.json`);
    const outFile = path.join(tmpdir(), `efk-book-out-${process.pid}.json`);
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
    let totalBytes = 0;
    for (const [i, job] of jobs.entries()) {
      const result = results[i];
      if (!result.ok) throw new Error(`${job.book} p${job.index + 1}: ${result.error}`);
      const file = path.join("public", bookAudioPath(job.book, job.index + 1));
      const info = await stat(file);
      if (info.size > MAX_BOOK_PAGE_AUDIO_BYTES) {
        throw new Error(`${job.book} p${job.index + 1}: 音声が大きすぎます (${info.size} bytes)`);
      }
      totalBytes += info.size;
      next.books[job.book].pages[job.index] = {
        src: bookAudioPath(job.book, job.index + 1),
        durationMs: result.durationMs,
        text: job.text,
      };
    }
    for (const [id, book] of Object.entries(next.books)) {
      const missing = book.pages.findIndex((page) => page === null);
      if (missing >= 0) throw new Error(`${id}: p${missing + 1} の音声情報がありません`);
    }
    if (totalBytes > MAX_TOTAL_BOOK_AUDIO_BYTES) {
      throw new Error(`絵本音声の合計が大きすぎます (${totalBytes} bytes)`);
    }
  }

  await mkdir(DIRECTORY, { recursive: true });
  await writeFile(MANIFEST, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  console.log(`絵本音声: ${jobs.length} ページ生成 / manifest を更新しました`);
}

main().catch((error) => {
  console.error(`絵本音声の生成に失敗しました: ${error.message}`);
  process.exit(1);
});

#!/usr/bin/env node
/**
 * 絵本の検証 — issue #91
 *
 * 1. 本文 JSON と音声 manifest のスキーマ (`buildBooks()` = ビルドと同じ規則)
 * 2. 音声ファイルの存在・サイズ・合計予算
 * 3. **未知語率が 5% 以下**（既存語彙 + サイトワードに対して）
 * 4. `tags` が既存カテゴリであるか
 * 5. `src/lib/books/index.ts` の registry とディレクトリの一致
 *
 * 使い方: npm run books:check
 */

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import {
  MAX_BOOK_PAGE_AUDIO_BYTES,
  MAX_TOTAL_BOOK_AUDIO_BYTES,
  bookAudioFile,
} from "../src/lib/audio/book-assets.ts";
import { buildBooks } from "../src/lib/books/load.ts";
import { unknownRateOf } from "../src/lib/books/words.ts";

const BOOK_DIRECTORY = path.join("content", "books");
const VOCABULARY_DIRECTORY = path.join("content", "vocabulary");
const REGISTRY = path.join("src", "lib", "books", "index.ts");

/** 未知語率の上限 (issue #91 の完了条件) */
const MAX_UNKNOWN_RATE = 0.05;

async function readJsonDirectory(directory, { skipPrefix = "_" } = {}) {
  const names = (await readdir(directory))
    .filter((name) => name.endsWith(".json") && !name.startsWith(skipPrefix))
    .sort();
  const sources = [];
  for (const name of names) {
    const relative = path.posix.join(directory.replaceAll(path.sep, "/"), name);
    const data = JSON.parse(await readFile(path.join(directory, name), "utf8"));
    sources.push({ path: relative, data });
  }
  return sources;
}

async function main() {
  const sources = await readJsonDirectory(BOOK_DIRECTORY);
  if (sources.length === 0) {
    throw new Error(`${BOOK_DIRECTORY} に絵本がありません`);
  }
  const manifest = JSON.parse(await readFile(path.join(BOOK_DIRECTORY, "_audio.json"), "utf8"));
  const books = buildBooks(sources, manifest);

  /* --- 語彙（未知語判定の基準）。アプリが教えている語はすべて「既知」 --- */
  const vocabulary = await readJsonDirectory(VOCABULARY_DIRECTORY);
  const known = new Set();
  const categoryIds = new Set();
  for (const source of vocabulary) {
    const category = source.data;
    categoryIds.add(category.id);
    for (const word of category.words) known.add(String(word.en).toLowerCase());
  }

  /* --- registry とディレクトリの一致 --- */
  const registry = await readFile(REGISTRY, "utf8");
  for (const source of sources) {
    const name = path.basename(source.path);
    if (!registry.includes(`content/books/${name}`)) {
      throw new Error(`src/lib/books/index.ts に ${name} の import がありません`);
    }
  }
  const referenced = [...registry.matchAll(/content\/books\/([a-z0-9-]+)\.json/g)].map(
    (match) => `${match[1]}.json`,
  );
  const names = sources.map((source) => path.basename(source.path));
  const uniqueReferenced = [...new Set(referenced)].sort();
  if (JSON.stringify(uniqueReferenced) !== JSON.stringify(names.sort())) {
    throw new Error(
      `registry とディレクトリが一致しません (registry: ${uniqueReferenced.join(", ")} / 実ファイル: ${names.join(", ")})`,
    );
  }

  /* --- 音声ファイルと予算 --- */
  let total = 0;
  let files = 0;
  for (const book of books) {
    for (let index = 0; index < book.pages.length; index += 1) {
      const file = bookAudioFile(book.id, index + 1);
      let info;
      try {
        info = await stat(file);
      } catch {
        throw new Error(`${file} がありません — npm run books:generate を実行してください`);
      }
      if (info.size === 0) throw new Error(`${file} が空です`);
      if (info.size > MAX_BOOK_PAGE_AUDIO_BYTES) {
        throw new Error(
          `${file}: ${Math.round(info.size / 1024)}KB — 上限 ${Math.round(MAX_BOOK_PAGE_AUDIO_BYTES / 1024)}KB を超えています`,
        );
      }
      total += info.size;
      files += 1;
    }
  }
  if (total > MAX_TOTAL_BOOK_AUDIO_BYTES) {
    throw new Error(
      `合計 ${Math.round(total / 1024)}KB — 上限 ${Math.round(MAX_TOTAL_BOOK_AUDIO_BYTES / 1024)}KB を超えています`,
    );
  }

  /* --- 未知語率・tags --- */
  for (const book of books) {
    for (const tag of book.tags) {
      if (!categoryIds.has(tag)) {
        throw new Error(`content/books/${book.id}.json: tags "${tag}" は既存カテゴリではありません`);
      }
    }
    const rate = unknownRateOf(book.pages, known);
    const percent = (rate.rate * 100).toFixed(1);
    console.log(
      `  ${book.id}: ${book.pages.length} pages / unknown ${percent}% (${rate.unknown}/${rate.total})` +
        (rate.unknownWords.length ? ` — ${rate.unknownWords.join(", ")}` : ""),
    );
    if (rate.rate > MAX_UNKNOWN_RATE) {
      throw new Error(
        `${book.id}: 未知語率 ${percent}% が上限 ${(MAX_UNKNOWN_RATE * 100).toFixed(0)}% を超えています (${rate.unknownWords.join(", ")})`,
      );
    }
  }

  const pages = books.reduce((sum, book) => sum + book.pages.length, 0);
  console.log(
    `books OK: ${books.length} books / ${pages} pages / ${files} audio files / ${(total / 1024).toFixed(0)}KB`,
  );
}

main().catch((error) => {
  console.error(`books check failed — ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});

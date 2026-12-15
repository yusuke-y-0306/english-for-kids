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
  MAX_INTERACTIVE_PAGE_AUDIO_BYTES,
  MAX_TOUCH_TALK_PAGE_AUDIO_BYTES,
  MAX_TOTAL_BOOK_AUDIO_BYTES,
  bookAudioFile,
} from "../src/lib/audio/book-assets.ts";
import { endingCountOf } from "../src/lib/books/interactive.ts";
import { interactiveBookSources, interactiveBooks } from "../src/lib/books/interactive-books.ts";
import { buildBooks } from "../src/lib/books/load.ts";
import { touchTalkWordAudioPath } from "../src/lib/books/touch-talk.ts";
import { touchTalkBookSources, touchTalkBooks } from "../src/lib/books/touch-talk-books.ts";
import { unknownRateOf } from "../src/lib/books/words.ts";

const BOOK_DIRECTORY = path.join("content", "books");
/** 分岐絵本の「読み上げた文」の記録。本文を直したのに音声を作り直し忘れたら落とす */
const INTERACTIVE_MANIFEST = path.join(BOOK_DIRECTORY, "_interactive-audio.json");
/** タッチ＆トーク絵本の置き場所と、読み上げた文の記録 */
const TOUCH_TALK_DIRECTORY = path.join("content", "touch-talk");
const TOUCH_TALK_MANIFEST = path.join(TOUCH_TALK_DIRECTORY, "_audio.json");
const VOCABULARY_DIRECTORY = path.join("content", "vocabulary");
const REGISTRY = path.join("src", "lib", "books", "index.ts");
const INTERACTIVE_REGISTRY = path.join("src", "lib", "books", "interactive-books.ts");
const TOUCH_TALK_REGISTRY = path.join("src", "lib", "books", "touch-talk-books.ts");
const PUBLIC_DIRECTORY = path.join("public");

/** 未知語率の上限 (issue #91 の完了条件) */
const MAX_UNKNOWN_RATE = 0.05;

/** 挿絵・音声がまだ無くても落とさない。`--strict-assets` で厳格にする */
const STRICT_ASSETS = process.argv.includes("--strict-assets");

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

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

/**
 * 分岐絵本 (`content/books/<id>.ts`) の検査
 *
 * スキーマ・分岐グラフは `interactive.ts` が検証済み（import 時に例外）。
 * ここではディレクトリとの一致と、挿絵・音声の有無を見る。
 * 挿絵と音声は制作フローの後半で足されるので、既定では**警告**に留める。
 */
async function checkInteractiveBooks(linearBooks) {
  const files = (await readdir(BOOK_DIRECTORY)).filter((name) => name.endsWith(".ts")).sort();
  const registered = interactiveBookSources.map((source) => path.basename(source.path)).sort();
  if (JSON.stringify(files) !== JSON.stringify(registered)) {
    throw new Error(
      `${INTERACTIVE_REGISTRY} と content/books の .ts が一致しません ` +
        `(registry: ${registered.join(", ") || "なし"} / 実ファイル: ${files.join(", ") || "なし"})`,
    );
  }

  const linearIds = new Set(linearBooks.map((book) => book.id));
  for (const book of interactiveBooks) {
    if (linearIds.has(book.id)) {
      throw new Error(`content/books: 直線絵本と分岐絵本で id が重複しています (${book.id})`);
    }
  }

  let missingImages = 0;
  let missingAudio = 0;
  for (const book of interactiveBooks) {
    for (const page of Object.values(book.pages)) {
      if (!(await exists(path.join(PUBLIC_DIRECTORY, page.imageUrl)))) missingImages += 1;
      const audioFile = path.join(PUBLIC_DIRECTORY, page.audioUrl);
      if (!(await exists(audioFile))) {
        missingAudio += 1;
        continue;
      }
      const info = await stat(audioFile);
      if (info.size === 0) throw new Error(`${audioFile} が空です`);
      if (info.size > MAX_INTERACTIVE_PAGE_AUDIO_BYTES) {
        throw new Error(
          `${audioFile}: ${Math.round(info.size / 1024)}KB — 上限 ` +
            `${Math.round(MAX_INTERACTIVE_PAGE_AUDIO_BYTES / 1024)}KB を超えています`,
        );
      }
    }
    console.log(
      `  ${book.id}: ${Object.keys(book.pages).length} nodes / ` +
        `${endingCountOf(book)} endings / ${book.level}`,
    );
  }

  /* 音声の読み上げ文と本文のずれ（作り直し忘れ）を検出する */
  if (await exists(INTERACTIVE_MANIFEST)) {
    const manifest = JSON.parse(await readFile(INTERACTIVE_MANIFEST, "utf8"));
    for (const book of interactiveBooks) {
      for (const page of Object.values(book.pages)) {
        const entry = manifest.books?.[book.id]?.pages?.[page.id];
        const text = String(page.englishText).trim();
        if (entry && entry.text !== text) {
          throw new Error(
            `${book.id} ${page.id}: 音声の読み上げ文が本文と一致しません — ` +
              "`npm run books:generate:interactive` で作り直してください",
          );
        }
      }
    }
  }

  if (missingImages + missingAudio > 0) {
    const detail = `挿絵 ${missingImages} 枚 / 音声 ${missingAudio} 本が未生成`;
    if (STRICT_ASSETS) throw new Error(detail);
    console.log(`  (未生成: ${detail} — 画像 AI と TTS で追加してください)`);
  }

  return interactiveBooks;
}

/**
 * タッチ＆トーク絵本 (`content/touch-talk/<id>.ts`) の検査
 *
 * スキーマは `touch-talk.ts` が検証済み（import 時に例外）。ここでは
 * ディレクトリと registry の一致、他形式との id 重複、音声の有無・予算、
 * 読み上げ文と本文の一致（作り直し忘れ）を見る。
 * 音声は制作フローの後半で足されるので、既定では**警告**に留める。
 */
async function checkTouchTalkBooks(linearBooks, interactiveBooks) {
  const files = (await readdir(TOUCH_TALK_DIRECTORY)).filter((name) => name.endsWith(".ts")).sort();
  const registered = touchTalkBookSources.map((source) => path.basename(source.path)).sort();
  if (JSON.stringify(files) !== JSON.stringify(registered)) {
    throw new Error(
      `${TOUCH_TALK_REGISTRY} と content/touch-talk の .ts が一致しません ` +
        `(registry: ${registered.join(", ") || "なし"} / 実ファイル: ${files.join(", ") || "なし"})`,
    );
  }

  const seen = new Set([
    ...linearBooks.map((book) => book.id),
    ...interactiveBooks.map((book) => book.id),
  ]);
  for (const book of touchTalkBooks) {
    if (seen.has(book.id)) {
      throw new Error(`content/touch-talk: 他の絵本と id が重複しています (${book.id})`);
    }
    seen.add(book.id);
  }

  let missingAudio = 0;
  for (const book of touchTalkBooks) {
    for (const page of book.pages) {
      /* 背景とモノの画像はこの形式の本体なので、欠けたら落とす */
      const backgroundFile = path.join(PUBLIC_DIRECTORY, page.backgroundUrl);
      if (!(await exists(backgroundFile))) throw new Error(`${backgroundFile} がありません`);
      for (const object of page.objects) {
        const imageFile = path.join(PUBLIC_DIRECTORY, object.imageUrl);
        if (!(await exists(imageFile))) throw new Error(`${imageFile} がありません`);
      }

      /* ページのナレーションと、モノ 1 つずつの英単語の音声 */
      const audioUrls = [
        page.audioUrl,
        ...page.objects.map((object) => touchTalkWordAudioPath(book.id, object.id)),
      ];
      for (const audioUrl of audioUrls) {
        const audioFile = path.join(PUBLIC_DIRECTORY, audioUrl);
        if (!(await exists(audioFile))) {
          missingAudio += 1;
          continue;
        }
        const info = await stat(audioFile);
        if (info.size === 0) throw new Error(`${audioFile} が空です`);
        if (info.size > MAX_TOUCH_TALK_PAGE_AUDIO_BYTES) {
          throw new Error(
            `${audioFile}: ${Math.round(info.size / 1024)}KB — 上限 ` +
              `${Math.round(MAX_TOUCH_TALK_PAGE_AUDIO_BYTES / 1024)}KB を超えています`,
          );
        }
      }
    }
    console.log(`  ${book.id}: ${book.pages.length} pages / ${book.level}`);
  }

  /* 音声の読み上げ文と本文のずれ（作り直し忘れ）を検出する */
  if (await exists(TOUCH_TALK_MANIFEST)) {
    const manifest = JSON.parse(await readFile(TOUCH_TALK_MANIFEST, "utf8"));
    for (const book of touchTalkBooks) {
      for (const page of book.pages) {
        const entry = manifest.books?.[book.id]?.pages?.[page.id];
        const text = String(page.englishText).trim();
        if (entry && entry.text !== text) {
          throw new Error(
            `${book.id} ${page.id}: 音声の読み上げ文が本文と一致しません — ` +
              "`npm run books:generate:touch-talk` で作り直してください",
          );
        }
        for (const object of page.objects) {
          const wordEntry = manifest.books?.[book.id]?.words?.[object.id];
          const word = String(object.word).trim();
          if (wordEntry && wordEntry.text !== word) {
            throw new Error(
              `${book.id} ${object.id}: 単語の音声が文章と一致しません — ` +
                "`npm run books:generate:touch-talk` で作り直してください",
            );
          }
        }
      }
    }
  }

  if (missingAudio > 0) {
    const detail = `音声 ${missingAudio} 本が未生成`;
    if (STRICT_ASSETS) throw new Error(detail);
    console.log(`  (未生成: ${detail} — npm run books:generate:touch-talk で追加してください)`);
  }

  return touchTalkBooks;
}

async function main() {
  const sources = await readJsonDirectory(BOOK_DIRECTORY);
  if (sources.length === 0) {
    throw new Error(`${BOOK_DIRECTORY} に絵本がありません`);
  }
  const manifest = JSON.parse(await readFile(path.join(BOOK_DIRECTORY, "_audio.json"), "utf8"));
  const books = buildBooks(sources, manifest);
  const interactive = await checkInteractiveBooks(books);
  const touchTalk = await checkTouchTalkBooks(books, interactive);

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
    `books OK: ${books.length} linear / ${interactive.length} interactive / ` +
      `${touchTalk.length} touch-talk / ${pages} pages / ${files} audio files / ${(total / 1024).toFixed(0)}KB`,
  );
}

main().catch((error) => {
  console.error(`books check failed — ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});

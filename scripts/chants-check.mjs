#!/usr/bin/env node
/**
 * チャンツの検証 — issue #89
 *
 * 1. 歌詞 JSON と音声 manifest のスキーマ (`buildChants()` = ビルドと同じ規則)
 * 2. 音声ファイルの存在・サイズ・合計予算
 * 3. 使用語彙が「既存語彙 + サイトワード」で 95% 以上をカバーしているか
 * 4. `practice` の語が既存語彙にあり、`tags` が既存カテゴリであるか
 *
 * 使い方: npm run chants:check
 */

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import {
  MAX_CHANT_LINE_AUDIO_BYTES,
  MAX_TOTAL_CHANT_AUDIO_BYTES,
  CHANT_SPEEDS,
  chantAudioFile,
} from "../src/lib/audio/chant-assets.ts";
import { buildChants } from "../src/lib/chants/load.ts";
import { normalizeWord, tokenizeLine } from "../src/lib/chants/karaoke.ts";

const CHANT_DIRECTORY = path.join("content", "chants");
const VOCABULARY_DIRECTORY = path.join("content", "vocabulary");

/** カバレッジの下限 (issue #89 の完了条件) */
const MIN_COVERAGE = 0.95;

/** 練習専用カテゴリは「既存語彙」に数えない (一般語彙として通用しないため) */
const PRACTICE_ONLY_PREFIXES = ["phonics", "word-family-"];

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
  const sources = await readJsonDirectory(CHANT_DIRECTORY);
  if (sources.length === 0) {
    throw new Error(`${CHANT_DIRECTORY} にチャンツがありません`);
  }
  const manifest = JSON.parse(await readFile(path.join(CHANT_DIRECTORY, "_audio.json"), "utf8"));
  const chants = buildChants(sources, manifest);

  /* --- 語彙とカテゴリ (カバレッジ判定の基準) --- */
  const vocabulary = await readJsonDirectory(VOCABULARY_DIRECTORY);
  const allowed = new Set();
  const categoryIds = new Set();
  for (const source of vocabulary) {
    const category = source.data;
    categoryIds.add(category.id);
    if (PRACTICE_ONLY_PREFIXES.some((prefix) => category.id.startsWith(prefix))) continue;
    for (const word of category.words) allowed.add(normalizeWord(word.en));
  }

  /* --- 音声ファイルと予算 --- */
  let total = 0;
  let files = 0;
  for (const chant of chants) {
    for (let index = 0; index < chant.lines.length; index += 1) {
      for (const speed of CHANT_SPEEDS) {
        const file = chantAudioFile(chant.id, index + 1, speed);
        let info;
        try {
          info = await stat(file);
        } catch {
          throw new Error(`${file} がありません — npm run chants:generate を実行してください`);
        }
        if (info.size === 0) throw new Error(`${file} が空です`);
        if (info.size > MAX_CHANT_LINE_AUDIO_BYTES) {
          throw new Error(
            `${file}: ${Math.round(info.size / 1024)}KB — 上限 ${Math.round(MAX_CHANT_LINE_AUDIO_BYTES / 1024)}KB を超えています`,
          );
        }
        total += info.size;
        files += 1;
      }
    }
  }
  if (total > MAX_TOTAL_CHANT_AUDIO_BYTES) {
    throw new Error(
      `合計 ${Math.round(total / 1024)}KB — 上限 ${Math.round(MAX_TOTAL_CHANT_AUDIO_BYTES / 1024)}KB を超えています`,
    );
  }

  /* --- カバレッジ・practice・tags --- */
  let tokens = 0;
  let covered = 0;
  const uncovered = new Map();
  for (const chant of chants) {
    if (!allowed.has(normalizeWord(chant.practice))) {
      throw new Error(
        `content/chants/${chant.id}.json: practice "${chant.practice}" が既存語彙にありません`,
      );
    }
    for (const tag of chant.tags) {
      if (!categoryIds.has(tag)) {
        throw new Error(`content/chants/${chant.id}.json: tags "${tag}" は既存カテゴリではありません`);
      }
    }
    for (const line of chant.lines) {
      for (const token of tokenizeLine(line.en)) {
        const key = normalizeWord(token);
        tokens += 1;
        if (allowed.has(key)) covered += 1;
        else uncovered.set(key, (uncovered.get(key) ?? 0) + 1);
      }
    }
  }

  const coverage = covered / tokens;
  const lines = chants.reduce((sum, chant) => sum + chant.lines.length, 0);
  console.log(
    `chants OK: ${chants.length} chants / ${lines} lines / ${files} audio files / ${(total / 1024).toFixed(0)}KB`,
  );
  console.log(
    `vocabulary coverage: ${(coverage * 100).toFixed(1)}% (${covered}/${tokens}, 下限 ${(MIN_COVERAGE * 100).toFixed(0)}%)`,
  );
  if (uncovered.size > 0) {
    const sample = [...uncovered.entries()]
      .map(([word, count]) => `${word}×${count}`)
      .join(", ");
    console.log(`  語彙外: ${sample}`);
  }
  if (coverage < MIN_COVERAGE) {
    throw new Error(
      `語彙カバレッジが下限を下回りました (${(coverage * 100).toFixed(1)}% < ${(MIN_COVERAGE * 100).toFixed(0)}%)`,
    );
  }
}

main().catch((error) => {
  console.error(`chants check failed — ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});

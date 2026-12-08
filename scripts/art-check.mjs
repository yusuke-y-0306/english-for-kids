#!/usr/bin/env node
/**
 * 単語イラストの欠落・規格の検査 — issue #92
 *
 * CI で回す。次をすべて満たさなければ exit 1:
 *  - `REQUIRED_CATEGORIES` の全単語に `public/art/words/<category>/<slug>.svg` がある
 *  - 置いてある SVG が実在する単語の ID に対応している (孤児の絵を残さない)
 *  - 規格を満たす: viewBox が 240 角 / `<filter>` を使わない / `<text>` を使わない /
 *    外部参照なし / 20KB 以内
 *
 * なぜ「全カテゴリ必須」ではないか:
 *   イラストは 1 カテゴリずつ描いている (パイロットは どうぶつ 8 語)。まだ描いていない
 *   カテゴリを必須にすると CI が常に赤くなるので、**描き終わったカテゴリだけ** を
 *   `REQUIRED_CATEGORIES` に足していく。16 カテゴリ揃ったら全部を並べる。
 *
 * なぜフィルタと text を禁じるか:
 *   `feTurbulence` / `feDisplacementMap` は小さいサイズで潰れ、ブラウザ差も出る。
 *   `<text>` は端末のフォントに依存するので、絵の中に文字を入れない
 *   (サイトワードは「ことばカード」として画面側で文字を組む)。
 *
 * 使い方: npm run art:check
 */

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import { ART_MAX_BYTES, ART_VIEWBOX, artPathForId } from "../src/lib/art/paths.ts";
import { ART_READY_CATEGORIES } from "../src/lib/art/coverage.ts";
import { playCategories } from "../src/lib/words.ts";

/**
 * 絵が揃っていなければ CI を落とすカテゴリ。
 * **画面 (/zukan) が出す棚と同じ定数** を見る (ここで 2 つ目の一覧を持たない)。
 */
const REQUIRED_CATEGORIES = ART_READY_CATEGORIES;

const ART_ROOT = path.join("public", "art", "words");

/** `a/b.svg` 形式の相対パスを単語 ID に戻す */
function idFromRelative(relative) {
  return relative.replace(/\\/g, "/").replace(/\.svg$/, "");
}

async function listArtFiles(directory) {
  const found = [];
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return found;
  }
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      found.push(...(await listArtFiles(full)));
    } else if (entry.name.endsWith(".svg")) {
      found.push(full);
    }
  }
  return found;
}

async function main() {
  const errors = [];

  const allWords = new Map();
  for (const category of playCategories) {
    for (const word of category.words) {
      allWords.set(word.id, word);
    }
  }

  /* 1. 必須カテゴリの欠落 */
  for (const categoryId of REQUIRED_CATEGORIES) {
    const category = playCategories.find((entry) => entry.id === categoryId);
    if (!category) {
      errors.push(`REQUIRED_CATEGORIES の "${categoryId}" が語彙にありません`);
      continue;
    }
    for (const word of category.words) {
      const file = path.join("public", artPathForId(word.id));
      try {
        await stat(file);
      } catch {
        errors.push(`絵がありません: ${word.id} (${file})`);
      }
    }
  }

  /* 2. 孤児の絵と規格 */
  const artFiles = (await listArtFiles(ART_ROOT)).sort();
  for (const file of artFiles) {
    const relative = path.relative(ART_ROOT, file);
    const id = idFromRelative(relative);
    if (!allWords.has(id)) {
      errors.push(`語彙に無い単語の絵です: ${relative} (id: ${id})`);
      continue;
    }

    const { size } = await stat(file);
    if (size > ART_MAX_BYTES) {
      errors.push(`絵が大きすぎます: ${relative} (${size} bytes)`);
    }

    const body = await readFile(file, "utf8");
    if (!/<svg[\s>]/.test(body)) errors.push(`SVG ではありません: ${relative}`);
    if (!body.includes(`viewBox="${ART_VIEWBOX}"`)) {
      errors.push(`viewBox は "${ART_VIEWBOX}" にしてください: ${relative}`);
    }
    if (/<filter[\s>]/.test(body)) {
      errors.push(`<filter> は使いません (小さいサイズで潰れます): ${relative}`);
    }
    if (/<text[\s>]/.test(body)) {
      errors.push(`<text> は使いません (フォント依存になります): ${relative}`);
    }
    if (/<(image|use)[\s>]/.test(body)) {
      errors.push(`<image> / <use> は使いません (外部参照を持たせない): ${relative}`);
    }
  }

  /* 3. 進捗の表示 (描けているカテゴリ / 全体) */
  const coverage = playCategories.map((category) => {
    let done = 0;
    for (const word of category.words) {
      const file = path.join("public", artPathForId(word.id));
      if (artFiles.includes(file)) done += 1;
    }
    return { id: category.id, label: category.label, done, total: category.words.length };
  });

  const totalWords = coverage.reduce((sum, entry) => sum + entry.total, 0);
  const totalDone = coverage.reduce((sum, entry) => sum + entry.done, 0);

  console.log("単語イラストの できている かず");
  for (const entry of coverage) {
    const mark = REQUIRED_CATEGORIES.includes(entry.id) ? " *" : "";
    if (entry.done === 0) continue;
    console.log(`  ${entry.label} (${entry.id}): ${entry.done} / ${entry.total}${mark}`);
  }
  console.log(`  ── ぜんぶ: ${totalDone} / ${totalWords}`);
  console.log(`  * = 全部そろっていないと CI が落ちるカテゴリ (${REQUIRED_CATEGORIES.join(", ")})`);

  if (errors.length > 0) {
    console.error(`\n✗ ${errors.length} 件の問題:`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
    return;
  }

  console.log("\n✓ 単語イラストは規格どおりです");
}

await main();

import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import test, { describe } from "node:test";

import { chantAudioPath } from "../../src/lib/audio/chant-assets.ts";
import { buildChants } from "../../src/lib/chants/load.ts";
import { pickPracticeWord } from "../../src/lib/chants/practice.ts";
import {
  activeWordIndex,
  lineEndMs,
  lineProgress,
  normalizeWord,
  tokenizeLine,
} from "../../src/lib/chants/karaoke.ts";

/**
 * チャンツの検証 — issue #89
 *
 * 固定したいのは 3 つ。
 *
 * 1. カラオケの「いま どの語か」の境界 (0ms / 語間 / 最後のあと)
 * 2. 歌詞と音声タイミングが **1 語でもずれたら落ちる** こと
 * 3. 実コンテンツ (8 本 / 64 行) がビルドと同じ規則を通ること
 */

const DIRECTORY = "content/chants";
const REGISTRY = "src/lib/chants/index.ts";
const LINE = "Cat can run.";

function wordsFor(text, step = 400) {
  return tokenizeLine(text).map((word, index) => ({
    w: word,
    start: index * step + 100,
    end: index * step + 100 + step - 100,
  }));
}

function audioFor(id, lineNumber, speed, text) {
  const words = wordsFor(text);
  return {
    src: chantAudioPath(id, lineNumber, speed),
    durationMs: lineEndMs(words) + 400,
    words,
  };
}

function fixture(id = "cat-run") {
  const lines = Array.from({ length: 8 }, () => ({ en: LINE, ja: "ねこは はしれる。" }));
  const source = {
    path: `content/chants/${id}.json`,
    data: {
      id,
      en: "Cat Can Run",
      title: "ねこは はしれる",
      emoji: "🐱",
      ja: "ねこの うた。",
      tags: ["animals"],
      practice: "cat",
      lines,
    },
  };
  const manifest = {
    chants: {
      [id]: {
        lines: lines.map((line, index) => ({
          normal: audioFor(id, index + 1, "normal", line.en),
          slow: audioFor(id, index + 1, "slow", line.en),
        })),
      },
    },
  };
  return { source, manifest };
}

describe("カラオケ表示", () => {
  test("行を語に分ける (句読点は落とし、アポストロフィは残す)", () => {
    assert.deepEqual(tokenizeLine("Sun, sun, up, up!"), ["Sun", "sun", "up", "up"]);
    assert.deepEqual(tokenizeLine("It's a cat."), ["It's", "a", "cat"]);
    assert.deepEqual(tokenizeLine("  "), []);
    assert.equal(normalizeWord("Cat,"), "cat");
  });

  test("語の始まりで切り替わり、語間の無音では直前の語のまま", () => {
    const words = wordsFor(LINE); // 100-400, 500-800, 900-1200
    assert.equal(activeWordIndex(words, 0), -1);
    assert.equal(activeWordIndex(words, 99), -1);
    assert.equal(activeWordIndex(words, 100), 0);
    assert.equal(activeWordIndex(words, 450), 0, "語間は直前の語");
    assert.equal(activeWordIndex(words, 500), 1);
    assert.equal(activeWordIndex(words, 5000), 2, "最後のあとは最後の語");
  });

  test("進捗は 0〜1 に収まる", () => {
    const words = wordsFor(LINE);
    assert.equal(lineProgress(words, -100), 0);
    assert.equal(lineProgress(words, lineEndMs(words)), 1);
    assert.equal(lineProgress(words, 999999), 1);
    assert.equal(lineProgress([], 500), 0);
  });
});

describe("スキーマ検証", () => {
  test("正しいデータは通る", () => {
    const { source, manifest } = fixture();
    const [chant] = buildChants([source], manifest);
    assert.equal(chant.lines.length, 8);
    assert.deepEqual(chant.lines[0].tokens, ["Cat", "can", "run"]);
    assert.equal(chant.lines[0].audio.normal.src, "/audio/chants/cat-run/1-normal.mp3");
  });

  test("行数が 8 未満なら落ちる", () => {
    const { source, manifest } = fixture();
    source.data.lines = source.data.lines.slice(0, 5);
    assert.throws(() => buildChants([source], manifest), /8〜12 行/);
  });

  test("音声の語数が歌詞と違えば落ちる", () => {
    const { source, manifest } = fixture();
    manifest.chants["cat-run"].lines[0].normal.words.pop();
    assert.throws(() => buildChants([source], manifest), /語数が歌詞と違います/);
  });

  test("音声の語が歌詞と違えば落ちる", () => {
    const { source, manifest } = fixture();
    manifest.chants["cat-run"].lines[0].normal.words[1].w = "dog";
    assert.throws(() => buildChants([source], manifest), /語が歌詞と違います/);
  });

  test("タイミングの逆転は落ちる", () => {
    const { source, manifest } = fixture();
    manifest.chants["cat-run"].lines[0].normal.words[1].start = 0;
    assert.throws(() => buildChants([source], manifest), /順序が逆転/);
  });

  test("音声パスは <id>/<行>-<速度>.mp3 に固定", () => {
    const { source, manifest } = fixture();
    manifest.chants["cat-run"].lines[0].slow.src = "/audio/chants/cat-run/1-normal.mp3";
    assert.throws(() => buildChants([source], manifest), /であるべきです/);
  });

  test("音声が無いチャンツは落ちる (生成忘れ)", () => {
    const { source, manifest } = fixture();
    delete manifest.chants["cat-run"];
    assert.throws(() => buildChants([source], manifest), /npm run chants:generate/);
  });

  test("歌詞が無い音声は落ちる (削除忘れ)", () => {
    const { source, manifest } = fixture();
    manifest.chants["ghost"] = manifest.chants["cat-run"];
    assert.throws(() => buildChants([source], manifest), /対応する歌詞がない音声/);
  });

  test("未知フィールド (typo) は落ちる", () => {
    const { source, manifest } = fixture();
    source.data.lins = source.data.lines;
    assert.throws(() => buildChants([source], manifest), /未知のフィールド: lins/);
  });

  test("ファイル名と id の不一致は落ちる", () => {
    const { source, manifest } = fixture();
    source.path = "content/chants/other.json";
    assert.throws(() => buildChants([source], manifest), /ファイル名と id が一致しません/);
  });
});

describe("実コンテンツ", () => {
  async function loadReal() {
    const names = (await readdir(DIRECTORY))
      .filter((name) => name.endsWith(".json") && !name.startsWith("_"))
      .sort();
    const sources = [];
    for (const name of names) {
      const relative = path.posix.join(DIRECTORY, name);
      sources.push({ path: relative, data: JSON.parse(await readFile(path.join(DIRECTORY, name), "utf8")) });
    }
    const manifest = JSON.parse(await readFile(path.join(DIRECTORY, "_audio.json"), "utf8"));
    return { names, chants: buildChants(sources, manifest) };
  }

  test("8 本 / 64 行がビルドと同じ規則を通る", async () => {
    const { chants } = await loadReal();
    assert.equal(chants.length, 8);
    assert.equal(
      chants.reduce((total, chant) => total + chant.lines.length, 0),
      64,
    );
  });

  test("全行に 2 速度の音声と、歌詞と同数の語タイミングがある", async () => {
    const { chants } = await loadReal();
    for (const chant of chants) {
      for (const line of chant.lines) {
        for (const speed of ["normal", "slow"]) {
          const audio = line.audio[speed];
          assert.equal(audio.words.length, line.tokens.length, `${chant.id} ${speed}`);
          assert.ok(audio.durationMs > 300);
          assert.match(audio.src, /^\/audio\/chants\//);
        }
      }
    }
  });

  test("registry.ts が全ファイルを読み、余計な参照も無い", async () => {
    const { names } = await loadReal();
    const registry = await readFile(REGISTRY, "utf8");
    for (const name of names) {
      assert.ok(registry.includes(`content/chants/${name}`), `${name} が registry にない`);
    }
    const referenced = [...registry.matchAll(/content\/chants\/([a-z0-9-]+)\.json/g)].map(
      (match) => `${match[1]}.json`,
    );
    assert.deepEqual([...new Set(referenced)].sort(), names);
  });

  test("実コンテンツ: home / baby-family が前置詞・my を指さない", async () => {
    const { chants } = await loadReal();
    const byLower = new Map();
    for (const category of (await import("../../src/lib/words.ts")).categories) {
      for (const word of category.words) {
        if (!byLower.has(word.en.toLowerCase())) {
          byLower.set(word.en.toLowerCase(), { en: word.en, pos: word.pos });
        }
      }
    }
    const home = chants.find((c) => c.id === "home");
    const family = chants.find((c) => c.id === "baby-family");
    assert.ok(home && family);
    assert.deepEqual(
      home.lines.map((line) => pickPracticeWord(line.tokens, byLower)),
      ["house", "bed", "table", "door", "sofa", "window", "cup", "look"],
    );
    assert.equal(pickPracticeWord(family.lines[0].tokens, byLower), "mother");
  });
});

describe("発音練習に送る語 (pickPracticeWord)", () => {
  const vocab = new Map([
    ["my", { en: "my", pos: "function" }],
    ["in", { en: "in", pos: "preposition" }],
    ["mother", { en: "mother", pos: "noun" }],
    ["house", { en: "house", pos: "noun" }],
    ["run", { en: "run", pos: "verb" }],
  ]);

  test("機能語より内容語を優先する", () => {
    assert.equal(pickPracticeWord(["My", "mother"], vocab), "mother");
    assert.equal(pickPracticeWord(["In", "my", "house"], vocab), "house");
  });

  test("内容語が無ければ最初に当たった語を返す", () => {
    assert.equal(pickPracticeWord(["In", "my"], vocab), "in");
  });

  test("語彙に無い語しか無ければ null", () => {
    assert.equal(pickPracticeWord(["Zzz", "qqq"], vocab), null);
  });

});

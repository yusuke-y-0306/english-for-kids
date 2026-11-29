/**
 * チャンツ（音遊び）の読み込みと検証 — issue #89
 *
 * 置き場所は 2 つに分かれる:
 *
 * - `content/chants/<id>.json` … 人が書く (歌詞・日本語の意味・タグ)
 * - `content/chants/_audio.json` … `npm run chants:generate` が書く
 *   (音声パス・語ごとのタイミング・全体の長さ)
 *
 * タイミングは TTS の WordBoundary から取る。手で書くと必ず音とずれるので、
 * **生成物だけを信じる**。検証はこの 1 か所に書き、次の 3 経路が同じ規則を通る:
 *
 * - ビルド時 (`src/lib/chants/index.ts` → 壊れていれば `next build` が落ちる)
 * - CI (`npm run chants:check`)
 * - 単体テスト (`tests/unit/chants.test.mjs`)
 *
 * このファイルは **実行時の import を持たない**こと (Node の type stripping で
 * 直接 import して検証するため)。
 */

import {
  CHANT_SPEEDS,
  chantAudioPath,
  type ChantSpeed,
} from "../audio/chant-assets.ts";
import { normalizeWord, tokenizeLine, type ChantWordTiming } from "./karaoke.ts";

/** 1 チャンツの行数。issue #89 の「8〜12 行」をそのまま制約にする */
export const CHANT_MIN_LINES = 8;
export const CHANT_MAX_LINES = 12;

/** 1 行の語数。長い行は子どもが追えないので上限を切る */
export const CHANT_MAX_WORDS_PER_LINE = 8;

/** 語タイミングの許容誤差 (ms)。生成物の丸めを吸収する */
const TIMING_TOLERANCE_MS = 80;

export type ChantLineAudio = {
  /** public パス。`chantAudioPath()` の値と一致していること */
  src: string;
  durationMs: number;
  words: ChantWordTiming[];
};

export type ChantLine = {
  /** 表示する歌詞 (句読点つき) */
  en: string;
  ja: string;
  /** 表示用の語。`audio.*.words` と同じ数・同じ順 */
  tokens: string[];
  audio: Record<ChantSpeed, ChantLineAudio>;
};

export type Chant = {
  id: string;
  en: string;
  title: string;
  emoji: string;
  ja: string;
  tags: string[];
  /** 発音練習へ送る代表語 (既存語彙の `en`) */
  practice: string;
  lines: ChantLine[];
};

export type ChantSource = { path: string; data: unknown };

export type ChantAudioManifest = {
  voice?: string;
  rates?: Partial<Record<ChantSpeed, string>>;
  chants: Record<string, { lines: unknown[] }>;
};

const CHANT_ID = /^[a-z][a-z0-9-]*$/;

function fail(path: string, where: string, message: string): never {
  throw new Error(`${path}: ${where} — ${message}`);
}

function asObject(value: unknown, path: string, where: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(path, where, "オブジェクトではありません");
  }
  return value as Record<string, unknown>;
}

function asString(
  value: unknown,
  path: string,
  where: string,
  { max = 200 }: { max?: number } = {},
): string {
  if (typeof value !== "string" || value.trim() === "") {
    fail(path, where, "空でない文字列が必要です");
  }
  if (value.length > max) fail(path, where, `${max} 文字を超えています (${value.length})`);
  return value;
}

function asArray(value: unknown, path: string, where: string): unknown[] {
  if (!Array.isArray(value)) fail(path, where, "配列ではありません");
  return value;
}

function rejectUnknownKeys(
  record: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
  where: string,
): void {
  const unknown = Object.keys(record).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) {
    fail(path, where, `未知のフィールド: ${unknown.join(", ")}`);
  }
}

const CHANT_KEYS = ["id", "en", "title", "emoji", "ja", "tags", "practice", "lines"] as const;
const LINE_KEYS = ["en", "ja"] as const;
const AUDIO_KEYS = ["src", "durationMs", "words"] as const;
const WORD_KEYS = ["w", "start", "end"] as const;

function parseWord(
  value: unknown,
  path: string,
  where: string,
  previousEnd: number,
): ChantWordTiming {
  const word = asObject(value, path, where);
  rejectUnknownKeys(word, WORD_KEYS, path, where);
  const text = asString(word.w, path, `${where}.w`, { max: 40 });
  const start = word.start;
  const end = word.end;
  if (typeof start !== "number" || !Number.isFinite(start) || start < 0) {
    fail(path, where, `start が不正です (${String(start)})`);
  }
  if (typeof end !== "number" || !Number.isFinite(end) || end <= start) {
    fail(path, where, `end が不正です (${String(end)})`);
  }
  if (start + TIMING_TOLERANCE_MS < previousEnd) {
    fail(path, where, `語の順序が逆転しています (start ${start} < 前の end ${previousEnd})`);
  }
  return { w: text, start, end };
}

function parseLineAudio(
  value: unknown,
  path: string,
  where: string,
  chantId: string,
  lineNumber: number,
  speed: ChantSpeed,
  tokens: string[],
): ChantLineAudio {
  const audio = asObject(value, path, where);
  rejectUnknownKeys(audio, AUDIO_KEYS, path, where);

  const expectedSrc = chantAudioPath(chantId, lineNumber, speed);
  const src = asString(audio.src, path, `${where}.src`, { max: 300 });
  if (src !== expectedSrc) {
    fail(path, where, `src は "${expectedSrc}" であるべきです (実際: "${src}")`);
  }

  const durationMs = audio.durationMs;
  if (
    typeof durationMs !== "number" ||
    !Number.isFinite(durationMs) ||
    durationMs < 300 ||
    durationMs > 15000
  ) {
    fail(path, where, `durationMs が不正です (${String(durationMs)})`);
  }

  const rawWords = asArray(audio.words, path, `${where}.words`);
  if (rawWords.length !== tokens.length) {
    fail(
      path,
      where,
      `語数が歌詞と違います (歌詞 ${tokens.length} / 音声 ${rawWords.length})`,
    );
  }

  const words: ChantWordTiming[] = [];
  let previousEnd = 0;
  rawWords.forEach((rawWord, index) => {
    const word = parseWord(rawWord, path, `${where}.words[${index}]`, previousEnd);
    const expected = normalizeWord(tokens[index]);
    if (normalizeWord(word.w) !== expected) {
      fail(
        path,
        `${where}.words[${index}]`,
        `語が歌詞と違います ("${word.w}" / 期待 "${tokens[index]}")`,
      );
    }
    previousEnd = word.end;
    words.push(word);
  });

  if (words.length > 0 && words[words.length - 1].end > durationMs + TIMING_TOLERANCE_MS) {
    fail(path, where, `最後の語 (${words[words.length - 1].end}ms) が durationMs を超えています`);
  }

  return { src, durationMs, words };
}

/**
 * 作者が書いた JSON と生成された音声 manifest を突き合わせて `Chant[]` を作る。
 * 1 つでも規則に反すれば **ファイル名と位置付きで throw** する。
 */
export function buildChants(
  sources: readonly ChantSource[],
  manifest: unknown,
): Chant[] {
  const manifestObject = asObject(manifest, "content/chants/_audio.json", "ルート");
  const manifestChants = asObject(
    manifestObject.chants,
    "content/chants/_audio.json",
    "chants",
  );

  const seen = new Set<string>();
  const usedManifestKeys = new Set<string>();

  const chants = sources.map((source) => {
    const { path } = source;
    const root = asObject(source.data, path, "ルート");
    rejectUnknownKeys(root, CHANT_KEYS, path, "ルート");

    const id = asString(root.id, path, "id", { max: 40 });
    if (!CHANT_ID.test(id)) fail(path, "id", `lower-kebab-case ではありません ("${id}")`);
    if (seen.has(id)) fail(path, "id", `重複しています ("${id}")`);
    seen.add(id);
    if (path !== `content/chants/${id}.json`) {
      fail(path, "id", `ファイル名と id が一致しません ("${id}")`);
    }

    const tags = asArray(root.tags, path, "tags").map((tag, index) =>
      asString(tag, path, `tags[${index}]`, { max: 40 }),
    );
    if (tags.length === 0 || tags.length > 4) {
      fail(path, "tags", "1〜4 個にしてください");
    }

    const lines = asArray(root.lines, path, "lines");
    if (lines.length < CHANT_MIN_LINES || lines.length > CHANT_MAX_LINES) {
      fail(path, "lines", `${CHANT_MIN_LINES}〜${CHANT_MAX_LINES} 行にしてください (${lines.length})`);
    }

    const audioEntry = manifestChants[id];
    if (audioEntry === undefined) {
      fail(path, "audio", `音声がありません (npm run chants:generate を実行してください)`);
    }
    usedManifestKeys.add(id);
    const audioLines = asArray(
      asObject(audioEntry, "content/chants/_audio.json", `chants.${id}`).lines,
      "content/chants/_audio.json",
      `chants.${id}.lines`,
    );
    if (audioLines.length !== lines.length) {
      fail(
        "content/chants/_audio.json",
        `chants.${id}.lines`,
        `行数が歌詞と違います (歌詞 ${lines.length} / 音声 ${audioLines.length})`,
      );
    }

    const parsedLines = lines.map((rawLine, index): ChantLine => {
      const where = `lines[${index}]`;
      const line = asObject(rawLine, path, where);
      rejectUnknownKeys(line, LINE_KEYS, path, where);
      const en = asString(line.en, path, `${where}.en`, { max: 80 });
      const ja = asString(line.ja, path, `${where}.ja`, { max: 120 });
      const tokens = tokenizeLine(en);
      if (tokens.length === 0) fail(path, where, "英単語がありません");
      if (tokens.length > CHANT_MAX_WORDS_PER_LINE) {
        fail(path, where, `1 行 ${CHANT_MAX_WORDS_PER_LINE} 語までです (${tokens.length})`);
      }

      const rawAudio = asObject(
        audioLines[index],
        "content/chants/_audio.json",
        `chants.${id}.lines[${index}]`,
      );
      const audio = Object.fromEntries(
        CHANT_SPEEDS.map((speed) => [
          speed,
          parseLineAudio(
            rawAudio[speed],
            `content/chants/_audio.json`,
            `chants.${id}.lines[${index}].${speed}`,
            id,
            index + 1,
            speed,
            tokens,
          ),
        ]),
      ) as Record<ChantSpeed, ChantLineAudio>;

      return { en, ja, tokens, audio };
    });

    return {
      id,
      en: asString(root.en, path, "en", { max: 60 }),
      title: asString(root.title, path, "title", { max: 60 }),
      emoji: asString(root.emoji, path, "emoji", { max: 8 }),
      ja: asString(root.ja, path, "ja", { max: 120 }),
      tags,
      practice: asString(root.practice, path, "practice", { max: 40 }),
      lines: parsedLines,
    };
  });

  const orphan = Object.keys(manifestChants).filter((key) => !usedManifestKeys.has(key));
  if (orphan.length > 0) {
    throw new Error(
      `content/chants/_audio.json: 対応する歌詞がない音声があります (${orphan.join(", ")}) — npm run chants:generate で作り直してください`,
    );
  }

  return chants;
}

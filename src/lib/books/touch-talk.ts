/**
 * タッチ＆トーク絵本のスキーマと検証 — issue #155
 *
 * 分岐絵本 (`interactive.ts`) とは別形式。違いは「選択肢で分岐しない」「ページの
 * 中の正解オブジェクトをタッチすると進む」「挿絵が SVG（部品の組み合わせ）」の 3 点。
 * 置き場所は `content/touch-talk/<id>.ts`。
 *
 * このファイルは **実行時の import を持たない** こと（touch-talk-shapes.ts の定数だけ）。
 * Node の type stripping で直接 import して検証するため。
 */

import {
  TOUCH_TALK_BACKGROUNDS,
  TOUCH_TALK_SHAPES,
  type TouchTalkBackgroundId,
  type TouchTalkShapeId,
} from "./touch-talk-shapes.ts";

/** 1 冊のページ数。issue #155 の「10 ページ以内」と、物語として成立する下限 */
export const TOUCH_TALK_MIN_PAGES = 4;
export const TOUCH_TALK_MAX_PAGES = 10;

export const TOUCH_TALK_LEVELS = ["pre-a1", "a1"] as const;
export type TouchTalkLevel = (typeof TOUCH_TALK_LEVELS)[number];

/** 全シーン共通の viewBox。描画もタップ判定もこの座標系 */
export const TOUCH_TALK_VIEWBOX = { width: 720, height: 480 } as const;

/** タップ判定の最小正方形（viewBox 単位）。画面で 44px を下回らない */
export const TOUCH_TALK_MIN_TAP_SIZE = 100;

/** オブジェクト中心同士の最小距離。タップ領域が重ならない */
export const TOUCH_TALK_MIN_OBJECT_SPACING = 130;

/** 中心が画面の端に寄りすぎないための余白 */
export const TOUCH_TALK_OBJECT_MARGIN = 60;

export type TouchTalkObject = {
  id: string;
  shape: TouchTalkShapeId;
  x: number;
  y: number;
  scale: number;
};

export type TouchTalkPage = {
  id: string;
  audioUrl: string;
  englishText: string;
  japaneseText: string;
  prompt: string;
  targetId: string;
  background: TouchTalkBackgroundId;
  objects: TouchTalkObject[];
};

export type TouchTalkBook = {
  id: string;
  /** 日本語の見出し */
  title: string;
  /** 英語のタイトル */
  en: string;
  emoji: string;
  /** 一覧の紹介文 */
  summary: string;
  level: TouchTalkLevel;
  pages: TouchTalkPage[];
};

export type TouchTalkBookSource = { path: string; data: unknown };

const BOOK_ID = /^[a-z][a-z0-9-]*$/;
const OBJECT_ID = /^[a-z][a-z0-9-]*$/;
const SENTENCE_END = /[.!?]["'”’)\]]?$/;
/** ひらがな・カタカナ・かな向けの句読点・全角記号・空白だけを許す（漢字・英字は弾く） */
const KANA_ONLY = /^[぀-ヿ　-〿！？ ]+$/u;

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

function asFiniteNumber(value: unknown, path: string, where: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(path, where, "数値にしてください");
  }
  return value;
}

function asArray(value: unknown, path: string, where: string): unknown[] {
  if (!Array.isArray(value)) fail(path, where, "配列ではありません");
  return value;
}

/** かなだけの文字列を検証する（ナレーションの日本語と指示文に使う） */
function asKana(value: unknown, path: string, where: string, { max }: { max: number }): string {
  const text = asString(value, path, where, { max });
  if (!KANA_ONLY.test(text)) fail(path, where, "ひらがな・カタカナだけで書いてください");
  return text;
}

function rejectUnknownKeys(
  record: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
  where: string,
): void {
  const unknown = Object.keys(record).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) fail(path, where, `未知のフィールド: ${unknown.join(", ")}`);
}

const BOOK_KEYS = ["id", "title", "en", "emoji", "summary", "level", "pages"] as const;
const PAGE_KEYS = [
  "id",
  "audioUrl",
  "englishText",
  "japaneseText",
  "prompt",
  "targetId",
  "background",
  "objects",
] as const;
const OBJECT_KEYS = ["id", "shape", "x", "y", "scale"] as const;

/**
 * 1 冊を検証して返す。**1 か所でも壊れていたら例外**（黙って欠けさせない）。
 */
export function buildTouchTalkBook(source: TouchTalkBookSource): TouchTalkBook {
  const { path, data } = source;
  const root = asObject(data, path, "(root)");
  rejectUnknownKeys(root, BOOK_KEYS, path, "(root)");

  const id = asString(root.id, path, "id", { max: 40 });
  if (!BOOK_ID.test(id)) fail(path, "id", `lower-kebab-case にしてください (${id})`);

  /* ファイル名と id の一致は、音声パスの対応が崩れないための約束 */
  const expected = `${id}.ts`;
  if (path.split("/").pop() !== expected) {
    fail(path, "id", `ファイル名と id が一致しません (${expected})`);
  }

  const level = asString(root.level, path, "level", { max: 12 }) as TouchTalkLevel;
  if (!TOUCH_TALK_LEVELS.includes(level)) {
    fail(path, "level", `${TOUCH_TALK_LEVELS.join(" / ")} のどれかにしてください (${level})`);
  }

  const rawPages = asArray(root.pages, path, "pages");
  if (rawPages.length < TOUCH_TALK_MIN_PAGES || rawPages.length > TOUCH_TALK_MAX_PAGES) {
    fail(
      path,
      "pages",
      `${TOUCH_TALK_MIN_PAGES}〜${TOUCH_TALK_MAX_PAGES} ページにしてください (${rawPages.length})`,
    );
  }

  const { width, height } = TOUCH_TALK_VIEWBOX;
  const margin = TOUCH_TALK_OBJECT_MARGIN;

  const pages = rawPages.map((rawPage, index): TouchTalkPage => {
    const where = `pages[${index}]`;
    const page = asObject(rawPage, path, where);
    rejectUnknownKeys(page, PAGE_KEYS, path, where);

    const pageId = `page-${index + 1}`;
    if (asString(page.id, path, `${where}.id`, { max: 40 }) !== pageId) {
      fail(path, `${where}.id`, `連番のページ id にしてください (${pageId})`);
    }

    const audioUrl = asString(page.audioUrl, path, `${where}.audioUrl`, { max: 160 });
    const expectedAudio = `/audio/books/${id}/${pageId}.mp3`;
    if (audioUrl !== expectedAudio) {
      fail(path, `${where}.audioUrl`, `規約と違います (${audioUrl} / 期待 ${expectedAudio})`);
    }

    const englishText = asString(page.englishText, path, `${where}.englishText`, { max: 160 });
    if (!SENTENCE_END.test(englishText.trim())) {
      fail(path, `${where}.englishText`, ". ! ? のどれかで終えてください");
    }

    const japaneseText = asKana(page.japaneseText, path, `${where}.japaneseText`, { max: 240 });
    const prompt = asKana(page.prompt, path, `${where}.prompt`, { max: 60 });

    const backgroundName = asString(page.background, path, `${where}.background`, { max: 20 });
    if (!(TOUCH_TALK_BACKGROUNDS as readonly string[]).includes(backgroundName)) {
      fail(
        path,
        `${where}.background`,
        `${TOUCH_TALK_BACKGROUNDS.join(" / ")} のどれかにしてください (${backgroundName})`,
      );
    }
    const background = backgroundName as TouchTalkBackgroundId;

    const rawObjects = asArray(page.objects, path, `${where}.objects`);
    if (rawObjects.length < 2 || rawObjects.length > 8) {
      fail(path, `${where}.objects`, `2〜8 個にしてください (${rawObjects.length})`);
    }

    const objects = rawObjects.map((rawObject, objectIndex): TouchTalkObject => {
      const objectWhere = `${where}.objects[${objectIndex}]`;
      const object = asObject(rawObject, path, objectWhere);
      rejectUnknownKeys(object, OBJECT_KEYS, path, objectWhere);

      const objectId = asString(object.id, path, `${objectWhere}.id`, { max: 24 });
      if (!OBJECT_ID.test(objectId)) {
        fail(path, `${objectWhere}.id`, `lower-kebab-case にしてください (${objectId})`);
      }

      const shapeName = asString(object.shape, path, `${objectWhere}.shape`, { max: 24 });
      if (!(shapeName in TOUCH_TALK_SHAPES)) {
        fail(path, `${objectWhere}.shape`, `知らない形です (${shapeName})`);
      }
      const shape = shapeName as TouchTalkShapeId;

      const x = asFiniteNumber(object.x, path, `${objectWhere}.x`);
      if (x < margin || x > width - margin) {
        fail(path, `${objectWhere}.x`, `${margin}〜${width - margin} にしてください (${x})`);
      }
      const y = asFiniteNumber(object.y, path, `${objectWhere}.y`);
      if (y < margin || y > height - margin) {
        fail(path, `${objectWhere}.y`, `${margin}〜${height - margin} にしてください (${y})`);
      }

      let scale = 1;
      if (object.scale !== undefined) {
        scale = asFiniteNumber(object.scale, path, `${objectWhere}.scale`);
        if (scale < 0.5 || scale > 1.5) {
          fail(path, `${objectWhere}.scale`, `0.5〜1.5 にしてください (${scale})`);
        }
      }

      return { id: objectId, shape, x, y, scale };
    });

    if (new Set(objects.map((object) => object.id)).size !== objects.length) {
      fail(path, `${where}.objects`, "id が重複しています");
    }

    /* タップ領域（100 単位の正方形）が重ならないよう、中心同士の距離を守る */
    for (let i = 0; i < objects.length; i += 1) {
      for (let j = i + 1; j < objects.length; j += 1) {
        const a = objects[i];
        const b = objects[j];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (distance < TOUCH_TALK_MIN_OBJECT_SPACING) {
          fail(path, `${where}.objects`, `"${a.id}" と "${b.id}" が近すぎます (距離 ${Math.round(distance)})`);
        }
      }
    }

    const targetId = asString(page.targetId, path, `${where}.targetId`, { max: 24 });
    if (!objects.some((object) => object.id === targetId)) {
      fail(path, `${where}.targetId`, `objects にない id です (${targetId})`);
    }

    return {
      id: pageId,
      audioUrl,
      englishText,
      japaneseText,
      prompt,
      targetId,
      background,
      objects,
    };
  });

  return {
    id,
    title: asString(root.title, path, "title", { max: 80 }),
    en: asString(root.en, path, "en", { max: 60 }),
    emoji: root.emoji === undefined ? "📖" : asString(root.emoji, path, "emoji", { max: 4 }),
    summary: root.summary === undefined ? "" : asString(root.summary, path, "summary", { max: 120 }),
    level,
    pages,
  };
}

/** レジストリ全体を検証する。id の重複は 1 冊ずつでは見つからない */
export function buildTouchTalkBooks(sources: readonly TouchTalkBookSource[]): TouchTalkBook[] {
  const books = sources.map(buildTouchTalkBook);
  if (new Set(books.map((book) => book.id)).size !== books.length) {
    throw new Error("content/touch-talk: 同じ id の絵本が 2 冊以上あります");
  }
  return books;
}

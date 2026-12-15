/**
 * タッチ＆トーク絵本のスキーマと検証 — issue #155 / #158
 *
 * 挿絵は「背景の画像」＋「その上に重ねる モノの画像（白い背景を透明にした PNG）」。
 * どのモノもタッチできて、タッチすると **その画像だけ** が少し大きくなり
 * （背景は動かない）、英単語を表示・読み上げる。
 * ページの **正解（`targetId`）** をタッチすると物語が進む（分岐は無い 1 本道）。
 *
 * 置き場所は `content/touch-talk/<id>.ts`。
 *
 * このファイルは **実行時の import を持たない** こと。
 * Node の type stripping で直接 import して検証するため。
 */

/** 1 冊のページ数。issue #155 の「10 ページ以内」 */
export const TOUCH_TALK_MIN_PAGES = 1;
export const TOUCH_TALK_MAX_PAGES = 10;

export const TOUCH_TALK_LEVELS = ["pre-a1", "a1"] as const;
export type TouchTalkLevel = (typeof TOUCH_TALK_LEVELS)[number];

export type TouchTalkObject = {
  id: string;
  /** 表示・読み上げる英単語 */
  word: string;
  /** 重ねる画像（背景は透明の PNG）。public パス */
  imageUrl: string;
  /** 背景の幅に対する 左端の位置 (%) */
  left: number;
  /** 背景の高さに対する 上端の位置 (%) */
  top: number;
  /** 背景の幅に対する 幅 (%) */
  width: number;
  /** 背景の高さに対する 高さ (%) */
  height: number;
};

export type TouchTalkPage = {
  id: string;
  /** 背景の画像。public パス */
  backgroundUrl: string;
  audioUrl: string;
  englishText: string;
  japaneseText: string;
  prompt: string;
  /** 正解。このオブジェクトをタッチすると物語が進む（最後のページなら読了） */
  targetId: string;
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

/** モノをタップしたときに鳴らす英単語の音声 (public パス) */
export function touchTalkWordAudioPath(bookId: string, objectId: string): string {
  return `/audio/books/${bookId}/words/${objectId}.mp3`;
}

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

/** 0〜100 のパーセント値 */
function asPercent(value: unknown, path: string, where: string): number {
  const n = asFiniteNumber(value, path, where);
  if (n < 0 || n > 100) fail(path, where, `0〜100 にしてください (${n})`);
  return n;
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
  "backgroundUrl",
  "audioUrl",
  "englishText",
  "japaneseText",
  "prompt",
  "targetId",
  "objects",
] as const;
const OBJECT_KEYS = ["id", "word", "imageUrl", "left", "top", "width", "height"] as const;

function overlaps(a: TouchTalkObject, b: TouchTalkObject): boolean {
  return (
    a.left < b.left + b.width &&
    b.left < a.left + a.width &&
    a.top < b.top + b.height &&
    b.top < a.top + a.height
  );
}

/**
 * 1 冊を検証して返す。**1 か所でも壊れていたら例外**（黙って欠けさせない）。
 */
export function buildTouchTalkBook(source: TouchTalkBookSource): TouchTalkBook {
  const { path, data } = source;
  const root = asObject(data, path, "(root)");
  rejectUnknownKeys(root, BOOK_KEYS, path, "(root)");

  const id = asString(root.id, path, "id", { max: 40 });
  if (!BOOK_ID.test(id)) fail(path, "id", `lower-kebab-case にしてください (${id})`);

  /* ファイル名と id の一致は、画像・音声パスの対応が崩れないための約束 */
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

  const pages = rawPages.map((rawPage, index): TouchTalkPage => {
    const where = `pages[${index}]`;
    const page = asObject(rawPage, path, where);
    rejectUnknownKeys(page, PAGE_KEYS, path, where);

    const pageId = `page-${index + 1}`;
    if (asString(page.id, path, `${where}.id`, { max: 40 }) !== pageId) {
      fail(path, `${where}.id`, `連番のページ id にしてください (${pageId})`);
    }

    const backgroundUrl = asString(page.backgroundUrl, path, `${where}.backgroundUrl`, { max: 160 });
    if (!backgroundUrl.startsWith("/books/")) {
      fail(path, `${where}.backgroundUrl`, `public パス (/books/...) にしてください (${backgroundUrl})`);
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

      const word = asString(object.word, path, `${objectWhere}.word`, { max: 40 });

      const imageUrl = asString(object.imageUrl, path, `${objectWhere}.imageUrl`, { max: 160 });
      if (!imageUrl.startsWith("/books/")) {
        fail(path, `${objectWhere}.imageUrl`, `public パス (/books/...) にしてください (${imageUrl})`);
      }

      const left = asPercent(object.left, path, `${objectWhere}.left`);
      const top = asPercent(object.top, path, `${objectWhere}.top`);
      const width = asPercent(object.width, path, `${objectWhere}.width`);
      const height = asPercent(object.height, path, `${objectWhere}.height`);
      if (width <= 0 || height <= 0) fail(path, objectWhere, "width / height は 0 より大きくしてください");
      if (left + width > 100 || top + height > 100) {
        fail(path, objectWhere, "背景の外にはみ出しています");
      }

      return { id: objectId, word, imageUrl, left, top, width, height };
    });

    if (new Set(objects.map((object) => object.id)).size !== objects.length) {
      fail(path, `${where}.objects`, "id が重複しています");
    }

    /* タップ領域が重ならないこと（クリックの取り合いを避ける） */
    for (let i = 0; i < objects.length; i += 1) {
      for (let j = i + 1; j < objects.length; j += 1) {
        if (overlaps(objects[i], objects[j])) {
          fail(path, `${where}.objects`, `"${objects[i].id}" と "${objects[j].id}" のタップ領域が重なっています`);
        }
      }
    }

    /* 正解（targetId）は objects の中の 1 つ。タッチすると物語が進む */
    const targetId = asString(page.targetId, path, `${where}.targetId`, { max: 24 });
    if (!objects.some((object) => object.id === targetId)) {
      fail(path, `${where}.targetId`, `objects にない id です (${targetId})`);
    }

    return {
      id: pageId,
      backgroundUrl,
      audioUrl,
      englishText,
      japaneseText,
      prompt,
      targetId,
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

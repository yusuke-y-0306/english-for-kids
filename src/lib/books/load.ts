/**
 * 絵本の読み込みと検証 — issue #91
 *
 * 置き場所は 2 つに分かれる:
 * - `content/books/<id>.json` … 人が書く (タイトル・ページ・日本語)
 * - `content/books/_audio.json` … `npm run books:generate` が書く (音声パスと長さ)
 *
 * 検証はこの 1 か所に書き、次の 3 経路が同じ規則を通る:
 * - ビルド時 (`src/lib/books/index.ts` → 壊れていれば `next build` が落ちる)
 * - CI (`npm run books:check`)
 * - 単体テスト (`tests/unit/books.test.mjs`)
 *
 * このファイルは **実行時の import を持たない** こと (Node の type stripping で
 * 直接 import して検証するため)。未知語率の検査はここではなく `words.ts` +
 * `scripts/books-check.mjs` (語彙一覧が要るため)。
 */

import { bookAudioPath } from "../audio/book-assets.ts";
import { tokenizeBookText } from "./words.ts";

/** 1 冊のページ数。issue #91 の「8〜12 ページ」をそのまま制約にする */
export const BOOK_MIN_PAGES = 8;
export const BOOK_MAX_PAGES = 12;

/** 1 ページの語数。長い文は子どもが追えないので上限を切る */
export const BOOK_MAX_WORDS_PER_PAGE = 10;

/** CEFR のレベル (語彙の `level` と同じ値だけ許す) */
export const BOOK_LEVELS = ["pre-a1", "a1", "a2"] as const;
export type BookLevel = (typeof BOOK_LEVELS)[number];

export type BookPageAudio = {
  /** public パス。`bookAudioPath()` の値と一致していること */
  src: string;
  durationMs: number;
};

export type BookPage = {
  /** ページの絵 (絵文字 1 つ) */
  emoji: string;
  /** 挿絵の public パス (任意)。無ければ emoji を表示する */
  image?: string;
  /** 表示・読み上げする英文 (1 文) */
  en: string;
  /** 日本語の意味 */
  ja: string;
  /** 表示用の語 (句読点抜き)。将来のハイライト用に持つ */
  tokens: string[];
  audio: BookPageAudio;
};

export type Book = {
  id: string;
  /** 英語のタイトル */
  en: string;
  /** 日本語のタイトル (画面の見出し) */
  title: string;
  emoji: string;
  /** 一言の紹介 (一覧に出す) */
  ja: string;
  tags: string[];
  level: BookLevel;
  pages: BookPage[];
};

export type BookSource = { path: string; data: unknown };

export type BookAudioManifest = {
  voice?: string;
  rate?: string;
  /** edge-tts のピッチ (声の高さ)。絵本の読み聞かせ用 (issue #154) */
  pitch?: string;
  books: Record<string, { pages: unknown[] }>;
};

const BOOK_ID = /^[a-z][a-z0-9-]*$/;
const SENTENCE_END = /[.!?]$/;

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

function asCount(value: unknown, path: string, where: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    fail(path, where, "正の数が必要です");
  }
  return value;
}

/** 任意の public パス (`/` 始まり)。無ければ undefined */
function optionalPublicPath(
  value: Record<string, unknown>,
  key: string,
  path: string,
  where: string,
): string | undefined {
  if (!(key in value)) return undefined;
  const found = value[key];
  if (typeof found !== "string" || found.trim() === "" || !found.startsWith("/")) {
    fail(path, where, `"${key}" は / で始まる public パスにしてください`);
  }
  return found;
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

const BOOK_KEYS = ["id", "en", "title", "emoji", "ja", "tags", "level", "pages"] as const;
const PAGE_KEYS = ["emoji", "en", "ja", "image"] as const;
const AUDIO_PAGE_KEYS = ["src", "durationMs", "text"] as const;

/**
 * 絵本の一覧を組み立てる。**1 冊でも壊れていたら例外** (黙って欠けさせない)。
 */
export function buildBooks(sources: readonly BookSource[], manifest: BookAudioManifest): Book[] {
  const manifestBooks = asObject(manifest.books, "content/books/_audio.json", "books");
  const usedManifestKeys = new Set<string>();

  const books = sources.map((source): Book => {
    const { path, data } = source;
    const root = asObject(data, path, "(root)");
    rejectUnknownKeys(root, BOOK_KEYS, path, "(root)");

    const id = asString(root.id, path, "id", { max: 40 });
    if (!BOOK_ID.test(id)) fail(path, "id", `lower-kebab-case にしてください (${id})`);

    /* ファイル名と id の一致は、音声パスと一覧の対応が崩れないための約束 */
    const expected = `${id}.json`;
    if (path.split("/").pop() !== expected) {
      fail(path, "id", `ファイル名と id が一致しません (${expected})`);
    }

    const tags = asArray(root.tags, path, "tags").map((tag, index) =>
      asString(tag, path, `tags[${index}]`, { max: 24 }),
    );
    if (tags.length === 0 || tags.length > 4) {
      fail(path, "tags", "1〜4 個にしてください");
    }
    if (new Set(tags).size !== tags.length) {
      fail(path, "tags", "重複があります");
    }

    const level = asString(root.level, path, "level", { max: 8 }) as BookLevel;
    if (!BOOK_LEVELS.includes(level)) {
      fail(path, "level", `${BOOK_LEVELS.join(" / ")} のどれかにしてください (${level})`);
    }

    const pages = asArray(root.pages, path, "pages");
    if (pages.length < BOOK_MIN_PAGES || pages.length > BOOK_MAX_PAGES) {
      fail(
        path,
        "pages",
        `${BOOK_MIN_PAGES}〜${BOOK_MAX_PAGES} ページにしてください (${pages.length})`,
      );
    }

    const audioEntry = manifestBooks[id];
    if (audioEntry === undefined) {
      fail(path, "audio", "音声がありません (npm run books:generate を実行してください)");
    }
    usedManifestKeys.add(id);
    const audioPages = asArray(
      asObject(audioEntry, "content/books/_audio.json", `books.${id}`).pages,
      "content/books/_audio.json",
      `books.${id}.pages`,
    );
    if (audioPages.length !== pages.length) {
      fail(
        "content/books/_audio.json",
        `books.${id}.pages`,
        `ページ数が本文と違います (本文 ${pages.length} / 音声 ${audioPages.length})`,
      );
    }

    const parsedPages = pages.map((rawPage, index): BookPage => {
      const where = `pages[${index}]`;
      const page = asObject(rawPage, path, where);
      rejectUnknownKeys(page, PAGE_KEYS, path, where);

      const en = asString(page.en, path, `${where}.en`, { max: 80 });
      if (!SENTENCE_END.test(en.trim())) {
        fail(path, where, "英文は . ! ? のどれかで終えてください (1 ページ 1 文)");
      }
      const tokens = tokenizeBookText(en);
      if (tokens.length === 0) fail(path, where, "英単語がありません");
      if (tokens.length > BOOK_MAX_WORDS_PER_PAGE) {
        fail(path, where, `1 ページ ${BOOK_MAX_WORDS_PER_PAGE} 語までです (${tokens.length})`);
      }

      const rawAudio = asObject(
        audioPages[index],
        "content/books/_audio.json",
        `books.${id}.pages[${index}]`,
      );
      rejectUnknownKeys(
        rawAudio,
        AUDIO_PAGE_KEYS,
        "content/books/_audio.json",
        `books.${id}.pages[${index}]`,
      );

      const src = asString(rawAudio.src, "content/books/_audio.json", `books.${id}.pages[${index}].src`, {
        max: 120,
      });
      const expectedSrc = bookAudioPath(id, index + 1);
      if (src !== expectedSrc) {
        fail(
          "content/books/_audio.json",
          `books.${id}.pages[${index}].src`,
          `音声パスが規約と違います (${src} / 期待 ${expectedSrc})`,
        );
      }
      /* 読み上げた文と、いまの本文が一致しているか。
         本文を直して音声を作り直し忘れると、別のことを読む音声が流れる */
      const spoken = asString(
        rawAudio.text,
        "content/books/_audio.json",
        `books.${id}.pages[${index}].text`,
        { max: 80 },
      );
      if (spoken !== en) {
        fail(
          "content/books/_audio.json",
          `books.${id}.pages[${index}].text`,
          `音声の文が本文と違います — npm run books:generate で作り直してください (${spoken})`,
        );
      }

      return {
        emoji: asString(page.emoji, path, `${where}.emoji`, { max: 8 }),
        image: optionalPublicPath(page, "image", path, where),
        en,
        ja: asString(page.ja, path, `${where}.ja`, { max: 120 }),
        tokens,
        audio: {
          src,
          durationMs: asCount(
            rawAudio.durationMs,
            "content/books/_audio.json",
            `books.${id}.pages[${index}].durationMs`,
          ),
        },
      };
    });

    return {
      id,
      en: asString(root.en, path, "en", { max: 60 }),
      title: asString(root.title, path, "title", { max: 60 }),
      emoji: asString(root.emoji, path, "emoji", { max: 8 }),
      ja: asString(root.ja, path, "ja", { max: 120 }),
      tags,
      level,
      pages: parsedPages,
    };
  });

  if (new Set(books.map((book) => book.id)).size !== books.length) {
    throw new Error("content/books: 同じ id の絵本が 2 冊以上あります");
  }

  const orphan = Object.keys(manifestBooks).filter((key) => !usedManifestKeys.has(key));
  if (orphan.length > 0) {
    throw new Error(
      `content/books/_audio.json: 対応する本文がない音声があります (${orphan.join(", ")}) — npm run books:generate で作り直してください`,
    );
  }

  return books;
}

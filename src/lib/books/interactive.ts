/**
 * 分岐する絵本（インタラクティブ絵本）のスキーマと検証
 *
 * 既存の直線絵本 (`load.ts` / `content/books/<id>.json`) とは別形式。
 * 違いは「選択肢で分岐する」「1 ページに挿絵と読み上げ音声を持つ」の 2 点だけなので、
 * 検証も別ファイルに分けて、既存の `books:check` から両方を呼ぶ。
 *
 * 置き場所は既存に合わせて `content/books/<id>.ts`。
 * `data/` は学習履歴の置き場なので、コンテンツは置かない (docs/books.md)。
 *
 * このファイルは **実行時の import を持たない** こと。
 * Node の type stripping で直接 import して検証するため。
 */

/** 1 ページの重要単語。多すぎると子どもが覚えられない */
export const INTERACTIVE_MIN_VOCABULARY = 2;
export const INTERACTIVE_MAX_VOCABULARY = 3;

/** 1 回の読書で通るページ数。分岐して合流してもこの深さに収める */
export const INTERACTIVE_MAX_PAGES_PER_PLAY = 5;

/** 画像生成 AI に渡すプロンプトの下限。短すぎる指定は絵柄が安定しない */
export const INTERACTIVE_MIN_IMAGE_PROMPT = 40;

export const INTERACTIVE_LEVELS = ["CEFR A1", "CEFR A2", "CEFR B1"] as const;
export type InteractiveLevel = (typeof INTERACTIVE_LEVELS)[number];

export type InteractiveVocabulary = { word: string; meaning: string };

export type InteractiveChoice = {
  /** 画面に出す英文の選択肢 */
  label: string;
  nextPageId: string;
};

export type InteractivePage = {
  id: string;
  imageUrl: string;
  audioUrl: string;
  /** 画像生成 AI (Midjourney / ImageFX) に渡す英語の情景プロンプト */
  imagePrompt: string;
  englishText: string;
  japaneseText: string;
  vocabulary: InteractiveVocabulary[];
  /** 最終ページは省略する */
  choices?: InteractiveChoice[];
};

export type InteractiveBook = {
  id: string;
  title: string;
  /** 一覧に出す絵文字（1 文字） */
  emoji: string;
  /** 一言の紹介（一覧に出す日本語の説明） */
  summary: string;
  level: InteractiveLevel;
  startPageId: string;
  pages: Record<string, InteractivePage>;
};

export type InteractiveBookSource = { path: string; data: unknown };

const BOOK_ID = /^[a-z][a-z0-9-]*$/;
const PAGE_ID = /^page-[a-z0-9]+$/;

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
  { max = 200, min = 1 }: { max?: number; min?: number } = {},
): string {
  if (typeof value !== "string" || value.trim() === "") {
    fail(path, where, "空でない文字列が必要です");
  }
  if (value.trim().length < min) fail(path, where, `${min} 文字以上にしてください`);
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
  if (unknown.length > 0) fail(path, where, `未知のフィールド: ${unknown.join(", ")}`);
}

const BOOK_KEYS = ["id", "title", "emoji", "summary", "level", "startPageId", "pages"] as const;
const PAGE_KEYS = [
  "id",
  "imageUrl",
  "audioUrl",
  "imagePrompt",
  "englishText",
  "japaneseText",
  "vocabulary",
  "choices",
] as const;
const VOCABULARY_KEYS = ["word", "meaning"] as const;
const CHOICE_KEYS = ["label", "nextPageId"] as const;

/**
 * 1 冊を検証して返す。**1 か所でも壊れていたら例外**（黙って欠けさせない）。
 */
export function buildInteractiveBook(source: InteractiveBookSource): InteractiveBook {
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

  const level = asString(root.level, path, "level", { max: 12 }) as InteractiveLevel;
  if (!INTERACTIVE_LEVELS.includes(level)) {
    fail(path, "level", `${INTERACTIVE_LEVELS.join(" / ")} のどれかにしてください (${level})`);
  }

  const rawPages = asObject(root.pages, path, "pages");
  const pageIds = Object.keys(rawPages);
  if (pageIds.length === 0) fail(path, "pages", "ページがありません");

  const pages: Record<string, InteractivePage> = {};

  for (const pageId of pageIds) {
    const where = `pages["${pageId}"]`;
    if (!PAGE_ID.test(pageId)) fail(path, where, `page-<英数字> にしてください (${pageId})`);

    const raw = asObject(rawPages[pageId], path, where);
    rejectUnknownKeys(raw, PAGE_KEYS, path, where);

    if (asString(raw.id, path, `${where}.id`, { max: 40 }) !== pageId) {
      fail(path, `${where}.id`, `キーと id が一致しません (${pageId})`);
    }

    /* 画像と音声は規約どおりの場所に固定する（生成スクリプトと URL を一致させる） */
    const imageUrl = asString(raw.imageUrl, path, `${where}.imageUrl`, { max: 160 });
    const expectedImage = `/books/${id}/${pageId}.webp`;
    if (imageUrl !== expectedImage) {
      fail(path, `${where}.imageUrl`, `規約と違います (${imageUrl} / 期待 ${expectedImage})`);
    }
    const audioUrl = asString(raw.audioUrl, path, `${where}.audioUrl`, { max: 160 });
    const expectedAudio = `/audio/books/${id}/${pageId}.mp3`;
    if (audioUrl !== expectedAudio) {
      fail(path, `${where}.audioUrl`, `規約と違います (${audioUrl} / 期待 ${expectedAudio})`);
    }

    const englishText = asString(raw.englishText, path, `${where}.englishText`, { max: 240 });
    /* 台詞の引用符 (`."`) で終わる文も許す */
    if (!/[.!?]["'”’)\]]?$/.test(englishText.trim())) {
      fail(path, `${where}.englishText`, ". ! ? のどれかで終えてください");
    }

    const rawVocabulary = asArray(raw.vocabulary, path, `${where}.vocabulary`);
    if (
      rawVocabulary.length < INTERACTIVE_MIN_VOCABULARY ||
      rawVocabulary.length > INTERACTIVE_MAX_VOCABULARY
    ) {
      fail(
        path,
        `${where}.vocabulary`,
        `${INTERACTIVE_MIN_VOCABULARY}〜${INTERACTIVE_MAX_VOCABULARY} 語にしてください (${rawVocabulary.length})`,
      );
    }
    const vocabulary = rawVocabulary.map((rawWord, index): InteractiveVocabulary => {
      const wordWhere = `${where}.vocabulary[${index}]`;
      const word = asObject(rawWord, path, wordWhere);
      rejectUnknownKeys(word, VOCABULARY_KEYS, path, wordWhere);
      return {
        word: asString(word.word, path, `${wordWhere}.word`, { max: 40 }),
        meaning: asString(word.meaning, path, `${wordWhere}.meaning`, { max: 60 }),
      };
    });
    const words = vocabulary.map((entry) => entry.word.toLowerCase());
    if (new Set(words).size !== words.length) {
      fail(path, `${where}.vocabulary`, "同じ単語が重複しています");
    }

    const choices =
      raw.choices === undefined
        ? undefined
        : asArray(raw.choices, path, `${where}.choices`).map((rawChoice, index): InteractiveChoice => {
            const choiceWhere = `${where}.choices[${index}]`;
            const choice = asObject(rawChoice, path, choiceWhere);
            rejectUnknownKeys(choice, CHOICE_KEYS, path, choiceWhere);
            return {
              label: asString(choice.label, path, `${choiceWhere}.label`, { max: 80 }),
              nextPageId: asString(choice.nextPageId, path, `${choiceWhere}.nextPageId`, { max: 40 }),
            };
          });

    if (choices !== undefined && choices.length !== 2) {
      fail(path, `${where}.choices`, `選択肢は 2 つにしてください (${choices.length})`);
    }
    if (choices !== undefined && new Set(choices.map((c) => c.label)).size !== 2) {
      fail(path, `${where}.choices`, "選択肢のラベルが重複しています");
    }
    for (const [index, choice] of (choices ?? []).entries()) {
      if (rawPages[choice.nextPageId] === undefined) {
        fail(
          path,
          `${where}.choices[${index}].nextPageId`,
          `存在しないページを指しています (${choice.nextPageId})`,
        );
      }
    }

    pages[pageId] = {
      id: pageId,
      imageUrl,
      audioUrl,
      imagePrompt: asString(raw.imagePrompt, path, `${where}.imagePrompt`, {
        max: 1600,
        min: INTERACTIVE_MIN_IMAGE_PROMPT,
      }),
      englishText,
      japaneseText: asString(raw.japaneseText, path, `${where}.japaneseText`, { max: 240 }),
      vocabulary,
      ...(choices === undefined ? {} : { choices }),
    };
  }

  const startPageId = asString(root.startPageId, path, "startPageId", { max: 40 });
  if (pages[startPageId] === undefined) {
    fail(path, "startPageId", `存在しないページです (${startPageId})`);
  }

  walk(path, pages, startPageId);

  return {
    id,
    title: asString(root.title, path, "title", { max: 80 }),
    /* 一覧の見た目用。省略しても読める（追加を強制しない） */
    emoji: root.emoji === undefined ? "📖" : asString(root.emoji, path, "emoji", { max: 4 }),
    summary: root.summary === undefined ? "" : asString(root.summary, path, "summary", { max: 120 }),
    level,
    startPageId,
    pages,
  };
}

/**
 * 分岐グラフをたどる。見たいのは 3 つ。
 *
 * 1. 行き止まりがないこと（最終ページ以外は必ず 2 択を持つ）
 * 2. 一周しないこと（同じページに戻る選択肢は子どもを迷わせる）
 * 3. 1 回の読書が `INTERACTIVE_MAX_PAGES_PER_PLAY` ページに収まること
 * 4. すべてのページが start から到達できること（書いたけど出ないページを作らない）
 */
function walk(
  path: string,
  pages: Record<string, InteractivePage>,
  startPageId: string,
): void {
  const visited = new Set<string>();

  const visit = (pageId: string, depth: number, trail: string[]): void => {
    const page = pages[pageId];
    if (page === undefined) fail(path, "choices", `存在しないページです (${pageId})`);
    if (trail.includes(pageId)) {
      fail(path, "choices", `選択肢が一周しています (${[...trail, pageId].join(" → ")})`);
    }
    if (depth > INTERACTIVE_MAX_PAGES_PER_PLAY) {
      fail(
        path,
        "choices",
        `${INTERACTIVE_MAX_PAGES_PER_PLAY} ページを超えました (${[...trail, pageId].join(" → ")})`,
      );
    }
    visited.add(pageId);

    const choices = page.choices;
    if (choices === undefined) return;
    if (depth === INTERACTIVE_MAX_PAGES_PER_PLAY) {
      fail(
        path,
        `pages["${pageId}"].choices`,
        `${INTERACTIVE_MAX_PAGES_PER_PLAY} ページ目は最終ページにしてください`,
      );
    }
    for (const choice of choices) visit(choice.nextPageId, depth + 1, [...trail, pageId]);
  };

  visit(startPageId, 1, []);

  const unreachable = Object.keys(pages).filter((pageId) => !visited.has(pageId));
  if (unreachable.length > 0) {
    fail(path, "pages", `start から到達できないページがあります (${unreachable.join(", ")})`);
  }
}

/** レジストリ全体を検証する。id の重複は 1 冊ずつでは見つからない */
export function buildInteractiveBooks(sources: readonly InteractiveBookSource[]): InteractiveBook[] {
  const books = sources.map(buildInteractiveBook);
  if (new Set(books.map((book) => book.id)).size !== books.length) {
    throw new Error("content/books: 同じ id の分岐絵本が 2 冊以上あります");
  }
  return books;
}

/** 1 冊あたりのエンディング数（最終ページの数）。一覧の表示に使う */
export function endingCountOf(book: InteractiveBook): number {
  return Object.values(book.pages).filter((page) => page.choices === undefined).length;
}

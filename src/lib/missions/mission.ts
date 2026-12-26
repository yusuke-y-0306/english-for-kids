/**
 * ミッションのスキーマと検証 — issue #177
 *
 * 「お客さんの英語を聞く → 3 枚の絵カードから選ぶ」を 4 回くりかえす 2 分ミッション。
 * 置き場所は `content/missions/<id>.ts`。
 *
 * このファイルは **実行時の import を持たない** こと。
 * Node の type stripping で直接 import して検証するため。
 */

export const MISSION_STEP_COUNT = 4;
/** 1 問に出す絵カードの数（正解 1 + まちがい 2） */
export const MISSION_CHOICE_COUNT = 3;

export const BUDDY_LINE_IDS = ["intro", "ask", "correct", "wrong", "end"] as const;
export type BuddyLineId = (typeof BUDDY_LINE_IDS)[number];

/**
 * 単語の区分 — issue #184 の条件。
 * 選択肢の単語は Cambridge Pre A1 Starters / A1 Movers のもの。それ以外は、
 * 日本でカタカナ語として定着している身近な物の名前に限り、理由を書いて例外にする。
 * リスト全体はリポジトリに持たない (再利用条件が未確認のため)。
 */
export type MissionVocab =
  | { list: "starters" | "movers" }
  | { list: "exception"; reason: string };

export type MissionItem = {
  id: string;
  vocab: MissionVocab;
  /** 似た品物のまとまり（ハンバーガーの具ちがいなど）。まちがいの候補を、同じまとまりから先に出す */
  group?: string;
  /** 表示・読み上げる英単語 */
  word: string;
  /** 日本語（かな）。「milk は ぎゅうにゅう だよ」に使う */
  ja: string;
  /** 絵カードの画像（背景が透明の PNG）。public パス */
  imageUrl: string;
  /** 単語の音声。public パス */
  wordAudioUrl: string;
};

/** 片づけのように、選んだ物を置く場所 — issue #189 */
export type MissionPlace = {
  /** 家具の絵（背景が透明） */
  furnitureUrl: string;
  position: "on" | "under" | "in";
  /** 家具の名前（かな）。絵の代替テキストに使う */
  name: string;
};

export type MissionStep = {
  place?: MissionPlace;
  /** この問いが終わると、お客さんが着替える絵（背景が透明）— issue #188 */
  wearUrl?: string;
  id: string;
  /** 正解のアイテム id */
  targetId: string;
  /** お客さんのセリフ（英語） */
  english: string;
  audioUrl: string;
};

export type BuddyLine = {
  /** かなだけの短い一言（画面に出し、同じ文を音声でも読み上げる） */
  text: string;
  audioUrl: string;
};

/** 料理のように、正解を渡すごとに出来上がっていくもの — issue #186 */
export type MissionDish = {
  /** 材料がたまる入れ物（なべ）の絵 */
  potUrl: string;
  /** 全部そろったら出てくる絵（カレー） */
  resultUrl: string;
  /** 出来上がりの名前（かな）。絵の代替テキストにも使う */
  name: string;
};

export type Mission = {
  id: string;
  title: string;
  en: string;
  /** ミッション一覧に出す絵。public パス */
  coverUrl: string;
  /** ミッション一覧の一言（かな） */
  summary: string;
  /** ゲーム画面の背景。public パス */
  backgroundUrl: string;
  /** あるミッションだけ、出来上がっていく様子を見せる */
  dish?: MissionDish;
  items: MissionItem[];
  steps: MissionStep[];
  buddy: Record<BuddyLineId, BuddyLine>;
};

export type MissionSource = { path: string; data: unknown };

/** お客さんのセリフの音声 (public パス) */
export function missionStepAudioPath(missionId: string, stepNumber: number): string {
  return `/audio/missions/${missionId}/step-${stepNumber}.mp3`;
}

/** バディの一言の音声 (public パス) */
export function missionBuddyAudioPath(missionId: string, line: BuddyLineId): string {
  return `/audio/missions/${missionId}/buddy-${line}.mp3`;
}

const MISSION_ID = /^[a-z][a-z0-9-]*$/;
const ITEM_ID = /^[a-z][a-z0-9-]*$/;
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

function asArray(value: unknown, path: string, where: string): unknown[] {
  if (!Array.isArray(value)) fail(path, where, "配列ではありません");
  return value;
}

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

const MISSION_KEYS = ["id", "title", "en", "coverUrl", "summary", "backgroundUrl", "dish", "items", "steps", "buddy"] as const;
const ITEM_KEYS = ["id", "word", "ja", "imageUrl", "wordAudioUrl", "vocab", "group"] as const;
const STEP_KEYS = ["id", "targetId", "english", "audioUrl", "wearUrl", "place"] as const;
const BUDDY_KEYS = ["text", "audioUrl"] as const;

function asVocab(value: unknown, path: string, where: string): MissionVocab {
  const vocab = asObject(value, path, where);
  if (vocab.list === "starters" || vocab.list === "movers") {
    rejectUnknownKeys(vocab, ["list"], path, where);
    return { list: vocab.list };
  }
  if (vocab.list !== "exception") {
    fail(path, `${where}.list`, "starters / movers / exception のいずれかにしてください");
  }
  rejectUnknownKeys(vocab, ["list", "reason"], path, where);
  return { list: "exception", reason: asString(vocab.reason, path, `${where}.reason`, { max: 80 }) };
}

const ITEM_IMAGE = /^\/(books\/.+\.png|missions\/.+\.webp)$/;
const WORD_AUDIO = /^\/audio\/(books|missions)\/.+\.mp3$/;

function asPublicPath(value: unknown, path: string, where: string): string {
  const url = asString(value, path, where, { max: 160 });
  if (!url.startsWith("/")) fail(path, where, "public パスにしてください");
  return url;
}

function asDish(value: unknown, path: string): MissionDish {
  const dish = asObject(value, path, "dish");
  rejectUnknownKeys(dish, ["potUrl", "resultUrl", "name"], path, "dish");
  return {
    potUrl: asPublicPath(dish.potUrl, path, "dish.potUrl"),
    resultUrl: asPublicPath(dish.resultUrl, path, "dish.resultUrl"),
    name: asKana(dish.name, path, "dish.name", { max: 20 }),
  };
}

function asPlace(value: unknown, path: string, where: string): MissionPlace {
  const place = asObject(value, path, where);
  rejectUnknownKeys(place, ["furnitureUrl", "position", "name"], path, where);
  const { position } = place;
  if (position !== "on" && position !== "under" && position !== "in") {
    fail(path, `${where}.position`, "on / under / in のいずれかにしてください");
  }
  return {
    furnitureUrl: asPublicPath(place.furnitureUrl, path, `${where}.furnitureUrl`),
    position,
    name: asKana(place.name, path, `${where}.name`, { max: 20 }),
  };
}

/**
 * 1 つのミッションを検証して返す。**1 か所でも壊れていたら例外**（黙って欠けさせない）。
 */
export function buildMission(source: MissionSource): Mission {
  const { path, data } = source;
  const root = asObject(data, path, "(root)");
  rejectUnknownKeys(root, MISSION_KEYS, path, "(root)");

  const id = asString(root.id, path, "id", { max: 40 });
  if (!MISSION_ID.test(id)) fail(path, "id", `lower-kebab-case にしてください (${id})`);
  if (path.split("/").pop() !== `${id}.ts`) {
    fail(path, "id", `ファイル名と id が一致しません (${id}.ts)`);
  }

  const title = asString(root.title, path, "title", { max: 80 });
  const en = asString(root.en, path, "en", { max: 60 });

  const coverUrl = asPublicPath(root.coverUrl, path, "coverUrl");
  const backgroundUrl = asPublicPath(root.backgroundUrl, path, "backgroundUrl");
  const dish = root.dish === undefined ? undefined : asDish(root.dish, path);
  const summary = asKana(root.summary, path, "summary", { max: 40 });

  const rawItems = asArray(root.items, path, "items");
  if (rawItems.length < MISSION_CHOICE_COUNT) {
    fail(path, "items", `${MISSION_CHOICE_COUNT} 個以上にしてください (${rawItems.length})`);
  }
  const items = rawItems.map((rawItem, index): MissionItem => {
    const where = `items[${index}]`;
    const item = asObject(rawItem, path, where);
    rejectUnknownKeys(item, ITEM_KEYS, path, where);

    const itemId = asString(item.id, path, `${where}.id`, { max: 24 });
    if (!ITEM_ID.test(itemId)) {
      fail(path, `${where}.id`, `lower-kebab-case にしてください (${itemId})`);
    }
    const imageUrl = asString(item.imageUrl, path, `${where}.imageUrl`, { max: 160 });
    if (!ITEM_IMAGE.test(imageUrl)) {
      fail(path, `${where}.imageUrl`, `public パス (/books/....png か /missions/....webp) にしてください (${imageUrl})`);
    }
    const wordAudioUrl = asString(item.wordAudioUrl, path, `${where}.wordAudioUrl`, { max: 160 });
    if (!WORD_AUDIO.test(wordAudioUrl)) {
      fail(
        path,
        `${where}.wordAudioUrl`,
        `public パス (/audio/books/ か /audio/missions/ の mp3) にしてください (${wordAudioUrl})`,
      );
    }
    return {
      id: itemId,
      word: asString(item.word, path, `${where}.word`, { max: 40 }),
      ja: asKana(item.ja, path, `${where}.ja`, { max: 20 }),
      imageUrl,
      wordAudioUrl,
      vocab: asVocab(item.vocab, path, `${where}.vocab`),
      group: item.group === undefined ? undefined : asString(item.group, path, `${where}.group`, { max: 20 }),
    };
  });
  if (new Set(items.map((item) => item.id)).size !== items.length) {
    fail(path, "items", "id が重複しています");
  }

  const rawSteps = asArray(root.steps, path, "steps");
  if (rawSteps.length !== MISSION_STEP_COUNT) {
    fail(path, "steps", `${MISSION_STEP_COUNT} 問にしてください (${rawSteps.length})`);
  }
  const steps = rawSteps.map((rawStep, index): MissionStep => {
    const where = `steps[${index}]`;
    const step = asObject(rawStep, path, where);
    rejectUnknownKeys(step, STEP_KEYS, path, where);

    const stepId = `step-${index + 1}`;
    if (asString(step.id, path, `${where}.id`, { max: 20 }) !== stepId) {
      fail(path, `${where}.id`, `連番の id にしてください (${stepId})`);
    }
    const targetId = asString(step.targetId, path, `${where}.targetId`, { max: 24 });
    if (!items.some((item) => item.id === targetId)) {
      fail(path, `${where}.targetId`, `items にない id です (${targetId})`);
    }
    const english = asString(step.english, path, `${where}.english`, { max: 80 });
    if (!SENTENCE_END.test(english.trim())) {
      fail(path, `${where}.english`, ". ! ? のどれかで終えてください");
    }
    const audioUrl = asString(step.audioUrl, path, `${where}.audioUrl`, { max: 160 });
    const expected = missionStepAudioPath(id, index + 1);
    if (audioUrl !== expected) {
      fail(path, `${where}.audioUrl`, `規約と違います (${audioUrl} / 期待 ${expected})`);
    }
    const wearUrl =
      step.wearUrl === undefined ? undefined : asPublicPath(step.wearUrl, path, `${where}.wearUrl`);
    const place = step.place === undefined ? undefined : asPlace(step.place, path, `${where}.place`);
    return { id: stepId, targetId, english, audioUrl, wearUrl, place };
  });

  const rawBuddy = asObject(root.buddy, path, "buddy");
  rejectUnknownKeys(rawBuddy, BUDDY_LINE_IDS, path, "buddy");
  const buddy = {} as Record<BuddyLineId, BuddyLine>;
  for (const line of BUDDY_LINE_IDS) {
    const where = `buddy.${line}`;
    const entry = asObject(rawBuddy[line], path, where);
    rejectUnknownKeys(entry, BUDDY_KEYS, path, where);
    const audioUrl = asString(entry.audioUrl, path, `${where}.audioUrl`, { max: 160 });
    const expected = missionBuddyAudioPath(id, line);
    if (audioUrl !== expected) {
      fail(path, `${where}.audioUrl`, `規約と違います (${audioUrl} / 期待 ${expected})`);
    }
    buddy[line] = { text: asKana(entry.text, path, `${where}.text`, { max: 40 }), audioUrl };
  }

  return { id, title, en, coverUrl, summary, backgroundUrl, dish, items, steps, buddy };
}

/** レジストリ全体を検証する。id の重複は 1 つずつでは見つからない */
export function buildMissions(sources: readonly MissionSource[]): Mission[] {
  const missions = sources.map(buildMission);
  if (new Set(missions.map((mission) => mission.id)).size !== missions.length) {
    throw new Error("content/missions: 同じ id のミッションが 2 つ以上あります");
  }
  return missions;
}

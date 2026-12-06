/**
 * 定型フレーズ／ミニ会話のタスク生成 — issue #90
 *
 * 「I like ___」「Can I have ___?」「Where is the ___?」のような**文の型**を
 * 語彙（名詞・形容詞）に差し替えるだけで、単語ならべかえタスクを掛け算で増やす。
 * 判定は既存の `GrammarChecker` に任せる（複数の正解を許容する）。
 *
 * この module は **実行時の import を持たない**（`phonics.ts` と同じ流儀）ので、
 * `node --test` の型ストリッピングで直接 import して境界を固定できる。
 *
 * 生成は**決定的**（乱数を使わない）— 同じ入力なら同じタスク・同じ ID を返す。
 * シャッフルは画面側（`seededShuffle`）がクライアントで行う。
 */

/**
 * この層が知っている単語の最小形（`words.ts` の `Word` がそのまま渡せる）。
 * 使うのは `pos === "noun"` と `pos === "adjective"` だけ。
 */
export type ConversationWord = {
  id: string;
  en: string;
  ja: string;
  emoji: string;
  pos: string;
};

/** 文法パターン（`grammar/types.ts` の `GrammarPattern` と同じ形） */
export type Pattern = {
  id: string;
  tokens: string[];
  slots: Record<string, string[] | string[][]>;
};

/** 生成されるタスク（`sentences.ts` の `Task` と同じ形） */
export type GeneratedTask = {
  id: string;
  /** 相手の絵文字 */
  emoji: string;
  /** 相手の名前 */
  speaker: string;
  /** 場面の絵文字 */
  scene: string;
  /** 相手の発言（英語） */
  prompt: string;
  /** 相手の発言のやさしい日本語 */
  promptJa: string;
  /** ヒント（単語の意味など） */
  hintJa: string;
  /** 単語カード（5〜10枚） */
  words: string[];
  /** このタスクで「正しい文」とみなす文型 */
  patterns: Pattern[];
  /** 正解したときのお返事 */
  reply: string;
  /** お返事の絵文字 */
  replyEmoji: string;
};

type SlotRole = "noun" | "adjective";

type PhraseTemplate = {
  id: string;
  prompt: string;
  promptJa: string;
  hintJa: string;
  /** 文の骨組み。`<slot>` はスロット、それ以外はリテラル（大文字小文字は無視） */
  tokens: string[];
  /** 固定スロットの値（subject / article など）。語彙に依存しない */
  fixed: Record<string, string[]>;
  /** 語彙スロット → 品詞。この穴に語彙を差し替える */
  vocab: Record<string, SlotRole>;
  /** 固定カード（表示用のケーシング済み）。語彙カードとダミーは生成時に足す */
  cards: string[];
  /** 正解には使わないダミーカード（語彙に依存しない） */
  distractors: string[];
  reply: string;
  replyEmoji: string;
};

export const PHRASE_TEMPLATES: PhraseTemplate[] = [
  {
    id: "like",
    prompt: "What do you like?",
    promptJa: "なにが すき？",
    hintJa: "I like ... = わたしは ... が すき",
    tokens: ["<subject>", "like", "<noun>"],
    fixed: { subject: ["I"] },
    vocab: { noun: "noun" },
    cards: ["I", "like"],
    // 「I likes」のような 3 単現のまちがいを選べるようにする
    distractors: ["likes"],
    reply: "I like it too!",
    replyEmoji: "💛",
  },
  {
    id: "have",
    prompt: "What do you have?",
    promptJa: "なにを もっている？",
    hintJa: "I have ... = わたしは ... を もっている / an は 母音のまえ",
    tokens: ["<subject>", "have", "<article>", "<noun>"],
    fixed: { subject: ["I"], article: ["a", "an"] },
    vocab: { noun: "noun" },
    cards: ["I", "have", "a", "an"],
    distractors: ["has"],
    reply: "That's nice!",
    replyEmoji: "👍",
  },
  {
    id: "request",
    prompt: "What do you want?",
    promptJa: "なにが ほしい？",
    hintJa: "Can I have ...? = ... を もらえますか",
    tokens: ["can", "<subject>", "have", "<article>", "<noun>"],
    fixed: { subject: ["I"], article: ["a", "an"] },
    vocab: { noun: "noun" },
    cards: ["Can", "I", "have", "a", "an"],
    distractors: ["want"],
    reply: "Sure! Here you are.",
    replyEmoji: "🎁",
  },
  {
    id: "where",
    prompt: "Where is it?",
    promptJa: "どこに ある？",
    hintJa: "Where is the ...? = ... は どこ？",
    tokens: ["where", "is", "the", "<noun>"],
    fixed: {},
    vocab: { noun: "noun" },
    cards: ["Where", "is", "the"],
    distractors: ["a"],
    reply: "Found it!",
    replyEmoji: "🔍",
  },
  {
    id: "describe",
    prompt: "What is it like?",
    promptJa: "どんな かんじ？",
    hintJa: "This is a ... = これは ... です / an は 母音のまえ",
    tokens: ["this", "is", "<article>", "<adj>", "<noun>"],
    fixed: { article: ["a", "an"] },
    vocab: { adj: "adjective", noun: "noun" },
    cards: ["This", "is", "a", "an"],
    distractors: ["the"],
    reply: "Wow, I see!",
    replyEmoji: "✨",
  },
];

type Turn = {
  /** 使うテンプレート id */
  template: string;
  /** 名詞を引くカテゴリ id（語彙から自動的に選ぶ） */
  nouns: string[];
  /** 形容詞を引くカテゴリ id（describe 用） */
  adjectives?: string[];
};

type Scene = {
  id: string;
  /** 場面の絵文字 */
  emoji: string;
  /** 相手の名前 */
  speaker: string;
  /** 相手の絵文字 */
  speakerEmoji: string;
  /** 4 ターンのミニ会話（相手の発言 → 子どもが返す） */
  turns: Turn[];
};

export const SCENES: Scene[] = [
  {
    id: "classroom",
    emoji: "🏫",
    speaker: "Teacher Emma",
    speakerEmoji: "🧑‍🏫",
    turns: [
      { template: "like", nouns: ["school", "home"] },
      { template: "have", nouns: ["school"] },
      { template: "where", nouns: ["school", "home"] },
      { template: "describe", nouns: ["school"], adjectives: ["adjectives", "colors"] },
    ],
  },
  {
    id: "store",
    emoji: "🛒",
    speaker: "Shopkeeper Anna",
    speakerEmoji: "🧑‍🌾",
    turns: [
      { template: "request", nouns: ["food", "clothes"] },
      { template: "like", nouns: ["food"] },
      { template: "have", nouns: ["clothes"] },
      { template: "describe", nouns: ["clothes"], adjectives: ["colors"] },
    ],
  },
  {
    id: "park",
    emoji: "🌳",
    speaker: "Friend Leo",
    speakerEmoji: "🧒",
    turns: [
      { template: "like", nouns: ["animals", "sports"] },
      { template: "have", nouns: ["sports"] },
      { template: "where", nouns: ["sports", "vehicles"] },
      { template: "describe", nouns: ["animals"], adjectives: ["adjectives"] },
    ],
  },
  {
    id: "introduction",
    emoji: "👋",
    speaker: "New Friend Mia",
    speakerEmoji: "🧒",
    turns: [
      { template: "describe", nouns: ["family"], adjectives: ["adjectives"] },
      { template: "like", nouns: ["animals", "food"] },
      { template: "have", nouns: ["family"] },
      { template: "where", nouns: ["home"] },
    ],
  },
  {
    id: "weather",
    emoji: "🌤️",
    speaker: "Lily",
    speakerEmoji: "🧒",
    turns: [
      { template: "where", nouns: ["weather"] },
      { template: "like", nouns: ["weather"] },
      { template: "describe", nouns: ["weather"], adjectives: ["adjectives", "colors"] },
      { template: "where", nouns: ["weather"] },
    ],
  },
  {
    id: "family",
    emoji: "🏡",
    speaker: "Grandma Rose",
    speakerEmoji: "👵",
    turns: [
      { template: "like", nouns: ["family"] },
      { template: "have", nouns: ["family"] },
      { template: "describe", nouns: ["family"], adjectives: ["adjectives"] },
      { template: "where", nouns: ["home"] },
    ],
  },
  {
    id: "directions",
    emoji: "🗾",
    speaker: "A Tourist",
    speakerEmoji: "🧑‍💼",
    turns: [
      { template: "where", nouns: ["school", "home", "vehicles"] },
      { template: "request", nouns: ["food"] },
      { template: "like", nouns: ["home"] },
      { template: "have", nouns: ["vehicles"] },
    ],
  },
  {
    id: "restaurant",
    emoji: "🍽️",
    speaker: "Waiter Sam",
    speakerEmoji: "🧑‍🍳",
    turns: [
      { template: "request", nouns: ["food"] },
      { template: "like", nouns: ["food"] },
      { template: "have", nouns: ["food"] },
      { template: "describe", nouns: ["food"], adjectives: ["adjectives"] },
    ],
  },
  {
    id: "zoo",
    emoji: "🦁",
    speaker: "Zookeeper Ben",
    speakerEmoji: "👨‍🌾",
    turns: [
      { template: "like", nouns: ["animals"] },
      { template: "describe", nouns: ["animals"], adjectives: ["adjectives", "colors"] },
      { template: "where", nouns: ["animals"] },
      { template: "like", nouns: ["animals"] },
    ],
  },
  {
    id: "birthday",
    emoji: "🎂",
    speaker: "Ken",
    speakerEmoji: "🧒",
    turns: [
      { template: "like", nouns: ["food", "clothes"] },
      { template: "request", nouns: ["food"] },
      { template: "have", nouns: ["clothes", "home"] },
      { template: "describe", nouns: ["food"], adjectives: ["colors"] },
    ],
  },
];

/** 1 場面あたりのターン数（issue #90 の「4 ターン」） */
export const TURNS_PER_SCENE = 4;

const SLOT_RE = /^<([a-z0-9_]+)>$/;

function slotName(token: string): string | null {
  const match = SLOT_RE.exec(token);
  return match ? match[1] : null;
}

function sortById<T extends { id: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.id.localeCompare(b.id));
}

function dedupe(words: readonly string[]): string[] {
  return [...new Set(words)];
}

/** `count` 個を、`offset` から回転しながら重複なく選ぶ（決定的） */
function takeRotating<T>(pool: readonly T[], count: number, offset: number): T[] {
  if (pool.length === 0) return [];
  const out: T[] = [];
  for (let i = 0; i < count; i += 1) {
    const item = pool[(offset + i) % pool.length];
    if (!out.includes(item)) out.push(item);
  }
  return out;
}

/** 語の id（`<category>/<slug>`）のカテゴリ部分だけを見て絞る */
function filterByCategories(
  words: readonly ConversationWord[],
  categoryIds: readonly string[],
): ConversationWord[] {
  const set = new Set(categoryIds);
  return words.filter((word) => set.has(word.id.split("/")[0] ?? ""));
}

/**
 * 語彙プールからタスクを生成する（決定的）。
 *
 * 1 タスク = 「相手の発言（prompt）」+「単語カード」+「文法パターン」。
 * 語彙スロット（noun / adj）には**その場面が引いたカテゴリの全語**を入れるので、
 * 語彙を増やすと正解になりうる文（出題パターン）がコード変更なしで増える。
 */
export function generateTasks(
  words: readonly ConversationWord[],
): GeneratedTask[] {
  const nouns = sortById(words.filter((word) => word.pos === "noun"));
  const adjectives = sortById(words.filter((word) => word.pos === "adjective"));

  const templates = new Map(PHRASE_TEMPLATES.map((template) => [template.id, template]));
  const tasks: GeneratedTask[] = [];

  SCENES.forEach((scene, sceneIndex) => {
    scene.turns.forEach((turn, turnIndex) => {
      const template = templates.get(turn.template);
      if (!template) throw new Error(`unknown template "${turn.template}"`);

      const globalIndex = sceneIndex * TURNS_PER_SCENE + turnIndex;
      const nounPool = filterByCategories(nouns, turn.nouns);
      const adjPool = turn.adjectives
        ? filterByCategories(adjectives, turn.adjectives)
        : adjectives;

      // カードに載せるフィル語（回転で決定的に選ぶ）。語彙スロットは全語を使う。
      const fillNouns = takeRotating(nounPool, template.vocab.noun ? 3 : 0, globalIndex);
      const fillAdjs = takeRotating(adjPool, template.vocab.adj ? 2 : 0, globalIndex);

      const slots: Record<string, string[]> = { ...template.fixed };
      if (template.vocab.noun) slots[template.vocab.noun] = nounPool.map((word) => word.en);
      if (template.vocab.adj) slots[template.vocab.adj] = adjPool.map((word) => word.en);

      const id = `${scene.id}:${turnIndex}:${template.id}`;

      tasks.push({
        id,
        emoji: scene.speakerEmoji,
        speaker: scene.speaker,
        scene: scene.emoji,
        prompt: template.prompt,
        promptJa: template.promptJa,
        hintJa: template.hintJa,
        words: dedupe([
          ...template.cards,
          ...fillNouns.map((word) => word.en),
          ...fillAdjs.map((word) => word.en),
          ...template.distractors,
        ]),
        patterns: [{ id, tokens: template.tokens, slots }],
        reply: template.reply,
        replyEmoji: template.replyEmoji,
      });
    });
  });

  return tasks;
}

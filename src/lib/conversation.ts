/**
 * 定型フレーズ／ミニ会話のタスク生成 — issue #90
 *
 * 「I like ___」「Can I have ___?」「Where is the ___?」のような**文の型**を
 * 語彙（名詞・形容詞）に差し替えるだけで、単語ならべかえタスクを掛け算で増やす。
 * 判定は `sentence-validation.ts` の `validateSentence` に任せる（#170）。
 * 各テンプレートが単語カードの role・chunkRules・validSentenceRegex を持ち、
 * 語彙を差し替えても・副詞の位置が変わっても正解にできる。
 *
 * この module は **実行時の import を持たない**（`phonics.ts` と同じ流儀）ので、
 * `node --test` の型ストリッピングで直接 import して境界を固定できる。
 *
 * 判定用の型（WordItem / ChunkRule）は `grammar/sentence-validation.ts` と共有する。
 *
 * 生成は**決定的**（乱数を使わない）— 同じ入力なら同じタスク・同じ ID を返す。
 * シャッフルは画面側（`seededShuffle`）がクライアントで行う。
 */

/**
 * この層が知っている単語の最小形（`words.ts` の `Word` がそのまま渡せる）。
 * 使うのは `pos === "noun"` と `pos === "adjective"` だけ。
 */
import type { ChunkRule, WordItem } from "./grammar/sentence-validation.ts";

export type ConversationWord = {
  id: string;
  en: string;
  ja: string;
  emoji: string;
  pos: string;
};

/** 単語カード。role は文型判定（sentence-validation.ts）で使う */
export type CardSpec = { text: string; role: string; required?: boolean };

type PhraseTemplate = {
  id: string;
  prompt: string;
  promptJa: string;
  hintJa: string;
  /** 固定カード。required: true は回答に必ず必要 */
  cards: CardSpec[];
  /** 語彙スロット → その role。空きスロットは語彙を足さない */
  vocab: { noun?: string; adj?: string };
  /** 正解には使わないダミーカード（役割を変えて文型に合わなくする） */
  distractors: CardSpec[];
  /**
   * 語彙スロットの先頭の名詞を「指しているもの」として扱う。
   * その名詞カードを必須にし、prompt / promptJa の `{noun}` / `{nounJa}` を置き換える。
   */
  referenceNoun?: boolean;
  /** 指している名詞の絵文字を問い（promptEmoji）に出す */
  showReferenceEmoji?: boolean;
  /** role を "-" で連結した列に適用する句の圧縮ルール（定義順） */
  chunkRules: ChunkRule[];
  /** 圧縮後のタグ列にマッチさせる文型 */
  validSentenceRegex: string;
  /**
   * 子供が組み立てるのが「質問文」のテンプレート（#174）。
   * prompt には**その質問に対する答え**を置き、答えから質問を組み立てさせる。
   */
  buildQuestion?: boolean;
  reply: string;
  replyEmoji: string;
};

/** 生成されるタスク（表示用の情報＋判定に使う words / chunkRules / validSentenceRegex） */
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
  /** 問いが指しているものの絵文字（describe の「What is this?」など） */
  promptEmoji?: string;
  /** 相手の発言のやさしい日本語 */
  promptJa: string;
  /** ヒント（単語の意味など） */
  hintJa: string;
  /** 単語カード（role・required 付き） */
  words: WordItem[];
  /** 句の圧縮ルール */
  chunkRules: ChunkRule[];
  /** 正しい文型（圧縮後のタグ列にマッチさせる） */
  validSentenceRegex: string;
  /** 子供が組み立てるのが質問文なら true（prompt はその答え） */
  buildQuestion: boolean;
  /** 正解したときのお返事 */
  reply: string;
  /** お返事の絵文字 */
  replyEmoji: string;
};

export const PHRASE_TEMPLATES: PhraseTemplate[] = [
  {
    id: "like",
    prompt: "What do you like?",
    promptJa: "なにが すき？",
    hintJa: "I like ... = わたしは ... が すき / today は まえにも うしろにも おける",
    cards: [
      { text: "I", role: "SUBJ", required: true },
      { text: "like", role: "VERB", required: true },
      // 副詞は文頭にも文末にも置ける（Today I like apples. / I like apples today.）
      { text: "today", role: "ADV" },
    ],
    vocab: { noun: "NOUN" },
    // 「I likes」のような 3 単現のまちがいを選べるようにする
    distractors: [{ text: "likes", role: "VERB_S" }],
    chunkRules: [],
    validSentenceRegex: "^(ADV-)?SUBJ-VERB-NOUN(-ADV)?$",
    reply: "I like it too!",
    replyEmoji: "💛",
  },
  {
    id: "have",
    prompt: "What do you have?",
    promptJa: "なにを もっている？",
    hintJa: "I have ... = わたしは ... を もっている / an は 母音のまえ",
    cards: [
      { text: "I", role: "SUBJ", required: true },
      { text: "have", role: "VERB", required: true },
      { text: "a", role: "ART" },
      { text: "an", role: "ART" },
    ],
    vocab: { noun: "NOUN" },
    distractors: [{ text: "has", role: "VERB_S" }],
    chunkRules: [{ pattern: "ART-NOUN", replaceWith: "NP" }],
    validSentenceRegex: "^SUBJ-VERB-NP$",
    reply: "That's nice!",
    replyEmoji: "👍",
  },
  {
    id: "request",
    prompt: "What do you want?",
    promptJa: "なにが ほしい？",
    hintJa: "Can I have ...? = ... を もらえますか",
    cards: [
      { text: "Can", role: "MODAL", required: true },
      { text: "I", role: "SUBJ", required: true },
      { text: "have", role: "VERB", required: true },
      { text: "a", role: "ART" },
      { text: "an", role: "ART" },
    ],
    vocab: { noun: "NOUN" },
    distractors: [{ text: "want", role: "VERB_X" }],
    chunkRules: [{ pattern: "ART-NOUN", replaceWith: "NP" }],
    validSentenceRegex: "^MODAL-SUBJ-VERB-NP$",
    reply: "Sure! Here you are.",
    replyEmoji: "🎁",
  },
  {
    id: "where",
    // 子供が組み立てるのは「Where is the ...?」という質問（#174）。
    // 会話の返答にすると不自然なので、**答えを先に見せて質問を作らせる**。
    // 「The cup is over there.」→「Where is the cup?」
    prompt: "The {noun} is over there.",
    promptJa: "{nounJa}は あちらだよ",
    hintJa: "Where = どこ / is は Where の つぎ / the は ものの まえ",
    cards: [
      { text: "Where", role: "WH", required: true },
      { text: "is", role: "BE", required: true },
      { text: "the", role: "DET", required: true },
    ],
    vocab: { noun: "NOUN" },
    distractors: [{ text: "a", role: "ART_X" }],
    referenceNoun: true,
    chunkRules: [{ pattern: "DET-NOUN", replaceWith: "NP" }],
    validSentenceRegex: "^WH-BE-NP$",
    buildQuestion: true,
    reply: "That's right!",
    replyEmoji: "👉",
  },
  {
    id: "describe",
    prompt: "What is this?",
    promptJa: "これは なに？",
    hintJa: "This is a ... = これは ... です / an は 母音のまえ",
    cards: [
      { text: "This", role: "DEM", required: true },
      { text: "is", role: "BE", required: true },
      { text: "a", role: "ART" },
      { text: "an", role: "ART" },
    ],
    vocab: { adj: "ADJ", noun: "NOUN" },
    distractors: [{ text: "the", role: "DET_X" }],
    referenceNoun: true,
    showReferenceEmoji: true,
    // 形容詞は 0〜2 個のどれでも正解（This is a school. / a big school. / a big red school.）
    chunkRules: [
      { pattern: "ART-ADJ-ADJ-NOUN", replaceWith: "NP" },
      { pattern: "ART-ADJ-NOUN", replaceWith: "NP" },
      { pattern: "ART-NOUN", replaceWith: "NP" },
    ],
    validSentenceRegex: "^DEM-BE-NP$",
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
  /** 語彙スロットから外す英単語（さがしもの に ならない ことば など） */
  exclude?: string[];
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
      { template: "where", nouns: ["weather"], exclude: ["sky", "rain", "wind"] },
      { template: "like", nouns: ["weather"] },
      { template: "describe", nouns: ["weather"], adjectives: ["adjectives", "colors"] },
      { template: "where", nouns: ["weather"], exclude: ["sky", "rain", "wind"] },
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

function sortById<T extends { id: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.id.localeCompare(b.id));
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
      const excluded = new Set((turn.exclude ?? []).map((en) => en.toLowerCase()));
      const nounPool = filterByCategories(nouns, turn.nouns).filter(
        (word) => !excluded.has(word.en.toLowerCase()),
      );
      const adjPool = turn.adjectives
        ? filterByCategories(adjectives, turn.adjectives)
        : adjectives;

      // カードに載せるフィル語（回転で決定的に選ぶ）。語彙スロットは全語を使う。
      const fillNouns = takeRotating(nounPool, template.vocab.noun ? 3 : 0, globalIndex);
      const fillAdjs = takeRotating(adjPool, template.vocab.adj ? 2 : 0, globalIndex);

      const id = `${scene.id}:${turnIndex}:${template.id}`;
      // 指示語の問いに指すものを添えるテンプレートでは、先頭の名詞を必須にする
      const referenceNoun = template.referenceNoun ? fillNouns[0] : undefined;
      const prompt = referenceNoun
        ? template.prompt.replaceAll("{noun}", referenceNoun.en)
        : template.prompt;
      const promptJa = referenceNoun
        ? template.promptJa.replaceAll("{nounJa}", referenceNoun.ja)
        : template.promptJa;

      const cards: WordItem[] = [];
      const seen = new Set<string>();
      const addCard = (text: string, role: string, required = false) => {
        const key = text.trim().toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        cards.push({ id: `${id}:${cards.length}`, text, role, required });
      };

      for (const card of template.cards) addCard(card.text, card.role, card.required ?? false);
      fillNouns.forEach((noun, index) => {
        addCard(noun.en, template.vocab.noun ?? "NOUN", referenceNoun !== undefined && index === 0);
      });
      for (const adj of fillAdjs) addCard(adj.en, template.vocab.adj ?? "ADJ");
      for (const distractor of template.distractors) addCard(distractor.text, distractor.role);

      tasks.push({
        id,
        emoji: scene.speakerEmoji,
        speaker: scene.speaker,
        scene: scene.emoji,
        prompt,
        promptEmoji: template.showReferenceEmoji ? referenceNoun?.emoji : undefined,
        promptJa,
        hintJa: template.hintJa,
        words: cards,
        chunkRules: template.chunkRules,
        validSentenceRegex: template.validSentenceRegex,
        buildQuestion: template.buildQuestion ?? false,
        reply: template.reply,
        replyEmoji: template.replyEmoji,
      });
    });
  });

  return tasks;
}

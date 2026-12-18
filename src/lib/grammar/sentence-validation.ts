/**
 * 単語ならべかえの判定 — issue #170
 *
 * 文型パターン＋スロットの照合（旧 GrammarChecker）をやめ、
 * 「語の役割（role）→ 句の圧縮（chunkRules）→ 文型正規表現（validSentenceRegex）」
 * の 3 ステップで判定する。
 *
 * 1. 必須単語チェック（required: true のカードが回答に含まれるか）
 * 2. 句の正規化（role を "-" で連結し、chunkRules の順に置換して句を 1 タグに圧縮）
 * 3. 文型マッチング（圧縮後のタグ列が validSentenceRegex にマッチするか）
 *
 * 文型が合ったうえで、a / an と 主語＋be 動詞の一致は文法ルールとして別に検査する。
 * この module は実行時の import を持たない（Node の型ストリッピングで直接 import できる）。
 */

export type WordItem = {
  id: string;
  text: string;
  /** 語の役割。例: SUBJ / VERB / ART / NOUN / ADJ / ADV / WH / BE / DET / DEM / MODAL */
  role: string;
  /** 回答に必ず含めるカードなら true */
  required?: boolean;
};

export type ChunkRule = {
  /** role を "-" で連結した文字列に含まれる並び */
  pattern: string;
  /** 圧縮後のタグ（例: NP） */
  replaceWith: string;
};

export type Question = {
  id: string;
  prompt: string;
  words: WordItem[];
  chunkRules: ChunkRule[];
  validSentenceRegex: string;
};

export type SentenceVerdict =
  | "correct" // 文型・文法とも正しい
  | "missing-required" // 必須のカードが足りない
  | "grammar" // 文型は合うが a/an・主語と be の一致が違う
  | "wrong-order" // 使う語は合っていて、並べ替えれば正しくなる
  | "wrong-words"; // 使う語の選び方が違う

export type SentenceJudgment = {
  isCorrect: boolean;
  verdict: SentenceVerdict;
  /** 子供に見せる補足（文法エラーの説明など） */
  detail?: string;
};

/** 主語 → 使える be 動詞 */
const BE_BY_SUBJECT: Record<string, string[]> = {
  i: ["am"],
  you: ["are"],
  we: ["are"],
  they: ["are"],
  he: ["is"],
  she: ["is"],
  it: ["is"],
};

/** 母音で始まる綴りか（a / an の判定用の簡易ヒューリスティック） */
function startsWithVowelSound(word: string): boolean {
  return /^[aeiou]/i.test(word);
}

/** 比較用の正規化（大文字小文字・句読点を無視する） */
function canon(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9']/g, "");
}

/** role の列を chunkRules の順に置換して句を圧縮する */
export function compressRoles(roles: readonly string[], chunkRules: readonly ChunkRule[]): string {
  let compressed = roles.join("-");
  for (const rule of chunkRules) {
    if (rule.pattern === "") continue;
    compressed = compressed.split(rule.pattern).join(rule.replaceWith);
  }
  return compressed;
}

function compile(question: Question): RegExp {
  try {
    return new RegExp(question.validSentenceRegex);
  } catch {
    throw new Error(`${question.id}: validSentenceRegex が正規表現として不正です`);
  }
}

function matches(roles: readonly string[], question: Question, regex: RegExp): boolean {
  return regex.test(compressRoles(roles, question.chunkRules));
}

/** 役割の並べ替えで文型に合うものがあるか（順序違いの判定） */
function someOrderMatches(roles: readonly string[], question: Question, regex: RegExp): boolean {
  const counts = new Map<string, number>();
  for (const role of roles) counts.set(role, (counts.get(role) ?? 0) + 1);

  const seq: string[] = [];
  const failed = new Set<string>();

  function walk(): boolean {
    if (seq.length === roles.length) return regex.test(compressRoles(seq, question.chunkRules));

    const key = [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([role, count]) => `${role}:${count}`)
      .join("|");
    if (failed.has(key)) return false;

    for (const [role, count] of counts) {
      if (count === 0) continue;
      counts.set(role, count - 1);
      seq.push(role);
      const hit = walk();
      seq.pop();
      counts.set(role, count);
      if (hit) return true;
    }

    failed.add(key);
    return false;
  }

  return walk();
}

/** a / an の使い分け（冠詞の直後の語が母音で始まるなら an） */
function articleIssue(words: readonly WordItem[]): string | null {
  for (let i = 0; i < words.length - 1; i += 1) {
    const article = canon(words[i].text);
    if (article !== "a" && article !== "an") continue;
    const following = words[i + 1].text;
    const expected = startsWithVowelSound(following) ? "an" : "a";
    if (article === expected) continue;
    return `「${following}」のまえは「${expected}」だよ`;
  }
  return null;
}

/** 主語と be 動詞の一致（I am / you are / it is ...） */
function agreementIssue(words: readonly WordItem[]): string | null {
  const subject = words.find((word) => word.role === "SUBJ");
  const be = words.find((word) => word.role === "BE");
  if (!subject || !be) return null;

  const allowed = BE_BY_SUBJECT[canon(subject.text)];
  if (!allowed) return null;
  if (allowed.includes(canon(be.text))) return null;

  return `「${subject.text}」のあとは「${allowed[0]}」だよ`;
}

/**
 * こたえを判定する。
 * 必須単語 → 句の圧縮 → 文型正規表現 → 文法ルール（a/an・主語と be）の順に見る。
 */
export function validateSentence(
  userWords: readonly WordItem[],
  question: Question,
): SentenceJudgment {
  /* 1. 必須単語チェック */
  const answered = new Set(userWords.map((word) => word.id));
  const missing = question.words.some((word) => word.required && !answered.has(word.id));
  if (missing) return { isCorrect: false, verdict: "missing-required" };

  const regex = compile(question);
  const roles = userWords.map((word) => word.role);

  /* 2 & 3. 句の圧縮 → 文型マッチング */
  if (matches(roles, question, regex)) {
    const issue = articleIssue(userWords) ?? agreementIssue(userWords);
    if (issue) return { isCorrect: false, verdict: "grammar", detail: issue };
    return { isCorrect: true, verdict: "correct" };
  }

  if (someOrderMatches(roles, question, regex)) {
    return { isCorrect: false, verdict: "wrong-order" };
  }

  return { isCorrect: false, verdict: "wrong-words" };
}

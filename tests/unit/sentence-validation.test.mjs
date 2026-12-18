import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { validateSentence } from "../../src/lib/grammar/sentence-validation.ts";

/**
 * 単語ならべかえの判定 — issue #170
 *
 * 固定したい境界:
 * 1. 基本語順と、許容される別語順（副詞の位置）がどちらも正解
 * 2. 必須単語の欠落は false（missing-required）
 * 3. 句の内部の語順崩壊・主語と目的語の逆転は false
 * 4. 句の圧縮（chunkRules）と a/an の文法ルール
 */

/** I like apples today. / Today I like apples. を許容する問題 */
const likeQuestion = {
  id: "like-apples-today",
  prompt: "What do you like?",
  words: [
    { id: "i", text: "I", role: "SUBJ", required: true },
    { id: "like", text: "like", role: "VERB", required: true },
    { id: "apples", text: "apples", role: "NOUN", required: true },
    { id: "today", text: "today", role: "ADV" },
  ],
  chunkRules: [],
  validSentenceRegex: "^(ADV-)?SUBJ-VERB-NOUN(-ADV)?$",
};

const word = (question, id) => {
  const found = question.words.find((item) => item.id === id);
  assert.ok(found, `${question.id} に ${id} がない`);
  return found;
};

describe("validateSentence (issue #170)", () => {
  test("正解パターンA（基本語順）: I like apples today.", () => {
    const result = validateSentence(
      [word(likeQuestion, "i"), word(likeQuestion, "like"), word(likeQuestion, "apples"), word(likeQuestion, "today")],
      likeQuestion,
    );
    assert.equal(result.isCorrect, true);
    assert.equal(result.verdict, "correct");
  });

  test("正解パターンB（許容される別語順）: Today I like apples.", () => {
    const result = validateSentence(
      [word(likeQuestion, "today"), word(likeQuestion, "i"), word(likeQuestion, "like"), word(likeQuestion, "apples")],
      likeQuestion,
    );
    assert.equal(result.isCorrect, true);
    assert.equal(result.verdict, "correct");
  });

  test("不正解（必須単語の欠落）: I like today.", () => {
    const result = validateSentence(
      [word(likeQuestion, "i"), word(likeQuestion, "like"), word(likeQuestion, "today")],
      likeQuestion,
    );
    assert.equal(result.isCorrect, false);
    assert.equal(result.verdict, "missing-required");
  });

  test("不正解（句の内部の語順崩壊）: I like today apples.", () => {
    const result = validateSentence(
      [word(likeQuestion, "i"), word(likeQuestion, "like"), word(likeQuestion, "today"), word(likeQuestion, "apples")],
      likeQuestion,
    );
    assert.equal(result.isCorrect, false);
  });

  test("不正解（主語・目的語の逆転）: Apples like I today.", () => {
    const result = validateSentence(
      [word(likeQuestion, "apples"), word(likeQuestion, "like"), word(likeQuestion, "i"), word(likeQuestion, "today")],
      likeQuestion,
    );
    assert.equal(result.isCorrect, false);
  });

  test("不正解（3単現のダミー）: I likes apples today.", () => {
    const question = {
      ...likeQuestion,
      words: [...likeQuestion.words, { id: "likes", text: "likes", role: "VERB_S" }],
    };
    const result = validateSentence(
      [
        word(question, "i"),
        word(question, "likes"),
        word(question, "apples"),
        word(question, "today"),
      ],
      question,
    );
    assert.equal(result.isCorrect, false);
  });
});

describe("validateSentence: 句の圧縮と a/an (issue #170)", () => {
  const haveQuestion = {
    id: "have-apple",
    prompt: "What do you have?",
    words: [
      { id: "i", text: "I", role: "SUBJ", required: true },
      { id: "have", text: "have", role: "VERB", required: true },
      { id: "a", text: "a", role: "ART" },
      { id: "an", text: "an", role: "ART" },
      { id: "apple", text: "apple", role: "NOUN" },
    ],
    chunkRules: [{ pattern: "ART-NOUN", replaceWith: "NP" }],
    validSentenceRegex: "^SUBJ-VERB-NP$",
  };

  test("ART-NOUN を NP に圧縮して文型にマッチする", () => {
    const result = validateSentence(
      [word(haveQuestion, "i"), word(haveQuestion, "have"), word(haveQuestion, "an"), word(haveQuestion, "apple")],
      haveQuestion,
    );
    assert.equal(result.isCorrect, true);
  });

  test("冠詞がなければ不正解", () => {
    const result = validateSentence(
      [word(haveQuestion, "i"), word(haveQuestion, "have"), word(haveQuestion, "apple")],
      haveQuestion,
    );
    assert.equal(result.isCorrect, false);
  });

  test("a / an の使い分けは grammar になる", () => {
    const result = validateSentence(
      [word(haveQuestion, "i"), word(haveQuestion, "have"), word(haveQuestion, "a"), word(haveQuestion, "apple")],
      haveQuestion,
    );
    assert.equal(result.isCorrect, false);
    assert.equal(result.verdict, "grammar");
    assert.match(result.detail ?? "", /「apple」のまえは「an」/);
  });
});

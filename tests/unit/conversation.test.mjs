import assert from "node:assert/strict";
import test, { describe } from "node:test";

import {
  generateTasks,
  PHRASE_TEMPLATES,
  SCENES,
  TURNS_PER_SCENE,
} from "../../src/lib/conversation.ts";
import { validateSentence } from "../../src/lib/grammar/sentence-validation.ts";

/**
 * 定型フレーズ／ミニ会話の生成 — issue #90
 *
 * 固定したい境界:
 * 1. 10 場面 × 4 ターン = 40 タスクが遊べる
 * 2. 生成は決定的（同じ入力 → 同じタスク・同じ ID）
 * 3. 文法のまちがい（I likes / a apple）が正解にならない
 * 4. 語彙を増やすと、コードを変えずに正解になりうる文が増える
 * 5. 単語カードは 5〜10 枚
 */

/** 場面が参照するカテゴリを一通りカバーした合成語彙プール（決定的） */
function pool() {
  const categories = {
    school: ["book", "pen", "desk"],
    home: ["bed", "door", "cup"],
    food: ["apple", "cake", "egg"],
    clothes: ["hat", "shirt", "shoe"],
    animals: ["dog", "cat", "bear"],
    sports: ["ball", "bat"],
    vehicles: ["car", "bus"],
    weather: ["sun", "rain", "snow"],
    family: ["mother", "sister", "brother"],
    adjectives: ["big", "small", "happy"],
    colors: ["red", "blue", "green"],
  };
  const words = [];
  for (const [category, ens] of Object.entries(categories)) {
    const isAdjective = category === "adjectives" || category === "colors";
    for (const en of ens) {
      words.push({
        id: `${category}/${en}`,
        en,
        ja: en,
        emoji: "🟦",
        pos: isAdjective ? "adjective" : "noun",
      });
    }
  }
  return words;
}

function findTask(tasks, id) {
  return tasks.find((task) => task.id === id);
}

describe("conversation 生成 (issue #90)", () => {
  test("10 場面 × 4 ターン = 40 タスク", () => {
    assert.equal(SCENES.length, 10);
    for (const scene of SCENES) {
      assert.equal(scene.turns.length, TURNS_PER_SCENE, `${scene.id} のターン数`);
    }
    assert.equal(generateTasks(pool()).length, 40);
  });

  test("5 つのテンプレートがすべて使われる", () => {
    const used = new Set(generateTasks(pool()).map((task) => task.id.split(":")[2]));
    assert.deepEqual(
      [...used].sort(),
      PHRASE_TEMPLATES.map((template) => template.id).sort(),
    );
  });

  test("生成は決定的（同じ入力 → 同じタスク・同じ ID）", () => {
    assert.deepEqual(generateTasks(pool()), generateTasks(pool()));
  });

  test("ID は一意で、場面:ターン:テンプレートの形を持つ", () => {
    const tasks = generateTasks(pool());
    const ids = tasks.map((task) => task.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) {
      assert.match(id, /^[a-z-]+:[0-3]:[a-z-]+$/);
    }
  });

  test("単語カードは 5〜10 枚", () => {
    for (const task of generateTasks(pool())) {
      assert.ok(
        task.words.length >= 5 && task.words.length <= 10,
        `${task.id} は ${task.words.length} 枚`,
      );
    }
  });

  /** テキストからカードを引く（生成タスクは WordItem の配列を持つ） */
  function card(task, text) {
    const found = task.words.find((word) => word.text === text);
    assert.ok(found, `${task.id} に「${text}」のカードがない`);
    return found;
  }

  function judge(task, texts) {
    return validateSentence(texts.map((text) => card(task, text)), task);
  }

  test("「I likes」は正解にならない（3 単現のダミー）", () => {
    const task = findTask(generateTasks(pool()), "classroom:0:like");
    assert.ok(task);
    assert.ok(task.words.some((word) => word.text === "likes"), "「likes」のダミーカードがある");
    const noun = task.words.find((word) => word.role === "NOUN").text;
    assert.equal(judge(task, ["I", "likes", noun]).isCorrect, false);
  });

  test("語彙スロットで複数の正解を許容する", () => {
    const task = findTask(generateTasks(pool()), "classroom:0:like");
    const nouns = task.words.filter((word) => word.role === "NOUN").map((word) => word.text);
    assert.ok(nouns.length >= 2, "名詞カードが複数ある");
    for (const noun of nouns.slice(0, 3)) {
      assert.equal(judge(task, ["I", "like", noun]).isCorrect, true, `I like ${noun}`);
    }
  });

  test("副詞 today は文頭でも文末でも正解（#170 の別語順）", () => {
    const task = findTask(generateTasks(pool()), "classroom:0:like");
    const noun = task.words.find((word) => word.role === "NOUN").text;
    assert.equal(judge(task, ["I", "like", noun, "today"]).isCorrect, true);
    assert.equal(judge(task, ["today", "I", "like", noun]).isCorrect, true);
    assert.equal(judge(task, ["I", "like", "today", noun]).isCorrect, false);
  });

  test("a / an の使い分けが文法エラーになる", () => {
    const task = findTask(generateTasks(pool()), "restaurant:2:have");
    const nouns = task.words.filter((word) => word.role === "NOUN").map((word) => word.text);
    const vowelNoun = nouns.find((noun) => /^[aeiou]/i.test(noun));
    const consonantNoun = nouns.find((noun) => !/^[aeiou]/i.test(noun));
    assert.ok(vowelNoun && consonantNoun, "母音始まり・子音始まりの名詞カードがある");

    const bad = judge(task, ["I", "have", "a", vowelNoun]);
    assert.equal(bad.isCorrect, false);
    assert.equal(bad.verdict, "grammar");
    assert.match(bad.detail ?? "", /an/);

    assert.equal(judge(task, ["I", "have", "an", vowelNoun]).isCorrect, true);
    assert.equal(judge(task, ["I", "have", "a", consonantNoun]).isCorrect, true);
  });

  test("語彙を増やすと正解になりうる文が増える（コード変更なし）", () => {
    const small = findTask(generateTasks(pool()), "store:1:like");
    const large = findTask(
      generateTasks([...pool(), { id: "food/banana", en: "banana", ja: "banana", emoji: "🍌", pos: "noun" }]),
      "store:1:like",
    );

    assert.equal(small.words.some((word) => word.text === "banana"), false);
    assert.ok(large.words.some((word) => word.text === "banana"));

    const banana = large.words.find((word) => word.text === "banana");
    const i = large.words.find((word) => word.text === "I");
    const like = large.words.find((word) => word.text === "like");
    assert.equal(validateSentence([i, like, banana], large).isCorrect, true);
  });
});

describe("describe テンプレート (issue #174)", () => {
  function task(id) {
    const found = findTask(generateTasks(pool()), id);
    assert.ok(found, `${id} がない`);
    return found;
  }

  function card(t, text) {
    const found = t.words.find((word) => word.text === text);
    assert.ok(found, `${t.id} に「${text}」のカードがない`);
    return found;
  }

  function target(t) {
    const found = t.words.filter((word) => word.role === "NOUN" && word.required);
    assert.equal(found.length, 1, "指している名詞が1枚だけ必須になっている");
    return found[0];
  }

  function judge(t, texts) {
    return validateSentence(texts.map((text) => card(t, text)), t);
  }

  test("問いは「What is this?」で、指しているものの絵文字が付く", () => {
    const t = task("classroom:3:describe");
    assert.equal(t.prompt, "What is this?");
    assert.equal(t.promptJa, "これは なに？");
    assert.equal(t.promptEmoji, "🟦");
  });

  test("形容詞なし（This is a book.）と形容詞あり（This is a blue book.）が正解", () => {
    const t = task("classroom:3:describe");
    const noun = target(t);
    const adj = t.words.find((word) => word.role === "ADJ");
    assert.ok(noun && adj);
    assert.equal(judge(t, ["This", "is", "a", noun.text]).isCorrect, true);
    assert.equal(judge(t, ["This", "is", "a", adj.text, noun.text]).isCorrect, true);
  });

  test("形容詞を2つ使っても正解（This is a blue green book.）", () => {
    const t = task("classroom:3:describe");
    const noun = target(t);
    const adjs = t.words.filter((word) => word.role === "ADJ");
    assert.ok(noun && adjs.length >= 2);
    assert.equal(judge(t, ["This", "is", "a", adjs[0].text, adjs[1].text, noun.text]).isCorrect, true);
  });

  test("問いが指していない名詞は正解にしない", () => {
    const t = task("classroom:3:describe");
    const other = t.words.find((word) => word.role === "NOUN" && !word.required);
    assert.ok(other);
    assert.equal(judge(t, ["This", "is", "a", other.text]).isCorrect, false);
  });

  test("母音のまえは an（This is an apple.）で、a は文法エラー", () => {
    const t = task("birthday:3:describe");
    const noun = target(t);
    assert.match(noun.text, /^[aeiou]/i);
    assert.equal(judge(t, ["This", "is", "an", noun.text]).isCorrect, true);
    const bad = judge(t, ["This", "is", "a", noun.text]);
    assert.equal(bad.isCorrect, false);
    assert.equal(bad.verdict, "grammar");
  });

  test("冠詞のない This is book. は正解にしない", () => {
    const t = task("classroom:3:describe");
    const noun = target(t);
    assert.equal(judge(t, ["This", "is", noun.text]).isCorrect, false);
  });
});

describe("where テンプレート (issue #174)", () => {
  function task(id) {
    const found = findTask(generateTasks(pool()), id);
    assert.ok(found, `${id} がない`);
    return found;
  }

  function card(t, text) {
    const found = t.words.find((word) => word.text === text);
    assert.ok(found, `${t.id} に「${text}」のカードがない`);
    return found;
  }

  function target(t) {
    const found = t.words.filter((word) => word.role === "NOUN" && word.required);
    assert.equal(found.length, 1, "指している名詞が1枚だけ必須になっている");
    return found[0];
  }

  function judge(t, texts) {
    return validateSentence(texts.map((text) => card(t, text)), t);
  }

  test("答えを先に見せて、その答えに合う質問を作らせる（buildQuestion）", () => {
    const t = task("classroom:2:where");
    assert.equal(t.buildQuestion, true);
    assert.equal(t.prompt, "The door is over there.");
    assert.equal(t.promptJa, "doorは あちらだよ");
    assert.equal(t.promptEmoji, undefined);
  });

  test("質問を作らないテンプレートは buildQuestion が false", () => {
    for (const id of ["classroom:0:like", "classroom:1:have", "classroom:3:describe"]) {
      assert.equal(task(id).buildQuestion, false, `${id} は質問を作る問題ではない`);
    }
  });

  test("Where is the ...? が正解", () => {
    const t = task("classroom:2:where");
    const noun = target(t);
    assert.equal(judge(t, ["Where", "is", "the", noun.text]).isCorrect, true);
  });

  test("問いが指していない名詞は正解にしない", () => {
    const t = task("classroom:2:where");
    const other = t.words.find((word) => word.role === "NOUN" && !word.required);
    assert.ok(other);
    assert.equal(judge(t, ["Where", "is", "the", other.text]).isCorrect, false);
  });

  test("ダミーの a は正解にならない", () => {
    const t = task("classroom:2:where");
    const noun = target(t);
    assert.equal(judge(t, ["Where", "is", "a", noun.text]).isCorrect, false);
  });
});

import assert from "node:assert/strict";
import test, { describe } from "node:test";

import {
  generateTasks,
  PHRASE_TEMPLATES,
  SCENES,
  TURNS_PER_SCENE,
} from "../../src/lib/conversation.ts";
import { GrammarChecker } from "../../src/lib/grammar/GrammarChecker.ts";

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

  test("「I likes」は正解にならない（3 単現のダミー）", () => {
    const task = findTask(generateTasks(pool()), "classroom:0:like");
    assert.ok(task);
    assert.ok(task.words.includes("likes"), "「likes」のダミーカードがある");
    const checker = new GrammarChecker(task.patterns);
    assert.equal(checker.check(["I", "likes", "book"]).ok, false);
  });

  test("語彙スロットで複数の正解を許容する", () => {
    const task = findTask(generateTasks(pool()), "classroom:0:like");
    const checker = new GrammarChecker(task.patterns);
    assert.equal(checker.check(["I", "like", "book"]).ok, true);
    assert.equal(checker.check(["I", "like", "pen"]).ok, true);
    assert.equal(checker.check(["I", "like", "bed"]).ok, true);
  });

  test("a / an の使い分けが文法エラーになる（#14 の GrammarChecker 再利用）", () => {
    const task = findTask(generateTasks(pool()), "restaurant:2:have");
    const checker = new GrammarChecker(task.patterns);

    const bad = checker.check(["I", "have", "a", "apple"]);
    assert.equal(bad.ok, false);
    assert.equal(bad.issue?.rule, "article");

    assert.equal(checker.check(["I", "have", "an", "apple"]).ok, true);
    assert.equal(checker.check(["I", "have", "a", "cake"]).ok, true);
  });

  test("語彙を増やすと正解になりうる文が増える（コード変更なし）", () => {
    const small = findTask(generateTasks(pool()), "store:1:like");
    const large = findTask(
      generateTasks([...pool(), { id: "food/banana", en: "banana", ja: "banana", emoji: "🍌", pos: "noun" }]),
      "store:1:like",
    );

    const smallNouns = small.patterns[0].slots.noun;
    const largeNouns = large.patterns[0].slots.noun;
    assert.ok(largeNouns.length > smallNouns.length);
    assert.ok(largeNouns.includes("banana"));
  });
});

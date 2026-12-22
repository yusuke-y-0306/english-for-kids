import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import test, { describe } from "node:test";

import {
  BUDDY_LINE_IDS,
  buildMission,
  missionBuddyAudioPath,
  missionStepAudioPath,
} from "../../src/lib/missions/mission.ts";
import {
  initialMissionState,
  jaLine,
  missionReducer,
  mulberry32,
  pickChoices,
  resultLine,
} from "../../src/lib/missions/mission-state.ts";
import { findMission, missionSources, missions } from "../../src/lib/missions/missions.ts";

/**
 * ミッションの検証 — issue #177
 *
 * 固定したいのは 4 つ。
 *
 * 1. 本文のスキーマ（4 問・id の連番・かな・音声パスの規約）
 * 2. 出題の組み立て（同じ seed なら同じ。正解を必ず含み、重複しない。位置が偏らない）
 * 3. 進み方（ダブルタップを数えない・0 問でも責めない）
 * 4. 実コンテンツの画像・音声がそろっていること
 */

const ID = "test-mission";

function item(id, word, ja, overrides = {}) {
  return {
    id,
    word,
    ja,
    imageUrl: `/books/otukai/items/${id}.png`,
    wordAudioUrl: `/audio/books/otukai/words/${id}.mp3`,
    ...overrides,
  };
}

function fixture(overrides = {}) {
  const items = [item("milk", "Milk", "ぎゅうにゅう"), item("bread", "Bread", "パン"), item("cheese", "Cheese", "チーズ")];
  const buddy = Object.fromEntries(
    BUDDY_LINE_IDS.map((line) => [line, { text: "やったね！", audioUrl: missionBuddyAudioPath(ID, line) }]),
  );
  return {
    path: `content/missions/${ID}.ts`,
    data: {
      id: ID,
      title: "テスト",
      en: "Test",
      items,
      steps: [1, 2, 3, 4].map((n) => ({
        id: `step-${n}`,
        targetId: items[n % 3].id,
        english: "I'd like some milk, please.",
        audioUrl: missionStepAudioPath(ID, n),
      })),
      buddy,
      ...overrides,
    },
  };
}

function build(overrides) {
  return buildMission(fixture(overrides));
}

describe("buildMission", () => {
  test("正しい本文は通る", () => {
    const mission = build();
    assert.equal(mission.steps.length, 4);
    assert.equal(mission.items.length, 3);
  });

  test("3 問・5 問は落ちる", () => {
    const { data } = fixture();
    assert.throws(() => build({ steps: data.steps.slice(0, 3) }), /4 問/);
    assert.throws(() => build({ steps: [...data.steps, data.steps[0]] }), /4 問/);
  });

  test("items にない targetId は落ちる", () => {
    const { data } = fixture();
    const steps = data.steps.map((step, i) => (i === 1 ? { ...step, targetId: "ghost" } : step));
    assert.throws(() => build({ steps }), /items にない/);
  });

  test("日本語に漢字が混ざると落ちる", () => {
    const { data } = fixture();
    const items = data.items.map((it, i) => (i === 0 ? { ...it, ja: "牛乳" } : it));
    assert.throws(() => build({ items }), /ひらがな/);
  });

  test("バディの一言に漢字・英字が混ざると落ちる", () => {
    const { data } = fixture();
    assert.throws(
      () => build({ buddy: { ...data.buddy, ask: { ...data.buddy.ask, text: "どれ? ok" } } }),
      /ひらがな/,
    );
  });

  test("英文が . ! ? で終わらないと落ちる", () => {
    const { data } = fixture();
    const steps = data.steps.map((step, i) => (i === 0 ? { ...step, english: "I'd like some milk" } : step));
    assert.throws(() => build({ steps }), /終えて/);
  });

  test("音声パスが規約と違うと落ちる", () => {
    const { data } = fixture();
    const steps = data.steps.map((step, i) => (i === 2 ? { ...step, audioUrl: "/audio/x.mp3" } : step));
    assert.throws(() => build({ steps }), /規約/);
    assert.throws(
      () => build({ buddy: { ...data.buddy, end: { ...data.buddy.end, audioUrl: "/audio/x.mp3" } } }),
      /規約/,
    );
  });

  test("ファイル名と id が違うと落ちる", () => {
    assert.throws(() => buildMission({ ...fixture(), path: "content/missions/other.ts" }), /一致しません/);
  });

  test("未知のフィールドは落ちる", () => {
    assert.throws(() => build({ extra: 1 }), /未知のフィールド/);
  });
});

describe("pickChoices", () => {
  const items = missions[0].items;

  test("同じ seed なら同じ並び", () => {
    assert.deepEqual(pickChoices(items, "milk", mulberry32(42)), pickChoices(items, "milk", mulberry32(42)));
  });

  test("正解を含み、3 つで、重複しない（seed 1〜200）", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const choices = pickChoices(items, "bread", mulberry32(seed));
      assert.equal(choices.length, 3);
      assert.equal(new Set(choices).size, 3);
      assert.ok(choices.includes("bread"));
    }
  });

  test("正解の位置が 3 か所すべてに出る（偏らない）", () => {
    const positions = new Set();
    for (let seed = 1; seed <= 200; seed += 1) {
      positions.add(pickChoices(items, "milk", mulberry32(seed)).indexOf("milk"));
    }
    assert.deepEqual([...positions].sort(), [0, 1, 2]);
  });

  test("まちがいの候補が足りないと落ちる", () => {
    assert.throws(() => pickChoices([{ id: "a" }, { id: "b" }], "a", mulberry32(1)), /足りません/);
  });
});

describe("missionReducer", () => {
  const mission = findMission("otukai");

  function play(state, picker) {
    let current = state;
    while (current.phase === "asking") {
      const target = mission.steps[current.stepIndex].targetId;
      current = missionReducer(mission, current, { type: "CHOOSE", id: picker(current, target) });
      current = missionReducer(mission, current, { type: "NEXT" });
    }
    return current;
  }

  test("全問正解すると 4 点で finished", () => {
    const started = missionReducer(mission, initialMissionState, { type: "START", seed: 7 });
    assert.equal(started.phase, "asking");
    const done = play(started, (_state, target) => target);
    assert.equal(done.phase, "finished");
    assert.equal(done.score, 4);
  });

  test("全部まちがえると 0 点で、それでも最後まで進む", () => {
    const started = missionReducer(mission, initialMissionState, { type: "START", seed: 7 });
    const done = play(started, (state, target) => state.choices.find((id) => id !== target));
    assert.equal(done.phase, "finished");
    assert.equal(done.score, 0);
  });

  test("答えたあとのタップ（ダブルタップ）は数えない", () => {
    let state = missionReducer(mission, initialMissionState, { type: "START", seed: 3 });
    const target = mission.steps[0].targetId;
    state = missionReducer(mission, state, { type: "CHOOSE", id: target });
    const again = missionReducer(mission, state, { type: "CHOOSE", id: target });
    assert.equal(again.score, 1);
    assert.equal(again, state);
  });

  test("出ていないカードを選んでも無視する", () => {
    const state = missionReducer(mission, initialMissionState, { type: "START", seed: 3 });
    const hidden = mission.items.find((it) => !state.choices.includes(it.id)).id;
    assert.equal(missionReducer(mission, state, { type: "CHOOSE", id: hidden }), state);
  });

  test("intro では CHOOSE / NEXT が効かない", () => {
    assert.equal(missionReducer(mission, initialMissionState, { type: "CHOOSE", id: "milk" }), initialMissionState);
    assert.equal(missionReducer(mission, initialMissionState, { type: "NEXT" }), initialMissionState);
  });

  test("RESTART で最初から（点数も戻る）", () => {
    let state = missionReducer(mission, initialMissionState, { type: "START", seed: 5 });
    state = play(state, (_s, target) => target);
    const again = missionReducer(mission, state, { type: "RESTART", seed: 9 });
    assert.equal(again.phase, "asking");
    assert.equal(again.stepIndex, 0);
    assert.equal(again.score, 0);
  });

  test("各問の選択肢に、その問の正解が入っている", () => {
    let state = missionReducer(mission, initialMissionState, { type: "START", seed: 11 });
    while (state.phase === "asking") {
      assert.ok(state.choices.includes(mission.steps[state.stepIndex].targetId));
      state = missionReducer(mission, state, { type: "CHOOSE", id: state.choices[0] });
      state = missionReducer(mission, state, { type: "NEXT" });
    }
  });
});

describe("文言", () => {
  test("resultLine は 0 点でも前向き（かなだけ・責めない）", () => {
    for (const score of [0, 1, 2, 3, 4]) {
      const line = resultLine(score, 4);
      assert.ok(line.length > 0);
      assert.match(line, /^[぀-ヿ　-〿！？ ]+$/u);
      assert.doesNotMatch(line, /ダメ|だめ|ざんねん|まちがい/);
    }
    assert.match(resultLine(0, 4), /がんばった/);
  });

  test("jaLine は「milk は ぎゅうにゅう だよ」の形", () => {
    assert.equal(jaLine({ word: "Milk", ja: "ぎゅうにゅう" }), "milk は ぎゅうにゅう だよ");
  });
});

describe("実コンテンツ（おみせやさん）", () => {
  test("レジストリは content/missions/*.ts と一致する", async () => {
    const files = (await readdir(path.join("content", "missions")))
      .filter((name) => name.endsWith(".ts") && !name.startsWith("_"))
      .map((name) => `content/missions/${name}`)
      .sort();
    assert.deepEqual(files, missionSources.map((source) => source.path).sort());
  });

  test("絵・単語の音声・セリフの音声・バディの音声がそろっている", async () => {
    const mission = findMission("otukai");
    const paths = [
      ...mission.items.flatMap((it) => [it.imageUrl, it.wordAudioUrl]),
      ...mission.steps.map((step) => step.audioUrl),
      ...BUDDY_LINE_IDS.map((line) => mission.buddy[line].audioUrl),
    ];
    for (const publicPath of paths) {
      const info = await stat(path.join("public", publicPath)).catch(() => null);
      assert.ok(info && info.size > 0, `${publicPath} がありません`);
    }
  });

  test("音声 manifest が本文と一致している", async () => {
    const manifest = JSON.parse(await readFile(path.join("content", "missions", "_audio.json"), "utf8"));
    const mission = findMission("otukai");
    for (const step of mission.steps) {
      assert.equal(manifest.missions.otukai.steps[step.id].text, step.english.trim());
    }
    for (const line of BUDDY_LINE_IDS) {
      assert.equal(manifest.missions.otukai.buddy[line].text, mission.buddy[line].text.trim());
    }
  });
});

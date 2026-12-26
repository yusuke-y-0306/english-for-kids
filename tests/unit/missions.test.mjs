import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import test, { describe } from "node:test";

import {
  BUDDY_LINE_IDS,
  buildMission,
  buildMissions,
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
  wearingOf,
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
    vocab: { list: "starters" },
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
      coverUrl: "/books/otukai/items/milk.png",
      summary: "テストだよ",
      backgroundUrl: "/missions/otukai/shop-bg.webp",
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

describe("料理 (#186)", () => {
  const dish = { potUrl: "/missions/x/pot.webp", resultUrl: "/missions/x/curry.webp", name: "カレー" };
  const withDish = (value) => {
    const source = fixture();
    source.data.dish = value;
    return buildMission(source);
  };

  test("料理は任意。あれば絵と名前がそろっている", () => {
    assert.equal(build().dish, undefined);
    assert.deepEqual(withDish(dish).dish, dish);
    assert.throws(() => withDish({ ...dish, potUrl: "pot.webp" }), /dish.potUrl/);
    assert.throws(() => withDish({ ...dish, extra: 1 }), /未知のフィールド/);
  });

  test("レストランは 4 つの材料を使い、選択肢は全部 Starters", () => {
    const mission = findMission("restaurant");
    assert.equal(mission.dish.name, "カレー");
    assert.equal(new Set(mission.steps.map((step) => step.targetId)).size, 4);
    for (const entry of mission.items) assert.equal(entry.vocab.list, "starters", entry.id);
  });

  test("レストランの絵と音声がそろっていて、記録した文が本文と一致する", async () => {
    const mission = findMission("restaurant");
    const manifest = JSON.parse(await readFile(path.join("content", "missions", "_audio.json"), "utf8"));
    const paths = [
      mission.backgroundUrl,
      mission.coverUrl,
      mission.dish.potUrl,
      mission.dish.resultUrl,
      ...mission.items.flatMap((it) => [it.imageUrl, it.wordAudioUrl]),
      ...mission.steps.map((step) => step.audioUrl),
      ...BUDDY_LINE_IDS.map((line) => mission.buddy[line].audioUrl),
    ];
    for (const publicPath of paths) {
      const info = await stat(path.join("public", publicPath)).catch(() => null);
      assert.ok(info && info.size > 0, `${publicPath} がありません`);
    }
    for (const step of mission.steps) {
      assert.equal(manifest.missions.restaurant.steps[step.id].text, step.english);
    }
  });
});

describe("ハンバーガーショップ (#187)", () => {
  const mission = findMission("hamburger");
  const burgers = mission.items.filter((entry) => entry.group === "burger").map((entry) => entry.id);

  test("ハンバーガーの注文では、選択肢が具ちがいのハンバーガーだけになる", () => {
    assert.equal(burgers.length, 4);
    for (let seed = 1; seed <= 50; seed += 1) {
      const choices = pickChoices(mission.items, "burger-cheese", mulberry32(seed));
      assert.ok(choices.includes("burger-cheese"));
      assert.ok(choices.every((id) => burgers.includes(id)), choices.join());
    }
  });

  test("まとまりの無い品物は、どれからでも候補を出す", () => {
    const seen = new Set();
    for (let seed = 1; seed <= 200; seed += 1) {
      for (const id of pickChoices(mission.items, "fries", mulberry32(seed))) seen.add(id);
    }
    assert.equal(seen.size, mission.items.length);
  });

  test("例外は理由つきの chicken nuggets だけ", () => {
    const exceptions = mission.items.filter((entry) => entry.vocab.list === "exception");
    assert.deepEqual(exceptions.map((entry) => entry.id), ["nuggets"]);
    assert.ok(exceptions[0].vocab.reason);
  });

  test("絵と音声がそろっていて、記録した文が本文と一致する", async () => {
    const manifest = JSON.parse(await readFile(path.join("content", "missions", "_audio.json"), "utf8"));
    const paths = [
      mission.backgroundUrl,
      mission.coverUrl,
      ...mission.items.flatMap((entry) => [entry.imageUrl, entry.wordAudioUrl]),
      ...mission.steps.map((step) => step.audioUrl),
      ...BUDDY_LINE_IDS.map((line) => mission.buddy[line].audioUrl),
    ];
    for (const publicPath of paths) {
      const info = await stat(path.join("public", publicPath)).catch(() => null);
      assert.ok(info && info.size > 0, `${publicPath} がありません`);
    }
    for (const step of mission.steps) {
      assert.equal(manifest.missions.hamburger.steps[step.id].text, step.english);
    }
  });
});

describe("おでかけの じゅんび (#188)", () => {
  const mission = findMission("odekake");
  const wear = mission.steps.map((step) => step.wearUrl);

  test("終わった問いの分だけ着ている", () => {
    const at = (phase, stepIndex) => wearingOf(mission.steps, { phase, stepIndex });
    assert.equal(at("intro", 0), null);
    assert.equal(at("answered", 0), null, "天気の問いでは着替えない");
    assert.equal(at("asking", 1), null);
    assert.equal(at("answered", 1), wear[1]);
    assert.equal(at("asking", 3), wear[2]);
    assert.equal(at("finished", 3), wear[3]);
  });

  test("天気の問いは天気から、服の問いは服から選ぶ", () => {
    const groupOf = (id) => mission.items.find((entry) => entry.id === id).group;
    for (const step of mission.steps) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const choices = pickChoices(mission.items, step.targetId, mulberry32(seed));
        assert.deepEqual(new Set(choices.map(groupOf)), new Set([groupOf(step.targetId)]));
      }
    }
  });

  test("着替えの絵は public パス", () => {
    const source = fixture();
    source.data.steps[0].wearUrl = "coat.webp";
    assert.throws(() => buildMission(source), /wearUrl/);
  });

  test("絵と音声がそろっていて、例外の単語は無い", async () => {
    const paths = [
      mission.backgroundUrl,
      mission.coverUrl,
      ...wear.filter(Boolean),
      ...mission.items.flatMap((entry) => [entry.imageUrl, entry.wordAudioUrl]),
      ...mission.steps.map((step) => step.audioUrl),
      ...BUDDY_LINE_IDS.map((line) => mission.buddy[line].audioUrl),
    ];
    for (const publicPath of paths) {
      const info = await stat(path.join("public", publicPath)).catch(() => null);
      assert.ok(info && info.size > 0, `${publicPath} がありません`);
    }
    for (const entry of mission.items) assert.notEqual(entry.vocab.list, "exception", entry.id);
  });
});

describe("おへやの おかたづけ (#189)", () => {
  const mission = findMission("tidy");

  test("問いごとに場所があり、on / under / in を全部使い、英文と合っている", () => {
    assert.deepEqual(new Set(mission.steps.map((step) => step.place.position)), new Set(["on", "under", "in"]));
    for (const step of mission.steps) {
      assert.ok(step.english.includes(` ${step.place.position} the `), step.english);
    }
  });

  test("場所の位置は on / under / in だけ", () => {
    const source = fixture();
    source.data.steps[0].place = { furnitureUrl: "/x.webp", position: "behind", name: "つくえ" };
    assert.throws(() => buildMission(source), /on \/ under \/ in/);
  });

  test("絵と音声がそろっていて、例外の単語は無い", async () => {
    const paths = [
      mission.backgroundUrl,
      mission.coverUrl,
      ...mission.items.flatMap((entry) => [entry.imageUrl, entry.wordAudioUrl]),
      ...mission.steps.flatMap((step) => [step.audioUrl, step.place.furnitureUrl]),
      ...BUDDY_LINE_IDS.map((line) => mission.buddy[line].audioUrl),
    ];
    for (const publicPath of paths) {
      const info = await stat(path.join("public", publicPath)).catch(() => null);
      assert.ok(info && info.size > 0, `${publicPath} がありません`);
    }
    for (const entry of mission.items) assert.notEqual(entry.vocab.list, "exception", entry.id);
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

describe("単語の区分 (#184)", () => {
  const withVocab = (vocab) => {
    const source = fixture();
    source.data.items[0] = item("milk", "Milk", "ぎゅうにゅう", { vocab });
    return buildMission(source);
  };

  test("starters / movers / 理由つきの例外を受け付ける", () => {
    for (const vocab of [{ list: "starters" }, { list: "movers" }, { list: "exception", reason: "カタカナ語" }]) {
      assert.deepEqual(withVocab(vocab).items[0].vocab, vocab);
    }
  });

  test("区分が無い・知らない区分・理由の無い例外は拒む", () => {
    assert.throws(() => withVocab(undefined), /vocab/);
    assert.throws(() => withVocab({ list: "flyers" }), /starters \/ movers \/ exception/);
    assert.throws(() => withVocab({ list: "exception" }), /reason/);
    assert.throws(() => withVocab({ list: "starters", reason: "不要" }), /未知のフィールド/);
  });

  test("表紙の絵は public パス", () => {
    const source = fixture();
    source.data.coverUrl = "milk.png";
    assert.throws(() => buildMission(source), /coverUrl/);
  });

  test("実コンテンツの全単語に区分があり、表紙の絵がある", async () => {
    for (const mission of missionSources.map((source) => buildMission(source))) {
      for (const entry of mission.items) assert.ok(entry.vocab.list, `${mission.id}/${entry.id}`);
      const info = await stat(path.join("public", mission.coverUrl));
      assert.ok(info.size > 0);
    }
  });
});

describe("壊れた定義は 1 か所ずつ拒む", () => {
  const cases = [
    ["品物の id の書き方", (d) => (d.items[0].id = "Milk"), /lower-kebab-case/],
    ["絵の置き場所", (d) => (d.items[0].imageUrl = "/x/milk.png"), /books/],
    ["単語の音声の置き場所", (d) => (d.items[0].wordAudioUrl = "/x/milk.mp3"), /audio\/books/],
    ["品物の id の重複", (d) => (d.items[1].id = d.items[0].id), /重複/],
    ["問題の id の連番", (d) => (d.steps[0].id = "step-9"), /連番/],
    ["問題の答えが品物にない", (d) => (d.steps[0].targetId = "egg"), /items にない/],
    ["英文の終わり", (d) => (d.steps[0].english = "Milk please"), /終えてください/],
    ["問題の音声の規約", (d) => (d.steps[0].audioUrl = "/x.mp3"), /規約と違います/],
    ["バディの音声の規約", (d) => (d.buddy.intro.audioUrl = "/x.mp3"), /規約と違います/],
    ["ミッションの id の書き方", (d) => (d.id = "Test"), /lower-kebab-case/],
  ];
  for (const [name, breakIt, message] of cases) {
    test(name, () => {
      const source = fixture();
      breakIt(source.data);
      assert.throws(() => buildMission(source), message);
    });
  }

  test("同じ id のミッションは 2 つ置けない", () => {
    assert.throws(() => buildMissions([fixture(), fixture()]), /同じ id/);
  });

  test("知らない ID を引くと null", () => {
    assert.equal(findMission("nothing"), null);
  });
});

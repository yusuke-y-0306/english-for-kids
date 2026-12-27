import assert from "node:assert/strict";
import { register } from "node:module";
import test, { describe } from "node:test";
import { pathToFileURL } from "node:url";

/**
 * うごく ことばさがし — issue #172
 *
 * ここで固定したいのは 6 つ。
 *
 *  1. `floating` が レベルの一員で、API のホワイトリストも 通る（新規 API は 作らない）
 *  2. 出題は 1 語 + ダミー 6 = 7 語。絵文字は 出さない（文字だけで さがす）
 *  3. 初期配置は シード付きで 決まり、重ならない
 *  4. 動きは 120〜250px/s。端でも 単語同士でも 跳ね返り、重なりを 残さない
 *  5. 当たり判定は 文字の 外接矩形 + 12px、最小 48×48
 *  6. 狭い画面では 4 語に 減らしても 正解は 残す
 */

// quiz.ts は 拡張子なしの 相対 import を 持つので、解決フックを 挟んでから 読む
register("./ts-loader.mjs", pathToFileURL(import.meta.filename));

const floating = await import("../../src/lib/quiz/floating.ts");
const { buildFloatingQuestion, buildRound, isQuizLevelId, quizLevels, QUIZ_LENGTH } =
  await import("../../src/lib/quiz.ts");
const { categories, findWordById } = await import("../../src/lib/words.ts");

const {
  clampBodies,
  createRng,
  hashSeed,
  hitRect,
  hitTest,
  initialBodies,
  overlaps,
  PERSONALITIES,
  shuffleWith,
  SPEED_MAX,
  SPEED_MIN,
  stepBodies,
  visibleIndexes,
} = floating;

/** テスト用の 体（物理の 1 語）。指定した 項目だけ 差し替える */
function makeBody(overrides = {}) {
  return {
    id: "a",
    x: 0,
    y: 0,
    width: 100,
    height: 60,
    personality: "bouncy",
    vx: 0,
    vy: 0,
    pauseFor: 0,
    pauseIn: 0,
    pauseEvery: 0,
    pauseLength: 0,
    phase: 0,
    ...overrides,
  };
}

function speedOf(body) {
  return Math.hypot(body.vx, body.vy);
}

const POS_BY_EN = new Map(
  categories.flatMap((category) => category.words.map((word) => [word.en, word.pos])),
);

/* ------------------------------------------------------------------ *
 * 乱数
 * ------------------------------------------------------------------ */

describe("シード付き乱数 (#172)", () => {
  test("同じシードなら 同じ列、違うシードなら 違う列", () => {
    const a = Array.from({ length: 5 }, createRng(1234));
    const b = Array.from({ length: 5 }, createRng(1234));
    const c = Array.from({ length: 5 }, createRng(1235));
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
  });

  test("値は 0 以上 1 未満", () => {
    const rng = createRng(99);
    for (let i = 0; i < 500; i++) {
      const value = rng();
      assert.ok(value >= 0 && value < 1, `乱数の範囲外: ${value}`);
    }
  });

  test("hashSeed は 同じ文字列で 同じ値、違う文字列で 違う値", () => {
    assert.equal(hashSeed("floating:0"), 2555220761);
    assert.equal(hashSeed("floating:1"), 2538443142);
    assert.notEqual(hashSeed("floating:0"), hashSeed("floating:1"));
  });

  test("shuffleWith は 元の配列を 書き換えない", () => {
    const source = [1, 2, 3, 4, 5];
    const shuffled = shuffleWith(source, createRng(7));
    assert.deepEqual(source, [1, 2, 3, 4, 5]);
    assert.deepEqual([...shuffled].sort(), [1, 2, 3, 4, 5]);
  });
});

/* ------------------------------------------------------------------ *
 * 初期配置
 * ------------------------------------------------------------------ */

const LABELS = ["elephant", "cat", "banana", "school", "rabbit", "bread", "door"];
const INPUTS = LABELS.map((id) => ({ id, width: 160, height: 64 }));
const FIELD = { width: 800, height: 500 };

describe("初期配置 (#172)", () => {
  test("シードが 同じなら 座標も 個性も 同じ（決定的）", () => {
    const a = initialBodies(INPUTS, FIELD, createRng(1234));
    const b = initialBodies(INPUTS, FIELD, createRng(1234));
    assert.deepEqual(a, b);
  });

  test("固定シードでの 座標（iPad 横の 目安）", () => {
    const bodies = initialBodies(INPUTS, FIELD, createRng(1234));
    assert.deepEqual(
      bodies.map((body) => [body.id, body.x, body.y, body.personality]),
      [
        ["elephant", 450, 394, "bouncy"],
        ["cat", 104, 350, "floaty"],
        ["banana", 169, 181, "wobbly"],
        ["school", 556, 219, "bouncy"],
        ["rabbit", 408, 86, "floaty"],
        ["bread", 342, 222, "wobbly"],
        ["door", 596, 313, "bouncy"],
      ],
    );
  });

  test("重ならない・画面の 中に 収まる", () => {
    for (const seed of [1, 2, 3, 1234, 20261224, 99999]) {
      const bodies = initialBodies(INPUTS, FIELD, createRng(seed));
      for (const body of bodies) {
        assert.ok(body.x >= 0 && body.y >= 0, `${seed}: 画面の 外 (左上) ${body.id}`);
        assert.ok(body.x + body.width <= FIELD.width, `${seed}: 右に はみ出す ${body.id}`);
        assert.ok(body.y + body.height <= FIELD.height, `${seed}: 下に はみ出す ${body.id}`);
      }
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          assert.ok(
            !overlaps(bodies[i], bodies[j]),
            `${seed}: ${bodies[i].id} と ${bodies[j].id} が 重なっている`,
          );
        }
      }
    }
  });

  test("動きの 個性は 3 つとも 登場する", () => {
    const bodies = initialBodies(INPUTS, FIELD, createRng(1234));
    for (const personality of PERSONALITIES) {
      assert.ok(
        bodies.some((body) => body.personality === personality),
        `${personality} の 単語が ない`,
      );
    }
  });

  test("速さは 120〜250px/s の 範囲", () => {
    for (const seed of [1, 2, 3, 1234, 20261224]) {
      for (const body of initialBodies(INPUTS, FIELD, createRng(seed))) {
        const speed = speedOf(body);
        assert.ok(
          speed >= SPEED_MIN && speed <= SPEED_MAX,
          `${seed}: ${body.id} の 速さが 範囲外 ${speed}`,
        );
      }
    }
  });

  test("個性を 外から 渡せる（画面の 表示順と 揃えるため）", () => {
    const given = ["wobbly", "bouncy", "floaty", "bouncy", "wobbly", "floaty", "bouncy"];
    const bodies = initialBodies(INPUTS, FIELD, createRng(1234), given);
    assert.deepEqual(
      bodies.map((body) => body.personality),
      given,
    );
  });

  test("狭い 画面でも 置ける（4 語・390px 幅）", () => {
    const inputs = INPUTS.slice(0, 4);
    const bounds = { width: 330, height: 500 };
    const bodies = initialBodies(inputs, bounds, createRng(4321));
    for (const body of bodies) {
      assert.ok(body.x >= 0 && body.x + body.width <= bounds.width);
      assert.ok(body.y >= 0 && body.y + body.height <= bounds.height);
    }
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        assert.ok(!overlaps(bodies[i], bodies[j]));
      }
    }
  });
});

/* ------------------------------------------------------------------ *
 * 画面の端での 反射
 * ------------------------------------------------------------------ */

describe("端での 反射 (#172)", () => {
  test("左の 端で 跳ね返る", () => {
    const body = makeBody({ x: 1, y: 50, vx: -200 });
    const [next] = stepBodies([body], FIELD, 0.05);
    assert.equal(next.x, 0);
    assert.equal(next.vx, 200);
  });

  test("右の 端で 跳ね返る", () => {
    const body = makeBody({ x: FIELD.width - 100 - 1, y: 50, vx: 200 });
    const [next] = stepBodies([body], FIELD, 0.05);
    assert.equal(next.x, FIELD.width - 100);
    assert.equal(next.vx, -200);
  });

  test("上と 下の 端で 跳ね返る", () => {
    const top = makeBody({ x: 50, y: 1, vy: -200 });
    assert.equal(stepBodies([top], FIELD, 0.05)[0].vy, 200);

    const bottom = makeBody({ x: 50, y: FIELD.height - 60 - 1, vy: 200 });
    const [nextBottom] = stepBodies([bottom], FIELD, 0.05);
    assert.equal(nextBottom.y, FIELD.height - 60);
    assert.equal(nextBottom.vy, -200);
  });

  test("引数の 体を 書き換えない（純関数）", () => {
    const bodies = initialBodies(INPUTS, FIELD, createRng(5));
    const snapshot = JSON.parse(JSON.stringify(bodies));
    stepBodies(bodies, FIELD, 0.05);
    assert.deepEqual(bodies, snapshot);
  });
});

/* ------------------------------------------------------------------ *
 * 単語同士の 衝突
 * ------------------------------------------------------------------ */

describe("単語同士の 衝突 (#172)", () => {
  test("重なったら 押し離して 跳ね返る", () => {
    const a = makeBody({ id: "a", x: 100, y: 100, vx: 120, vy: 0 });
    const b = makeBody({ id: "b", x: 190, y: 100, vx: -120, vy: 0 });
    const [na, nb] = stepBodies([a, b], FIELD, 0.01);
    assert.ok(!overlaps(na, nb), "重なりが 残っている");
    assert.equal(na.vx, -120);
    assert.equal(nb.vx, 120);
    assert.ok(na.x < nb.x, "左右が 入れ替わっている");
  });

  test("縦に 重なったら 縦に 押し離す", () => {
    const a = makeBody({ id: "a", x: 100, y: 100, width: 160, vx: 0, vy: 120 });
    const b = makeBody({ id: "b", x: 100, y: 150, width: 160, vx: 0, vy: -120 });
    const [na, nb] = stepBodies([a, b], FIELD, 0.01);
    assert.ok(!overlaps(na, nb), "重なりが 残っている");
    assert.equal(na.vy, -120);
    assert.equal(nb.vy, 120);
    assert.ok(na.y < nb.y, "上下が 入れ替わっている");
  });

  test("止まっている 単語に ぶつかると、動いた側だけ 跳ね返る", () => {
    const a = makeBody({ id: "a", x: 100, y: 100, vx: 150, vy: 0 });
    const b = makeBody({
      id: "b",
      x: 196,
      y: 100,
      vx: 0,
      vy: 0,
      personality: "floaty",
      pauseEvery: 2,
      pauseIn: 99,
      pauseFor: 1,
    });
    const [na, nb] = stepBodies([a, b], FIELD, 0.01);
    assert.ok(!overlaps(na, nb), "重なりが 残っている");
    assert.equal(na.vx, -150);
    assert.equal(nb.vx, 0, "止まっていた 単語は 動きださない");
  });

  test("たくさん 動かしても 重ならない・画面の 中に 収まる", () => {
    for (const seed of [1, 7, 1234, 20261224]) {
      let bodies = initialBodies(INPUTS, FIELD, createRng(seed));
      const dt = 1 / 60;
      for (let frame = 0; frame < 900; frame++) {
        bodies = stepBodies(bodies, FIELD, dt);

        for (const body of bodies) {
          assert.ok(body.x >= -0.001 && body.y >= -0.001, `${seed}@${frame}: 画面の 外`);
          assert.ok(
            body.x + body.width <= FIELD.width + 0.001 &&
              body.y + body.height <= FIELD.height + 0.001,
            `${seed}@${frame}: 右・下に はみ出す`,
          );
          const speed = speedOf(body);
          assert.ok(
            speed >= SPEED_MIN - 0.001 && speed <= SPEED_MAX + 0.001,
            `${seed}@${frame}: 速さが 範囲外 ${speed}`,
          );
        }
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            assert.ok(
              !overlaps(bodies[i], bodies[j]),
              `${seed}@${frame}: ${bodies[i].id} と ${bodies[j].id} が 重なった`,
            );
          }
        }
      }
    }
  });
});

/* ------------------------------------------------------------------ *
 * ふわふわ（ときどき 止まる）
 * ------------------------------------------------------------------ */

describe("ふわふわの 立ち止まり (#172)", () => {
  /** 0.05 秒ずつ n 回 進める（1 フレームの 上限が 0.05 秒） */
  function advance(body, n) {
    let current = body;
    for (let i = 0; i < n; i++) {
      [current] = stepBodies([current], FIELD, 0.05);
    }
    return current;
  }

  test("止まっている 間は 動かず、しばらくすると また 動く", () => {
    let body = makeBody({
      x: 20,
      y: 200,
      vx: 120,
      vy: 0,
      personality: "floaty",
      pauseEvery: 2,
      pauseIn: 0.6,
      pauseLength: 0.8,
      pauseFor: 0,
    });

    /* 最初は 1 秒に 6px ずつ 動いている */
    let frames = 0;
    while (body.pauseFor === 0 && frames < 40) {
      body = advance(body, 1);
      frames += 1;
    }
    assert.ok(body.pauseFor > 0, "いつまでも 止まらない");
    assert.ok(body.x > 20, "止まる前に 動いていない");

    /* 止まってから 0.8 秒 の 間は 動かない */
    const stopped = body;
    const paused = advance(stopped, 10);
    assert.equal(paused.x, stopped.x, "止まっている 間に 動いている");
    assert.ok(paused.pauseFor > 0, "もう 動きだしている");

    /* 止まり切った あと 1 フレームで また 動きだす */
    let done = paused;
    while (done.pauseFor > 0) done = advance(done, 1);
    const moved = advance(done, 1);
    assert.equal(moved.x, done.x + 6, "止まった あと 動きださない");
  });
});

/* ------------------------------------------------------------------ *
 * 当たり判定
 * ------------------------------------------------------------------ */

describe("当たり判定 (#172)", () => {
  test("外接矩形 + 12px の 余白", () => {
    assert.deepEqual(hitRect({ x: 100, y: 100, width: 80, height: 40 }), {
      x: 88,
      y: 88,
      width: 104,
      height: 64,
    });
  });

  test("小さな 文字は 48×48 に 広げる（中心は 揃える）", () => {
    assert.deepEqual(hitRect({ x: 100, y: 100, width: 20, height: 20 }), {
      x: 86,
      y: 86,
      width: 48,
      height: 48,
    });
  });

  test("余白の 中の タップは 当たる / その外は 当たらない", () => {
    const rects = [{ x: 100, y: 100, width: 80, height: 40 }];
    /* 文字の 左下 から 10px 外（余白 12px の 中） */
    assert.equal(hitTest(rects, { x: 90, y: 150 }), 0);
    /* 余白の 外 */
    assert.equal(hitTest(rects, { x: 87, y: 100 }), null);
    assert.equal(hitTest(rects, { x: 100, y: 100 }), 0);
  });

  test("当たり判定が 重なったら 中心が 近い ほう", () => {
    const rects = [
      { x: 100, y: 100, width: 80, height: 40 },
      { x: 190, y: 100, width: 80, height: 40 },
    ];
    assert.equal(hitTest(rects, { x: 140, y: 120 }), 0);
    assert.equal(hitTest(rects, { x: 230, y: 120 }), 1);
    /* 2 つの 間（どちらの 余白にも 入る）は 中心が 近い ほう */
    assert.equal(hitTest(rects, { x: 184, y: 120 }), 0);
    assert.equal(hitTest(rects, { x: 186, y: 120 }), 1);
  });

  test("単語が 無ければ null", () => {
    assert.equal(hitTest([], { x: 0, y: 0 }), null);
  });

  test("画面が 狭くなったら 中へ 戻す", () => {
    const bodies = [makeBody({ x: 600, y: 300, vx: 100, vy: 100 })];
    const [clamped] = clampBodies(bodies, { width: 400, height: 200 });
    assert.deepEqual({ x: clamped.x, y: clamped.y }, { x: 300, y: 140 });
  });
});

/* ------------------------------------------------------------------ *
 * 狭い画面の 語数
 * ------------------------------------------------------------------ */

describe("画面に 出す 語数 (#172)", () => {
  test("iPad 横は 7 語（全部）", () => {
    assert.deepEqual(visibleIndexes(7, 3, 7, createRng(1)), [0, 1, 2, 3, 4, 5, 6]);
  });

  test("iPhone 縦は 4 語で、正解は 必ず 残る", () => {
    for (let answer = 0; answer < 7; answer++) {
      for (const seed of [1, 2, 3, 99]) {
        const indexes = visibleIndexes(7, answer, 4, createRng(seed));
        assert.equal(indexes.length, 4);
        assert.equal(new Set(indexes).size, 4);
        assert.ok(indexes.includes(answer), `正解が 消えた (answer=${answer})`);
        for (const index of indexes) assert.ok(index >= 0 && index < 7);
      }
    }
  });

  test("同じシードなら 同じ 顔ぶれ", () => {
    const a = visibleIndexes(7, 2, 4, createRng(77));
    const b = visibleIndexes(7, 2, 4, createRng(77));
    assert.deepEqual(a, b);
  });
});

/* ------------------------------------------------------------------ *
 * 出題（#85 の 再利用）
 * ------------------------------------------------------------------ */

describe("うごく ことばさがしの レベル (#172)", () => {
  test("quizLevels に floating があり、表示名は「うごく ことばさがし」", () => {
    const level = quizLevels.find((item) => item.id === "floating");
    assert.ok(level, "floating が レベルに 無い");
    assert.equal(level.label, "うごく ことばさがし");
  });

  test("API の ホワイトリスト (isQuizLevelId) を 通る", () => {
    assert.equal(isQuizLevelId("floating"), true);
  });

  test("buildRound で 8 問 作れる（同じ レベル一覧から 呼ばれる前提）", () => {
    const round = buildRound("floating", QUIZ_LENGTH);
    assert.equal(round.length, QUIZ_LENGTH);
    for (const question of round) {
      assert.ok(Number.isInteger(question.answer));
      assert.ok(question.answer >= 0 && question.answer < question.choices.length);
    }
    assert.equal(new Set(round.map((q) => q.wordId)).size, round.length);
  });
});

describe("うごく ことばさがしの 出題 (#172)", () => {
  const rounds = Array.from({ length: 60 }, () => buildRound("floating", 12));

  test("1 語 + ダミー 6 = 7 語", () => {
    for (const round of rounds) {
      for (const question of round) {
        assert.equal(question.choices.length, 7, "選択肢は 7 語");
        assert.equal(new Set(question.choices).size, 7, "語が 重複している");
      }
    }
  });

  test("絵文字は 出さない（文字だけで さがす）", () => {
    for (const round of rounds) {
      for (const question of round) {
        assert.equal(question.pictures, undefined, "絵文字の 選択肢が ある");
        assert.equal(question.display, undefined, "絵文字を 出している");
      }
    }
  });

  test("正解は 実在する 単語で、音声を 持つ（音だけで 解ける）", () => {
    for (const round of rounds) {
      for (const question of round) {
        const found = findWordById(question.wordId);
        assert.ok(found, `wordId が 語彙に 無い: ${question.wordId}`);
        assert.equal(question.choices[question.answer], found.word.en);
        assert.ok(
          typeof found.word.audio === "string" && found.word.audio.length > 0,
          `音声が 無い: ${found.word.id}`,
        );
      }
    }
  });

  test("名詞だけを 使う（#85 と 同じ 語彙）", () => {
    for (const round of rounds) {
      for (const question of round) {
        for (const choice of question.choices) {
          assert.equal(POS_BY_EN.get(choice), "noun", `名詞でない選択肢: ${choice}`);
        }
      }
    }
  });

  test("直近に 出した 語は 続けて 出さない", () => {
    const used = [];
    const rng = createRng(20261224);
    for (let i = 0; i < 40; i++) {
      const question = buildFloatingQuestion(rng, used.slice(-7));
      assert.ok(
        !used.slice(-7).includes(question.wordId),
        `続けて 出た: ${question.wordId}`,
      );
      used.push(question.wordId);
    }
  });

  test("同じ シードなら 同じ 出題", () => {
    const a = buildFloatingQuestion(createRng(5), []);
    const b = buildFloatingQuestion(createRng(5), []);
    assert.deepEqual(a, b);
  });

  test("正解の 位置は 偏らない", () => {
    const counts = Array.from({ length: 7 }, () => 0);
    for (const round of rounds) {
      for (const question of round) counts[question.answer] += 1;
    }
    for (const [index, count] of counts.entries()) {
      assert.ok(count > 0, `正解が 位置 ${index} に 一度も 来ない`);
    }
  });
});

describe("混み合う 画面の 初期配置", () => {
  const overlapping = (bodies) => bodies.some((a, i) => bodies.slice(i + 1).some((b) => overlaps(a, b)));

  test("iPhone 横の 大きさで、何問 進んでも 重ならない", () => {
    const inputs = [100, 118, 82, 154, 136, 118, 100].map((width, i) => ({ id: String(i), width, height: 93 }));
    for (let turn = 0; turn < 300; turn++) {
      const bodies = initialBodies(inputs, { width: 824, height: 244 }, createRng(hashSeed(`crowded:${turn}`)));
      assert.equal(overlapping(bodies), false, `turn ${turn}`);
    }
  });

  test("乱数で 空きが 見つからないほど 詰まっていても、ます目に 並ぶ", () => {
    const inputs = Array.from({ length: 6 }, (_, i) => ({ id: String(i), width: 100, height: 60 }));
    const bodies = initialBodies(inputs, { width: 300, height: 120 }, createRng(1));
    assert.equal(overlapping(bodies), false);
  });
});

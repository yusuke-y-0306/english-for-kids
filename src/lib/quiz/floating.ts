/**
 * うごく ことばさがし の 物理と 当たり判定 — issue #172
 *
 * ここは **画面に依存しない純関数だけ** を置く。React も DOM も触らない。
 * おかげで「ぶつかったら跳ね返る」「重ならない」「指の位置で当たる」を
 * 座標を固定した単体テストで押さえられる（`tests/unit/quiz-floating.test.mjs`）。
 *
 * 決めごと（#172 の たのしさ第一）:
 *  - 速度は **120〜250px/s**。20〜60px/s は「止まって見える」ので使わない
 *  - 乱数は **シード付き**（`createRng`）。同じシードなら同じ配置・同じ動き
 *  - 動きの個性は 3 つ（ぴょんぴょん / ふわふわ / ゆらゆら）。
 *    色で見分けさせるのではなく、動きで差をつける
 *  - 単語は矩形として扱い、画面の端と 単語同士 で跳ね返る。重なりは残さない
 */

export type Rng = () => number;

export type Bounds = { width: number; height: number };

export type Rect = { x: number; y: number; width: number; height: number };

export type Personality = "bouncy" | "floaty" | "wobbly";

export const PERSONALITIES: readonly Personality[] = ["bouncy", "floaty", "wobbly"];

/**
 * 1 秒あたりの移動距離 (px)。3 つの個性とも 120〜250 の 中に収める。
 * ぴょんぴょん = 速め / ふわふわ = ゆっくり + ときどき止まる / ゆらゆら = 中くらい + 蛇行
 */
const SPEED_RANGE: Record<Personality, { min: number; max: number }> = {
  bouncy: { min: 190, max: 250 },
  floaty: { min: 120, max: 170 },
  wobbly: { min: 150, max: 200 },
};

/** 全体の 下限・上限（テストと ドキュメントの 基準値） */
export const SPEED_MIN = 120;
export const SPEED_MAX = 250;

/** 当たり判定の 余白と 最小サイズ (px) */
export const HIT_PADDING = 12;
export const MIN_HIT_SIZE = 48;

/** 1 フレームで進める最大時間。遅い端末で ワープしないための上限 */
export const MAX_STEP_SECONDS = 0.05;

/** 初期配置で 単語どうしに あける ゆとり (px) */
const PLACE_GAP = 10;

/** 重なりを解いたあとに 足す わずかな余白。浮動小数の誤差で めり込まないため */
const SEPARATION_EPSILON = 0.5;

export type FloatingWordInput = {
  id: string;
  width: number;
  height: number;
};

export type FloatingBody = Rect & {
  id: string;
  personality: Personality;
  vx: number;
  vy: number;
  /** ふわふわ: 止まっている 残り時間 (秒)。0 なら 動いている */
  pauseFor: number;
  /** ふわふわ: つぎに 止まるまでの 残り時間 (秒) */
  pauseIn: number;
  /** ふわふわ: 止まる 間隔 (秒)。0 なら 止まらない（他の個性） */
  pauseEvery: number;
  /** ふわふわ: 1 回の 立ち止まりの 長さ (秒) */
  pauseLength: number;
  /** ゆらゆら: 進行方向を ゆらす 位相 (ラジアン) */
  phase: number;
};

/* ------------------------------------------------------------------ *
 * 乱数（シード付き）
 * ------------------------------------------------------------------ */

/**
 * mulberry32 — 32bit の シードから 0〜1 の 乱数を返す。
 * 小さく速く、同じシードなら必ず同じ列になる。
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 文字列 → 32bit シード (FNV-1a)。単語 ID から 配置のシードを作る */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** シード付きシャッフル（Fisher–Yates） */
export function shuffleWith<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * 矩形
 * ------------------------------------------------------------------ */

/** 2 つの矩形が 重なるか。`gap` を渡すと その分だけ 離れていることも 求める */
export function overlaps(a: Rect, b: Rect, gap = 0): boolean {
  return (
    a.x < b.x + b.width + gap &&
    b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap &&
    b.y < a.y + a.height + gap
  );
}

function clampPosition(body: FloatingBody, bounds: Bounds): void {
  const maxX = Math.max(0, bounds.width - body.width);
  const maxY = Math.max(0, bounds.height - body.height);
  if (body.x < 0) {
    body.x = 0;
    if (body.vx < 0) body.vx = -body.vx;
  } else if (body.x > maxX) {
    body.x = maxX;
    if (body.vx > 0) body.vx = -body.vx;
  }
  if (body.y < 0) {
    body.y = 0;
    if (body.vy < 0) body.vy = -body.vy;
  } else if (body.y > maxY) {
    body.y = maxY;
    if (body.vy > 0) body.vy = -body.vy;
  }
}

/* ------------------------------------------------------------------ *
 * 初期配置
 * ------------------------------------------------------------------ */

function placeOne(
  width: number,
  height: number,
  bounds: Bounds,
  placed: readonly Rect[],
  rng: Rng,
): { x: number; y: number } | null {
  const maxX = Math.max(0, bounds.width - width);
  const maxY = Math.max(0, bounds.height - height);

  /* まず シード付きの 乱数で 候補を探す（毎回 同じ順番で試す） */
  for (let attempt = 0; attempt < 80; attempt++) {
    const x = Math.round(rng() * maxX);
    const y = Math.round(rng() * maxY);
    const candidate = { x, y, width, height };
    if (placed.every((other) => !overlaps(candidate, other, PLACE_GAP))) {
      return { x, y };
    }
  }

  /* 乱数が 当たらなかったら すみずみから 走査して 必ず置く（決定的） */
  for (let y = 0; y <= maxY; y += 8) {
    for (let x = 0; x <= maxX; x += 8) {
      const candidate = { x, y, width, height };
      if (placed.every((other) => !overlaps(candidate, other))) {
        return { x, y };
      }
    }
  }
  return null;
}

/** 置き直す 回数の 上限 */
const LAYOUT_ATTEMPTS = 40;

/**
 * 単語の 初期配置と 初速を シードから 決める。
 *
 * - 重ならない（空きが 無ければ 全体を 置き直し、最後は ます目に 並べる）
 * - 個性は 3 つを 順番に配る（偏らない）。開始位置はシードでずらす
 *   （画面側が 表示順に合わせて 個性を渡すこともできる）
 * - 速さは 個性ごとの 範囲で 120〜250px/s
 */
export function initialBodies(
  inputs: readonly FloatingWordInput[],
  bounds: Bounds,
  rng: Rng,
  personalities?: readonly Personality[],
): FloatingBody[] {
  const offset = Math.floor(rng() * PERSONALITIES.length);
  /*
   * 1 語ずつ 置くと、先に 置いた 語の せいで 空きが 足りなくなることが ある。
   * そのときは 最初から 置き直し、最後の 回は ます目に 並べる。
   */
  const cellWidth = Math.max(...inputs.map((input) => input.width));
  const cellHeight = Math.max(...inputs.map((input) => input.height));
  const columns = Math.max(1, Math.floor(bounds.width / cellWidth));
  const cellOf = (input: FloatingWordInput, i: number) => ({
    x: Math.min((i % columns) * cellWidth, Math.max(0, bounds.width - input.width)),
    y: Math.min(Math.floor(i / columns) * cellHeight, Math.max(0, bounds.height - input.height)),
  });

  let bodies: FloatingBody[] = [];
  for (let attempt = 0; attempt <= LAYOUT_ATTEMPTS && bodies.length < inputs.length; attempt++) {
    const placed: Rect[] = [];
    bodies = [];

    for (const [i, input] of inputs.entries()) {
      const personality =
        personalities?.[i] ?? PERSONALITIES[(i + offset) % PERSONALITIES.length];
      const position =
        attempt < LAYOUT_ATTEMPTS
          ? placeOne(input.width, input.height, bounds, placed, rng)
          : cellOf(input, i);
      if (!position) break;
      const { x, y } = position;
      placed.push({ x, y, width: input.width, height: input.height });
  
      const angle = rng() * Math.PI * 2;
      const range = SPEED_RANGE[personality];
      const speed = range.min + rng() * (range.max - range.min);
  
      const floaty = personality === "floaty";
      const pauseEvery = floaty ? 2.2 + rng() * 2.6 : 0;
      const pauseLength = floaty ? 0.4 + rng() * 0.5 : 0;
      const pauseIn = floaty ? pauseEvery * (0.35 + rng() * 0.6) : 0;
  
      bodies.push({
        id: input.id,
        x,
        y,
        width: input.width,
        height: input.height,
        personality,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        pauseFor: 0,
        pauseIn,
        pauseEvery,
        pauseLength,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  return bodies;
}

/* ------------------------------------------------------------------ *
 * 動き
 * ------------------------------------------------------------------ */

function isPaused(body: FloatingBody): boolean {
  return body.pauseFor > 0;
}

/** 2 つの単語が ぶつかったときの 跳ね返り。重なりも ここで解く */
function resolvePair(a: FloatingBody, b: FloatingBody): void {
  const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  if (overlapX <= 0) return;
  const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (overlapY <= 0) return;

  const aPaused = isPaused(a);
  const bPaused = isPaused(b);
  if (aPaused && bPaused) return;

  const aCenterX = a.x + a.width / 2;
  const bCenterX = b.x + b.width / 2;
  const aCenterY = a.y + a.height / 2;
  const bCenterY = b.y + b.height / 2;

  if (overlapX < overlapY) {
    /* 横に押し離す */
    const push = overlapX + SEPARATION_EPSILON;
    const aLeft = aCenterX <= bCenterX;
    const aPush = aPaused ? 0 : bPaused ? push : push / 2;
    const bPush = bPaused ? 0 : aPaused ? push : push / 2;
    if (aLeft) {
      a.x -= aPush;
      b.x += bPush;
    } else {
      a.x += aPush;
      b.x -= bPush;
    }
    /* 近づいている向きなら 跳ね返す。
       速度の 大きさ（＝個性ごとの 速さ）は 変えない: 交換すると 0 になり得る */
    const approaching = aLeft ? a.vx > b.vx : a.vx < b.vx;
    if (approaching) {
      if (aPaused) b.vx = -b.vx;
      else if (bPaused) a.vx = -a.vx;
      else {
        a.vx = -a.vx;
        b.vx = -b.vx;
      }
    }
  } else {
    /* 縦に押し離す */
    const push = overlapY + SEPARATION_EPSILON;
    const aTop = aCenterY <= bCenterY;
    const aPush = aPaused ? 0 : bPaused ? push : push / 2;
    const bPush = bPaused ? 0 : aPaused ? push : push / 2;
    if (aTop) {
      a.y -= aPush;
      b.y += bPush;
    } else {
      a.y += aPush;
      b.y -= bPush;
    }
    const approaching = aTop ? a.vy > b.vy : a.vy < b.vy;
    if (approaching) {
      if (aPaused) b.vy = -b.vy;
      else if (bPaused) a.vy = -a.vy;
      else {
        a.vy = -a.vy;
        b.vy = -b.vy;
      }
    }
  }
}

/**
 * `dt` 秒ぶん 動かす。返り値は 新しい配列（引数は 書き換えない）。
 *
 * 1. 立ち止まり中の 単語は 動かさない（ぶつかられたら 押される）
 * 2. ゆらゆらは 進行方向を すこしずつ 曲げる
 * 3. 画面の端で 反射
 * 4. 単語同士の 重なりを 解いて 反射
 */
export function stepBodies(
  bodies: readonly FloatingBody[],
  bounds: Bounds,
  dt: number,
): FloatingBody[] {
  const step = Math.max(0, Math.min(dt, MAX_STEP_SECONDS));
  const next = bodies.map((body) => ({ ...body }));
  if (step === 0) return next;

  for (const body of next) {
    if (body.pauseEvery > 0) {
      if (body.pauseFor > 0) {
        body.pauseFor = Math.max(0, body.pauseFor - step);
        if (body.pauseFor === 0) body.pauseIn = body.pauseEvery;
        continue;
      }
      body.pauseIn -= step;
      if (body.pauseIn <= 0) {
        body.pauseFor = body.pauseLength;
        body.pauseIn = 0;
        continue;
      }
    }

    if (body.personality === "wobbly") {
      body.phase += step;
      const speed = Math.hypot(body.vx, body.vy);
      if (speed > 0) {
        const angle = Math.atan2(body.vy, body.vx) + Math.sin(body.phase * 1.7) * 0.9 * step;
        body.vx = Math.cos(angle) * speed;
        body.vy = Math.sin(angle) * speed;
      }
    }

    body.x += body.vx * step;
    body.y += body.vy * step;
  }

  for (const body of next) clampPosition(body, bounds);

  /* 2 回まわす: 3 語以上が 同時に ぶつかったときも 重なりを 残さない */
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < next.length; i++) {
      for (let j = i + 1; j < next.length; j++) {
        resolvePair(next[i], next[j]);
      }
    }
    for (const body of next) clampPosition(body, bounds);
  }

  return next;
}

/** 画面の大きさが変わったとき、はみ出した単語を 内側へ戻す */
export function clampBodies(
  bodies: readonly FloatingBody[],
  bounds: Bounds,
): FloatingBody[] {
  return bodies.map((body) => {
    const next = { ...body };
    clampPosition(next, bounds);
    return next;
  });
}

/* ------------------------------------------------------------------ *
 * 当たり判定
 * ------------------------------------------------------------------ */

/**
 * 文字の外接矩形に 余白 12px を足した 当たり判定。最小 48×48px。
 * 小さく広げるときは 中心を 揃える（文字の真ん中を 押せば 当たる）。
 */
export function hitRect(
  rect: Rect,
  padding: number = HIT_PADDING,
  minSize: number = MIN_HIT_SIZE,
): Rect {
  const width = Math.max(rect.width + padding * 2, minSize);
  const height = Math.max(rect.height + padding * 2, minSize);
  return {
    x: rect.x - (width - rect.width) / 2,
    y: rect.y - (height - rect.height) / 2,
    width,
    height,
  };
}

/**
 * 指が触れた位置にある単語を返す。無ければ null。
 * 当たり判定が 重なったときは 中心が いちばん近い単語（同じなら 先の単語）。
 */
export function hitTest(
  rects: readonly Rect[],
  point: { x: number; y: number },
  padding: number = HIT_PADDING,
  minSize: number = MIN_HIT_SIZE,
): number | null {
  let best: number | null = null;
  let bestDistance = Infinity;

  rects.forEach((rect, i) => {
    const hit = hitRect(rect, padding, minSize);
    const inside =
      point.x >= hit.x &&
      point.x <= hit.x + hit.width &&
      point.y >= hit.y &&
      point.y <= hit.y + hit.height;
    if (!inside) return;

    const dx = point.x - (rect.x + rect.width / 2);
    const dy = point.y - (rect.y + rect.height / 2);
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });

  return best;
}

/* ------------------------------------------------------------------ *
 * 画面に出す単語の 抜き出し
 * ------------------------------------------------------------------ */

/**
 * 狭い画面（iPhone 縦）では 4 語に減らす。**正解は必ず残す**。
 * 残りは シード付きで 選ぶ（呼ぶたびに 違う顔ぶれになる）。
 */
export function visibleIndexes(
  count: number,
  answer: number,
  limit: number,
  rng: Rng,
): number[] {
  if (count <= limit) return Array.from({ length: count }, (_, i) => i);
  const others = Array.from({ length: count }, (_, i) => i).filter((i) => i !== answer);
  const picked = shuffleWith(others, rng).slice(0, Math.max(0, limit - 1));
  return shuffleWith([answer, ...picked], rng);
}

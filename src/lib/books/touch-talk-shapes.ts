/**
 * タッチ＆トーク絵本の部品カタログ — issue #155
 *
 * 絵は「背景」＋「オブジェクト（形）」の組み合わせで作る。形の名前（かなラベル）・
 * ARIA ラベル・まちがいタップのヒントはすべてここで 1 つに持つ（画面と検証が
 * 同じ名前を見るため）。
 *
 * 依存を持たない（純粋な定数だけ）ので、`node --test` の型ストリッピングで
 * 直接 import できる。
 */

export type TouchTalkShape = { id: string; label: string };

export const TOUCH_TALK_SHAPES = {
  buddy: { id: "buddy", label: "バディ" },
  mom: { id: "mom", label: "ママ" },
  shopkeeper: { id: "shopkeeper", label: "おみせの ひと" },
  door: { id: "door", label: "ドア" },
  sign: { id: "sign", label: "かんばん" },
  milk: { id: "milk", label: "ぎゅうにゅう" },
  bread: { id: "bread", label: "パン" },
  apple: { id: "apple", label: "りんご" },
  banana: { id: "banana", label: "バナナ" },
  egg: { id: "egg", label: "たまご" },
  coin: { id: "coin", label: "おかね" },
  bag: { id: "bag", label: "バッグ" },
  bird: { id: "bird", label: "とり" },
  house: { id: "house", label: "おうち" },
} as const satisfies Record<string, TouchTalkShape>;

export type TouchTalkShapeId = keyof typeof TOUCH_TALK_SHAPES;

export const TOUCH_TALK_BACKGROUNDS = ["room", "street", "shop", "park", "kitchen"] as const;
export type TouchTalkBackgroundId = (typeof TOUCH_TALK_BACKGROUNDS)[number];

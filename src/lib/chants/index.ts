import actions from "../../../content/chants/actions.json" with { type: "json" };
import babyFamily from "../../../content/chants/baby-family.json" with { type: "json" };
import bigBear from "../../../content/chants/big-bear.json" with { type: "json" };
import catAndDog from "../../../content/chants/cat-and-dog.json" with { type: "json" };
import colors from "../../../content/chants/colors.json" with { type: "json" };
import home from "../../../content/chants/home.json" with { type: "json" };
import numbers from "../../../content/chants/numbers.json" with { type: "json" };
import sunUp from "../../../content/chants/sun-up.json" with { type: "json" };
import audioManifest from "../../../content/chants/_audio.json" with { type: "json" };
import { buildChants, type Chant, type ChantAudioManifest, type ChantSource } from "./load.ts";

/**
 * チャンツの一覧 — issue #89
 *
 * JSON は **静的に import する** (`content/vocabulary` と同じ理由)。実行時に fs で
 * 読むと、クライアントコンポーネントへタイミングを渡せない。
 * 追加したらこの配列にも足すこと (`tests/unit/chants.test.mjs` が
 * ディレクトリとの一致を検査する)。
 */
export const chantSources: ChantSource[] = [
  { path: "content/chants/sun-up.json", data: sunUp },
  { path: "content/chants/cat-and-dog.json", data: catAndDog },
  { path: "content/chants/big-bear.json", data: bigBear },
  { path: "content/chants/baby-family.json", data: babyFamily },
  { path: "content/chants/colors.json", data: colors },
  { path: "content/chants/numbers.json", data: numbers },
  { path: "content/chants/home.json", data: home },
  { path: "content/chants/actions.json", data: actions },
];

/** 生成された音声 manifest (`npm run chants:generate` が書く) */
export const chantAudioManifest = audioManifest as unknown as ChantAudioManifest;

export const chants: Chant[] = buildChants(chantSources, chantAudioManifest as unknown);

/** ID からチャンツを引く。無ければ null */
export function findChant(id: string): Chant | null {
  return chants.find((chant) => chant.id === id) ?? null;
}

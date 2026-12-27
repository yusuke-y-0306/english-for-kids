#!/usr/bin/env node
/**
 * Cloudflare Workers AI でゲーム画面の絵を作る — issue #177
 *
 * 使い方: node --env-file=.env.local scripts/generate-art.mjs <name>... [--force]
 * 一覧は scripts/art/mission-art.json。原画は art-raw/（コミットしない）に出る。
 * 1 日（UTC。Cloudflare の無料枠の区切り）に呼ぶ回数は DAILY_LIMIT まで。
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const DAILY_LIMIT = 50;
const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const LEDGER = ".art-usage.json";
const OUT = "art-raw";

const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
if (!account || !token) throw new Error("CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN がありません");

const args = process.argv.slice(2);
const force = args.includes("--force");
const names = args.filter((a) => !a.startsWith("--"));
const manifest = JSON.parse(await readFile(process.env.ART_MANIFEST ?? "scripts/art/mission-art.json", "utf8"));

const today = new Date().toISOString().slice(0, 10);
const ledger = existsSync(LEDGER) ? JSON.parse(await readFile(LEDGER, "utf8")) : {};
await mkdir(OUT, { recursive: true });

for (const name of names) {
  const spec = manifest.images[name];
  if (!spec) throw new Error(`一覧にない名前: ${name}`);
  const file = path.join(OUT, `${name}.png`);
  if (existsSync(file) && !force) {
    console.log(`skip ${name}（作成済み）`);
    continue;
  }
  if ((ledger[today] ?? 0) >= DAILY_LIMIT) throw new Error(`今日の上限 ${DAILY_LIMIT} 回に達しました`);

  const form = new FormData();
  form.append("prompt", `${spec.prompt} ${manifest.style}`);
  form.append("width", String(spec.width));
  form.append("height", String(spec.height));
  for (const [i, ref] of (spec.refs ?? []).entries()) {
    // 参照画像は 512px 未満にする必要がある
    let image = sharp(ref);
    // 透過 PNG の参照は、抜きやすい単色の背景に乗せる
    if (spec.flatten) image = image.flatten({ background: spec.flatten });
    const small = await image.resize(511, 511, { fit: "inside" }).png().toBuffer();
    form.append(`input_image_${i}`, new Blob([small], { type: "image/png" }), `ref${i}.png`);
  }

  // 失敗しても枠を使うことがあるので、呼ぶ前に数える
  ledger[today] = (ledger[today] ?? 0) + 1;
  await writeFile(LEDGER, `${JSON.stringify(ledger, null, 2)}\n`);

  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${MODEL}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.result?.image) {
    throw new Error(`${name}: HTTP ${res.status} ${JSON.stringify(body?.errors ?? body).slice(0, 400)}`);
  }
  await writeFile(file, await sharp(Buffer.from(body.result.image, "base64")).png().toBuffer());
  console.log(`ok ${name}（今日 ${ledger[today]}/${DAILY_LIMIT}）`);
}

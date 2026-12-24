#!/usr/bin/env node
/**
 * art-raw/ の原画の背景（単色のマゼンタ / シアン）を抜いて public/missions/otukai/ に出す — issue #177
 *
 * 使い方: node scripts/cutout-art.mjs
 */
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const OUT = "public/missions/otukai";
/** 背景の濃さ（0 = 原画のまま、1 = いちばん濃い） */
const BG_DEPTH = 0.8;

/** 色相（0-360）と彩度（0-1） */
function hueSat(r, g, b) {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return [0, 0];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / max];
}

await mkdir(OUT, { recursive: true });
for (const name of await readdir("art-raw")) {
  const source = path.join("art-raw", name);
  const target = path.join(OUT, name.replace(/\.png$/, ".webp"));
  if (name === "shop-bg.png") {
    // 水彩のままだと淡いので、濃いところほど濃くして線を立てる（白はほぼそのまま）
    const bg = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < bg.data.length; i++) {
      bg.data[i] = Math.round(bg.data[i] * (1 - BG_DEPTH + (BG_DEPTH * bg.data[i]) / 255));
    }
    await sharp(bg.data, { raw: bg.info }).modulate({ saturation: 1.25 }).webp({ quality: 82 }).toFile(target);
    continue;
  }
  const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [keyHue, keySat] = hueSat(data[0], data[1], data[2]);
  if (keySat < 0.25) throw new Error(`${name}: 左上が単色の背景ではありません`);
  for (let i = 0; i < data.length; i += 4) {
    const [h, s] = hueSat(data[i], data[i + 1], data[i + 2]);
    const diff = Math.abs(h - keyHue);
    if (Math.min(diff, 360 - diff) < 16 && s > keySat * 0.6) data[i + 3] = 0;
  }
  const raw = { width: info.width, height: info.height, channels: 4 };
  // ふちに残る背景色を 1px 削る
  const alpha = await sharp(data, { raw }).extractChannel(3).blur(1).linear(2, -255).raw().toBuffer();
  for (let p = 0; p < alpha.length; p++) data[p * 4 + 3] = Math.min(data[p * 4 + 3], alpha[p]);
  const trimmed = await sharp(data, { raw }).trim({ threshold: 1 }).png().toBuffer();
  await sharp(trimmed)
    .resize(640, 800, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 88 })
    .toFile(target);
}
console.log("ok");

import { defineConfig } from "@playwright/test";
import {
  BASE_URL,
  DATA_DIR,
  DEVICE_PROFILES,
  E2E_PORT,
  MASTER_KEY,
  REPORT_FILE,
  SESSION_SECRET,
  STATE_FILE,
} from "./scripts/e2e/constants.mjs";

/**
 * E2E ハーネスの設定。
 *
 * 方針:
 *  - **端末の基準は iPad 横 (#163)**。iPad は横に持って使うのが基本なので、
 *    1024×768 を素の状態にし、縦 (768×1024) と iPhone (390×844) へ畳む。
 *    `ipad` と `iphone` は全 spec、`ipad-tate` はレイアウト検証だけ
 *    (`responsive.spec.ts`) を回す — 機能は端末で変わらないため。
 *  - **環境を固定する** (ここが本体)。UA・タイムゾーン・データ置き場・シードを
 *    決め打ちにしないと、E2E は「たまに落ちるテスト」になる。
 *  - ブラウザエンジンは chromium のみ。iPad / iPhone の違いは viewport と
 *    `isMobile` / `hasTouch` で再現する (Safari 固有の不具合を踏んだら webkit を足す)。
 *  - 失敗時は trace を残す (スクリーンショットより再現性が高い)。
 *
 * 前段のフィクスチャ作成は `node scripts/e2e/prepare.mjs` (npm run test:e2e が実行)。
 */
export default defineConfig({
  testDir: "./tests/e2e",
  /* 同じユーザーのデータを共有するので並列にしない */
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI
    ? [["list"], ["json", { outputFile: REPORT_FILE }]]
    : [["list"]],
  use: {
    baseURL: BASE_URL,
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    storageState: STATE_FILE,
    trace: "retain-on-failure",
    video: "off",
    screenshot: "only-on-failure",
  },
  projects: Object.entries(DEVICE_PROFILES).map(([name, profile]) => ({
    name,
    testMatch: profile.testMatch,
    use: profile.use,
  })),
  webServer: {
    command: `npm run start -- -p ${E2E_PORT}`,
    url: `${BASE_URL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      AUTH_DATA_DIR: DATA_DIR,
      SESSION_SECRET,
      USERPOOL_MASTER_KEY: MASTER_KEY,
      /* 発音の自動再生や音声認識で外部に出ないようにする (E2E では使わない) */
      NEXT_PUBLIC_E2E: "1",
    },
  },
});

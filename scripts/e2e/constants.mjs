/**
 * E2E ハーネスの固定値。
 * `scripts/e2e/prepare.mjs` (Node が直接実行) と `playwright.config.ts`
 * (Playwright が読み込む) の両方から import するため、素の ESM で置く。
 *
 * ここにある値は **テスト専用**。本番の秘密と混ざらないよう、明らかに
 * テスト用と分かる文字列にしてある (長さ制約だけ満たす)。
 */

export const E2E_PORT = 3300;
export const BASE_URL = `http://127.0.0.1:${E2E_PORT}`;

/** sessionSecret() は 32 文字以上を要求する */
export const SESSION_SECRET = "e2e-only-not-a-secret-0123456789abcdef";
/** masterKey() は base64 で 32 バイトを要求する */
export const MASTER_KEY = Buffer.from("0123456789abcdef0123456789abcdef").toString("base64");

export const SESSION_COOKIE = "efk_session";
export const USER_ID = "u_e2etest0000000000";
export const USER_NAME = "テスト";

/** 端末指紋の判定を揺らさないため、UA は固定する (config の userAgent と一致させる) */
export const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

export const DATA_DIR = ".e2e/data";

/**
 * 端末ごとに **別の子** を用意する (#163)。
 *
 * 端末 (iPad / iPhone) は project ごとに回るが、データ置き場は 1 つ。
 * 同じ子を使い回すと、2 周目は「もう読んだ絵本」「もう数えたカード」が
 * 積み上がって、固定値の検証が成り立たなくなる (読了は絵本 ID が冪等キー)。
 * そこで project = 端末ごとに別の子にする。家族で別々の端末、という想定。
 *
 * 進捗の検証は差分で書くのが基本だが、土台が毎回まっさらだと読みやすい。
 */
export const DEVICE_USERS = {
  ipad: { id: "u_e2eipad0000000000", name: "アイパッド" },
  "ipad-tate": { id: "u_e2etate0000000000", name: "タテパッド" },
  iphone: { id: "u_e2eiphone00000000", name: "アイフォン" },
};

/** 端末ごとの storageState。prepare.mjs が作る */
export const stateFileFor = (device) => `.e2e/state-${device}.json`;

/** 既存のツール (shot-story.mjs 等) 用。iPad の子を使う */
export const STATE_FILE = stateFileFor("ipad");
export const REPORT_FILE = ".verify/e2e.json";

/**
 * 端末プロファイル (#163) — **基準は iPad 縦**。
 *
 * アプリの UI は iPad (768×1024) を素の状態として作る。iPhone は
 * 768px 未満として同じレイアウトを詰める。E2E もこの 2 つを回す。
 *
 * UA は `src/lib/auth/ua.ts` の端末指紋に効くが、`prepare.mjs` が置く
 * cookie は端末指紋を持たない「旧形式」なので、どの UA でも初回は通る
 * (通った後に、その端末の指紋で cookie が再発行される)。
 */
export const IPAD_USER_AGENT =
  "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

export const IPHONE_USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

export const DEVICE_PROFILES = {
  /* 基準。iPad は横に持って使う (#163) */
  ipad: {
    label: "iPad 横 (1024x768)",
    testMatch: /.*\.spec\.ts/,
    use: {
      storageState: stateFileFor("ipad"),
      userAgent: IPAD_USER_AGENT,
      viewport: { width: 1024, height: 768 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    },
  },
  /* 縦持ち。レイアウトの折り返しだけ見ればいいので responsive.spec だけ回す */
  "ipad-tate": {
    label: "iPad 縦 (768x1024)",
    testMatch: /responsive\.spec\.ts/,
    use: {
      storageState: stateFileFor("ipad-tate"),
      userAgent: IPAD_USER_AGENT,
      viewport: { width: 768, height: 1024 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    },
  },
  iphone: {
    label: "iPhone 縦 (390x844)",
    testMatch: /.*\.spec\.ts/,
    use: {
      storageState: stateFileFor("iphone"),
      userAgent: IPHONE_USER_AGENT,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    },
  },
};

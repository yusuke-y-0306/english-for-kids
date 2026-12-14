import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { findAvatar } from "./avatars";
import { masterKey, usersFile } from "./config";
import {
  decryptSecret,
  randomId,
  safeEqual,
  type EncryptedSecret,
} from "./crypto";
import { normalizePassphrase } from "./passphrase";
import { filterVisible, type PersonalDataAccess } from "./access";
import type { DeviceBinding } from "./ua";

/**
 * ユーザープール — DB を使わず、テキストファイル (JSON) で管理する。
 *
 * - 保存先: data/users.json (リポジトリには含めない / .gitignore 済み)
 * - **親アカウント** (`parents`) が「おうちの ひと」の正体 (issue #165)。
 *   メールアドレス + 管理フレーズで登録し、管理フレーズは HMAC だけを保存する
 *   (平文も暗号文も残さない。重複チェックと照合の両方に同じ HMAC を使う)。
 * - こどもは今まで通り、端末の生体認証 (WebAuthn) だけでログインする。
 * - `familySecret` は #165 以前の「おうち 共通の合言葉」。**移行のためだけに読む**
 *   (最初の親登録が済んだら消す)。
 * - 書き込みは tmp ファイル + rename のアトミック更新。プロセス内は直列化する
 */

export type StoredCredential = {
  /** WebAuthn credential ID (base64url) */
  id: string;
  /** COSE 公開鍵 (base64url) */
  publicKey: string;
  counter: number;
  transports?: string[];
  deviceLabel?: string;
  createdAt: string;
  lastUsedAt?: string;
};

export type PoolUser = {
  id: string;
  displayName: string;
  avatar: string;
  color: string;
  /**
   * セッションの世代 (issue #52)。上げると、それ以前に発行した
   * セッション cookie が全て無効になる (= 全端末からログアウト)。
   * 古い users.json には無いので、読むときに 0 で補う。
   */
  tokenVersion?: number;
  /**
   * この子がログインしたことのある端末 (issue #52 / #53)。
   * `version` を上げると、その端末の cookie だけが無効になる。
   * 端末の識別子は `User-Agent` のハッシュ (ua.ts)。
   */
  devices?: StoredDevice[];
  /**
   * 旧形式の ユーザーごとの保護者パスフレーズ (暗号化)。
   * いまは「おうち 共通の合言葉」に統一したため読み取り専用の遺物。
   * 既存インストールからの移行時に familySecret の種として使う。
   */
  secret?: EncryptedSecret;
  credentials: StoredCredential[];
  createdAt: string;
  updatedAt: string;
};

/** 端末 1 台分の記録 (セッションの失効単位) */
export type StoredDevice = {
  /** `User-Agent` のハッシュ (40 文字ではなく 16 文字の指紋) */
  ua: string;
  /** 端末の種類 (iphone / ipad / android / mac / windows / linux / other) */
  uc: string;
  /** この端末のセッション世代。上げるとこの端末だけログアウトする */
  version: number;
  /** 最後にログイン / アクセスした日時 */
  lastSeenAt: string;
};

export type UserPool = {
  version: 1;
  updatedAt: string;
  /** 親アカウント (issue #165)。無い世代のファイルも読めるように optional */
  parents?: PoolParent[];
  /**
   * 旧「おうち 共通の合言葉」(暗号化)。#165 で親アカウントに一本化したため
   * **移行のときだけ** 参照する。最初の親登録が済んだら消す。
   */
  familySecret?: EncryptedSecret;
  users: PoolUser[];
};

/**
 * 親アカウント (issue #165)。
 *
 * 管理フレーズそのものは保存しない。`masterKey` を鍵にした HMAC だけを持つ。
 * 同じフレーズを別の親が使えないことを、この HMAC の一致で判定する
 * (平文を持たずに「重複している」と言える)。
 */
export type PoolParent = {
  id: string;
  /** 正規化済みのメールアドレス (小文字・前後空白なし) */
  email: string;
  /** HMAC-SHA256(masterKey, "phrase:v1:" + 正規化フレーズ) の hex */
  phraseHash: string;
  /** HMAC-SHA256(masterKey, "recovery:v1:" + 正規化コード) の hex (使い捨て) */
  recoveryHash?: string;
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string;
  /**
   * 親セッションの世代。上げると、それ以前に発行した親 cookie が無効になる
   * (管理フレーズの再設定時に全端末からログアウトさせる)。
   */
  sessionVersion?: number;
};

const EMPTY_POOL: UserPool = { version: 1, updatedAt: "", users: [] };

function emptyPool(): UserPool {
  return { ...EMPTY_POOL, users: [] };
}

export async function readPool(): Promise<UserPool> {
  try {
    const raw = await readFile(usersFile(), "utf8");
    const parsed = JSON.parse(raw) as Partial<UserPool>;
    if (!parsed || !Array.isArray(parsed.users)) return emptyPool();
    return {
      version: 1,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
      parents: Array.isArray(parsed.parents) ? parsed.parents : [],
      familySecret: parsed.familySecret,
      users: parsed.users
        .filter(
          (u): u is PoolUser =>
            !!u && typeof u.id === "string" && typeof u.displayName === "string",
        )
        /* 古いファイルには tokenVersion / devices が無い (issue #52)。0 と空で補う */
        .map((u) => ({
          ...u,
          tokenVersion: typeof u.tokenVersion === "number" ? u.tokenVersion : 0,
          devices: Array.isArray(u.devices) ? u.devices : [],
        })),
    };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return emptyPool();
    throw error;
  }
}

async function writePool(pool: UserPool): Promise<void> {
  const file = usersFile();
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const next: UserPool = { ...pool, version: 1, updatedAt: new Date().toISOString() };
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, `${JSON.stringify(next, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await chmod(tmp, 0o600);
  await rename(tmp, file);
  await chmod(file, 0o600);
}

/** プロセス内の書き込みを直列化する (同時リクエストでの取りこぼし防止) */
let writeQueue: Promise<unknown> = Promise.resolve();

export function withPool<T>(mutator: (pool: UserPool) => Promise<T> | T): Promise<T> {
  const run = writeQueue.then(async () => {
    const pool = await readPool();
    const result = await mutator(pool);
    await writePool(pool);
    return result;
  });
  // 失敗しても後続を止めない
  writeQueue = run.catch(() => undefined);
  return run;
}

export async function findUser(userId: string): Promise<PoolUser | undefined> {
  const pool = await readPool();
  return pool.users.find((u) => u.id === userId);
}

/**
 * credential (端末の鍵) からユーザーを引く。
 * ログイン画面で なまえを 出さずに「ゆび/かお で ログイン」できるようにするため。
 */
export async function findUserByCredential(
  credentialId: string,
): Promise<PoolUser | undefined> {
  const pool = await readPool();
  return pool.users.find((u) => u.credentials.some((c) => c.id === credentialId));
}

/* ------------------------------------------------------------------ */
/* セッションの世代 — 即時失効 (issue #52)                          */
/* ------------------------------------------------------------------ */

/** 1 ユーザーが覚えておく端末の上限 (古いものから捨てる) */
const MAX_DEVICES = 12;

/** 古い users.json を読んでも 0 が返るようにする */
export function tokenVersionOf(user: PoolUser): number {
  return typeof user.tokenVersion === "number" ? user.tokenVersion : 0;
}

/** 端末 (UA の指紋) の記録を引く。無ければ undefined */
export function deviceOf(user: PoolUser, uaHash: string | undefined): StoredDevice | undefined {
  if (!uaHash) return undefined;
  return (user.devices ?? []).find((device) => device.ua === uaHash);
}

/**
 * ログインした端末を記録し、いまの世代を返す。
 *
 * ここで返した `tokenVersion` / `deviceVersion` をセッション cookie に載せ、
 * 以後のリクエストで照合する。世代を上げれば、その cookie は即座に死ぬ。
 */
export async function recordLoginDevice(
  userId: string,
  binding: DeviceBinding,
): Promise<{ tokenVersion: number; deviceVersion: number } | undefined> {
  return withPool((pool) => {
    const user = pool.users.find((u) => u.id === userId);
    if (!user) return undefined;

    const now = new Date().toISOString();
    const devices = user.devices ?? [];
    let device = devices.find((d) => d.ua === binding.ua);
    if (device) {
      device.uc = binding.uc;
      device.lastSeenAt = now;
    } else {
      device = { ua: binding.ua, uc: binding.uc, version: 0, lastSeenAt: now };
      devices.push(device);
    }
    /* 上限を超えたら、最後に見たのが古い順に捨てる (消えた端末の記録が溜まらない) */
    devices.sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
    user.devices = devices.slice(0, MAX_DEVICES);

    return { tokenVersion: tokenVersionOf(user), deviceVersion: device.version };
  });
}

/**
 * **全端末**からログアウトする (tokenVersion を 1 つ上げる)。
 * 戻り値は新しい世代。ユーザーがいなければ undefined。
 */
export async function revokeAllSessions(userId: string): Promise<number | undefined> {
  return withPool((pool) => {
    const user = pool.users.find((u) => u.id === userId);
    if (!user) return undefined;
    user.tokenVersion = tokenVersionOf(user) + 1;
    user.updatedAt = new Date().toISOString();
    return user.tokenVersion;
  });
}

/**
 * **その端末だけ**ログアウトする (device.version を 1 つ上げる)。
 * 戻り値は新しい世代。該当端末の記録が無ければ undefined。
 */
export async function revokeDeviceSessions(
  userId: string,
  uaHash: string,
): Promise<number | undefined> {
  return withPool((pool) => {
    const user = pool.users.find((u) => u.id === userId);
    if (!user) return undefined;
    const device = deviceOf(user, uaHash);
    if (!device) return undefined;
    device.version += 1;
    user.updatedAt = new Date().toISOString();
    return device.version;
  });
}

/** 端末の一覧 (親が「どの端末を切るか」を選ぶため) */
export async function listDevices(userId: string): Promise<StoredDevice[] | undefined> {
  const user = await findUser(userId);
  return user ? [...(user.devices ?? [])] : undefined;
}

export type PickerUser = {
  id: string;
  displayName: string;
  avatar: string;
  color: string;
  credentialCount: number;
};

/**
 * ログイン画面用の一覧 (秘密や公開鍵は返さない)。
 *
 * **`PersonalDataAccess` を要求する。** 認可を通していないコードは呼べない
 * (コンパイルエラー)。返す範囲も許可証の `visibleUserIds` に絞られる。
 */
export async function listUsersForPicker(
  access: PersonalDataAccess,
): Promise<PickerUser[]> {
  const pool = await readPool();
  return filterVisible(pool.users, access).map((u) => ({
    id: u.id,
    displayName: u.displayName,
    avatar: u.avatar,
    color: u.color,
    credentialCount: u.credentials.length,
  }));
}

export type CreateUserInput = {
  /** 省略時は自動生成 (setup フローでは options 時点で決めた ID を渡す) */
  id?: string;
  displayName: string;
  avatar?: string;
  color?: string;
};

/**
 * ユーザー (こども) を新規作成する。
 *
 * #165 で「おうち 共通の合言葉」は廃止したので、こどもは秘密を持たない。
 * 認可は親アカウント (親セッション) が担う。
 */
export async function createUser(input: CreateUserInput): Promise<PoolUser> {
  const displayName = input.displayName.trim();
  if (displayName === "") throw new Error("なまえを入力してください");
  if (displayName.length > 24) throw new Error("なまえは24文字までにしてください");

  return withPool((pool) => {
    if (pool.users.some((u) => u.displayName === displayName)) {
      throw new Error(`「${displayName}」は既にいます。ちがう なまえにしてください`);
    }
    if (input.id && pool.users.some((u) => u.id === input.id)) {
      throw new Error("同じ ID のユーザーが既に存在します");
    }
    const avatar = findAvatar(input.avatar);
    const now = new Date().toISOString();
    const user: PoolUser = {
      id: input.id ?? randomId("u"),
      displayName,
      avatar: avatar.emoji,
      color: input.color ?? avatar.color,
      credentials: [],
      createdAt: now,
      updatedAt: now,
    };
    pool.users.push(user);
    return user;
  });
}

/** 暗号化された秘密から パスフレーズを取り出す */
function passphraseFromSecret(secret: EncryptedSecret): string | null {
  try {
    const decrypted = JSON.parse(decryptSecret(secret, masterKey())) as {
      guardianPassphrase?: string;
    };
    return typeof decrypted.guardianPassphrase === "string"
      ? decrypted.guardianPassphrase
      : null;
  } catch {
    return null;
  }
}

function matchesSecret(secret: EncryptedSecret, normalizedInput: string): boolean {
  const stored = passphraseFromSecret(secret);
  return stored !== null && safeEqual(normalizedInput, normalizePassphrase(stored));
}

/**
 * 旧「おうち 共通の合言葉」を照合する — **移行専用** (issue #165)。
 *
 * 既存インストールには親アカウントが無い。いきなり合言葉を捨てると
 * 誰も こどもを追加できなくなるため、最初の親登録のときだけ
 * 「いまの合言葉」を移行の証明として受け付ける。登録が済んだら
 * `retireLegacySecrets()` で消す。
 */
export async function verifyLegacyHouseholdPassphrase(input: string): Promise<boolean> {
  const pool = await readPool();
  const normalized = normalizePassphrase(input);
  if (normalized === "") return false;
  if (pool.familySecret) return matchesSecret(pool.familySecret, normalized);
  return pool.users.some((u) => (u.secret ? matchesSecret(u.secret, normalized) : false));
}

/** 旧「おうち 共通の合言葉」が残っているか (移行が必要か) */
export async function hasLegacySecret(): Promise<boolean> {
  const pool = await readPool();
  return !!pool.familySecret || pool.users.some((u) => !!u.secret);
}

/**
 * 旧「おうち 共通の合言葉」を retire する (issue #165)。
 * 親アカウントへの移行が済んだら呼ぶ。以降は親セッションだけを認可の根拠にする。
 */
export async function retireLegacySecrets(): Promise<void> {
  await withPool((pool) => {
    delete pool.familySecret;
    /* 旧形式の こどもごとの秘密も消す (認可にはもう使わない) */
    for (const user of pool.users) delete user.secret;
  });
}

export async function addCredential(
  userId: string,
  credential: StoredCredential,
): Promise<void> {
  await withPool((pool) => {
    const user = pool.users.find((u) => u.id === userId);
    if (!user) throw new Error("ユーザーが見つかりません");
    if (user.credentials.some((c) => c.id === credential.id)) {
      throw new Error("この端末は既に登録されています");
    }
    user.credentials.push(credential);
    user.updatedAt = new Date().toISOString();
  });
}

export async function touchCredential(
  userId: string,
  credentialId: string,
  counter: number,
): Promise<void> {
  await withPool((pool) => {
    const user = pool.users.find((u) => u.id === userId);
    const credential = user?.credentials.find((c) => c.id === credentialId);
    if (!user || !credential) return;
    credential.counter = counter;
    credential.lastUsedAt = new Date().toISOString();
    user.updatedAt = credential.lastUsedAt;
  });
}

/** 端末 (credential) の登録を削除する */
export async function removeCredential(userId: string, credentialId: string): Promise<void> {
  await withPool((pool) => {
    const user = pool.users.find((u) => u.id === userId);
    if (!user) return;
    user.credentials = user.credentials.filter((c) => c.id !== credentialId);
    user.updatedAt = new Date().toISOString();
  });
}

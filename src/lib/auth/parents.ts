import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { masterKey } from "./config";
import { decryptSecret, randomId, type EncryptedSecret } from "./crypto";
import { normalizePassphrase } from "./passphrase";
import { readPool, withPool, type PoolParent, type UserPool } from "./pool";
import {
  checkPhraseStrength,
  isValidEmail,
  normalizeEmail,
  PHRASE_MAX_LENGTH,
  PHRASE_MIN_LENGTH,
  type PhraseCheck,
} from "./phrase-policy";

/* 画面からも同じ判定を使えるように再エクスポートする */
export {
  checkPhraseStrength,
  isValidEmail,
  normalizeEmail,
  PHRASE_MAX_LENGTH,
  PHRASE_MIN_LENGTH,
  type PhraseCheck,
};

/**
 * 親アカウント (issue #165) — 「おうちの ひと」の登録・照合・復旧。
 *
 * 設計の要点:
 *
 * 1. **管理フレーズは保存しない。** `masterKey` を鍵にした HMAC だけを持つ。
 *    照合も重複チェックも同じ HMAC の比較で済む (平文も暗号文も残さない)。
 * 2. **重複チェックは正規化後の完全一致のみ。** 別の親と同じフレーズは
 *    登録できない (issue #165 の要件)。HMAC が一致するかで判定する。
 * 3. **リカバリーコードは登録時に一度だけ表示。** サーバーには HMAC を残し、
 *    忘れたときは メール + コード + 新しいフレーズ で再設定する。
 *    コードも失った場合はサーバー上の CLI (`npm run auth:parent -- reset`)。
 * 4. 入力ゆれ (全角・前後空白・不可視文字) はパスフレーズと同じ正規化で吸収する。
 */

/** 管理フレーズの HMAC (保存・照合用) */
export function phraseHash(input: string): string {
  return createHmac("sha256", masterKey())
    .update(`phrase:v1:${normalizePassphrase(input)}`)
    .digest("hex");
}

/* ------------------------------------------------------------------ */
/* リカバリーコード                                                     */
/* ------------------------------------------------------------------ */

/** 紛らわしい文字 (I / O / 0 / 1) を除いた 32 文字 */
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const RECOVERY_GROUPS = 4;
const RECOVERY_GROUP_LEN = 4;

/** `XXXX-XXXX-XXXX-XXXX` 形式のコードを作る (約 80 bit) */
export function generateRecoveryCode(): string {
  const chars: string[] = [];
  for (let i = 0; i < RECOVERY_GROUPS * RECOVERY_GROUP_LEN; i += 1) {
    chars.push(RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)]);
  }
  return formatRecoveryCode(chars.join(""));
}

/** 入力をコードの比較形 (英大・英数 16 文字) に正規化する */
export function normalizeRecoveryCode(input: string): string {
  return input
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "");
}

/** 表示用に 4 文字ずつ区切る */
export function formatRecoveryCode(code: string): string {
  const normalized = normalizeRecoveryCode(code);
  return normalized.match(/.{1,4}/g)?.join("-") ?? normalized;
}

function recoveryHash(input: string): string {
  return createHmac("sha256", masterKey())
    .update(`recovery:v1:${normalizeRecoveryCode(input)}`)
    .digest("hex");
}

function sameHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/* ------------------------------------------------------------------ */
/* 保存済みの親アカウント                                              */
/* ------------------------------------------------------------------ */

export type ParentSummary = {
  id: string;
  email: string;
  createdAt: string;
  lastUsedAt?: string;
  /** リカバリーコードを発行済みか (コード自体は返さない) */
  hasRecovery: boolean;
};

function summarize(parent: PoolParent): ParentSummary {
  return {
    id: parent.id,
    email: parent.email,
    createdAt: parent.createdAt,
    lastUsedAt: parent.lastUsedAt,
    hasRecovery: typeof parent.recoveryHash === "string",
  };
}

export async function listParents(): Promise<ParentSummary[]> {
  const pool = await readPool();
  return (pool.parents ?? []).map(summarize);
}

export async function countParents(): Promise<number> {
  const pool = await readPool();
  return (pool.parents ?? []).length;
}

export async function findParentById(parentId: string): Promise<PoolParent | undefined> {
  const pool = await readPool();
  return (pool.parents ?? []).find((parent) => parent.id === parentId);
}

export async function findParentByEmail(email: string): Promise<PoolParent | undefined> {
  const normalized = normalizeEmail(email);
  const pool = await readPool();
  return (pool.parents ?? []).find((parent) => parent.email === normalized);
}

export class ParentError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "ParentError";
    this.status = status;
  }
}

/** 管理フレーズの重複を判定する (HMAC の完全一致) */
function hasSamePhrase(parents: readonly PoolParent[], hash: string): boolean {
  return parents.some((parent) => sameHex(parent.phraseHash, hash));
}

export type RegisterParentInput = {
  email: string;
  phrase: string;
  /**
   * 既存インストールからの移行チケット (issue #165)。
   * 親が 1 人もいないプールでだけ、旧「おうち 共通の合言葉」を受け付ける。
   */
  legacyPassphrase?: string;
};

export type RegisterParentResult = {
  parent: ParentSummary;
  /** **この 1 回だけ** 返す。サーバーには HMAC しか残らない */
  recoveryCode: string;
};

/**
 * 親を登録する。成功したらリカバリーコードを返す (呼び出し側は画面に一度だけ出す)。
 */
export async function registerParent(input: RegisterParentInput): Promise<RegisterParentResult> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) {
    throw new ParentError("メールアドレスの かたちが ただしくありません");
  }

  const strength = checkPhraseStrength(input.phrase, email);
  if (!strength.ok) throw new ParentError(strength.reason);

  const hash = phraseHash(input.phrase);
  const recoveryCode = generateRecoveryCode();
  const recovery = recoveryHash(recoveryCode);

  const legacy = input.legacyPassphrase;

  const parent = await withPool((pool) => {
    const parents = pool.parents ?? [];
    if (parents.some((p) => p.email === email)) {
      throw new ParentError("この メールアドレスは とうろく ずみです", 409);
    }
    if (hasSamePhrase(parents, hash)) {
      throw new ParentError(
        "この 管理フレーズは ほかの おうちの ひとが つかっています。べつの フレーズにしてください",
        409,
      );
    }

    /* 既存インストール (親が 0 人 + 旧合言葉あり) は、移行の証明を要求する */
    const legacyRemaining =
      parents.length === 0 &&
      (!!pool.familySecret || pool.users.some((u) => !!u.secret));
    if (legacyRemaining) {
      if (!legacy || !legacyMatches(pool, legacy)) {
        throw new ParentError(
          "いまの「おうちの 合言葉」を いれてください（はじめての 親登録で 1 回だけ ひつようです）",
          403,
        );
      }
      delete pool.familySecret;
      for (const user of pool.users) delete user.secret;
    }

    const now = new Date().toISOString();
    const created: PoolParent = {
      id: randomId("p"),
      email,
      phraseHash: hash,
      recoveryHash: recovery,
      createdAt: now,
      updatedAt: now,
      sessionVersion: 0,
    };
    pool.parents = [...parents, created];
    return created;
  });

  return { parent: summarize(parent), recoveryCode: formatRecoveryCode(recoveryCode) };
}

/**
 * 旧合言葉の照合 (移行の 1 回だけ・プールの中身に対して)。
 * `withPool` の中から await できないので、同期のまま復号する。
 */
function legacyMatches(pool: UserPool, input: string): boolean {
  const normalized = normalizePassphrase(input);
  if (normalized === "") return false;
  const secrets: EncryptedSecret[] = [];
  if (pool.familySecret) secrets.push(pool.familySecret);
  for (const user of pool.users) if (user.secret) secrets.push(user.secret);
  return secrets.some((secret) => {
    try {
      const decrypted = JSON.parse(decryptSecret(secret, masterKey())) as {
        guardianPassphrase?: string;
      };
      return normalizePassphrase(decrypted.guardianPassphrase ?? "") === normalized;
    } catch {
      return false;
    }
  });
}

/**
 * メール + 管理フレーズで親を認証する。
 * 失敗しても「どちらが違うか」は返さない (総当たりの手掛かりにしない)。
 */
export async function authenticateParent(
  email: string,
  phrase: string,
): Promise<PoolParent | null> {
  const normalizedEmail = normalizeEmail(email);
  const pool = await readPool();
  const parent = (pool.parents ?? []).find((p) => p.email === normalizedEmail);
  if (!parent) {
    /* 存在しないメールでも同じだけ時間を使う (列挙対策) */
    sameHex(phraseHash(phrase), phraseHash(phrase));
    return null;
  }
  /* 強度は「登録時」の条件。既存のフレーズがたまたま弱くても
     ログインは通す (強度で締め出すと復旧できなくなる) */
  if (!sameHex(parent.phraseHash, phraseHash(phrase))) return null;

  const now = new Date().toISOString();
  const updated = await withPool((current) => {
    const target = (current.parents ?? []).find((p) => p.id === parent.id);
    if (!target) return null;
    target.lastUsedAt = now;
    target.updatedAt = now;
    return { ...target };
  });
  return updated;
}

/** 管理フレーズを変更する (リカバリーコード / CLI の両方から使う) */
async function applyNewPhrase(
  parentId: string,
  newPhrase: string,
  email: string,
): Promise<{ recoveryCode: string }> {
  const strength = checkPhraseStrength(newPhrase, email);
  if (!strength.ok) throw new ParentError(strength.reason);
  const hash = phraseHash(newPhrase);
  const recoveryCode = generateRecoveryCode();
  const recovery = recoveryHash(recoveryCode);

  await withPool((pool) => {
    const parents = pool.parents ?? [];
    const target = parents.find((p) => p.id === parentId);
    if (!target) throw new ParentError("親アカウントが みつかりません", 404);
    if (parents.some((p) => p.id !== parentId && sameHex(p.phraseHash, hash))) {
      throw new ParentError(
        "この 管理フレーズは ほかの おうちの ひとが つかっています。べつの フレーズにしてください",
        409,
      );
    }
    const now = new Date().toISOString();
    target.phraseHash = hash;
    target.recoveryHash = recovery;
    target.sessionVersion = (target.sessionVersion ?? 0) + 1;
    target.updatedAt = now;
  });

  return { recoveryCode: formatRecoveryCode(recoveryCode) };
}

/** リカバリーコードで管理フレーズを再設定する */
export async function resetParentPhrase(input: {
  email: string;
  recoveryCode: string;
  newPhrase: string;
}): Promise<{ recoveryCode: string }> {
  const email = normalizeEmail(input.email);
  const pool = await readPool();
  const parent = (pool.parents ?? []).find((p) => p.email === email);
  if (!parent || !parent.recoveryHash) {
    throw new ParentError("メールアドレス または リカバリーコードが ちがいます", 403);
  }
  if (!sameHex(parent.recoveryHash, recoveryHash(input.recoveryCode))) {
    throw new ParentError("メールアドレス または リカバリーコードが ちがいます", 403);
  }
  return applyNewPhrase(parent.id, input.newPhrase, email);
}

/** サーバー上の CLI 用: リカバリーコード無しで管理フレーズを再設定する */
export async function setParentPhraseByEmail(
  email: string,
  newPhrase: string,
): Promise<{ parent: ParentSummary; recoveryCode: string }> {
  const normalized = normalizeEmail(email);
  const parent = await findParentByEmail(normalized);
  if (!parent) throw new ParentError("その メールアドレスの 親アカウントが ありません", 404);
  const { recoveryCode } = await applyNewPhrase(parent.id, newPhrase, normalized);
  const updated = await findParentById(parent.id);
  return { parent: summarize(updated ?? parent), recoveryCode };
}

/** サーバー上の CLI 用: リカバリーコードを再発行する */
export async function issueRecoveryCode(email: string): Promise<{ parent: ParentSummary; recoveryCode: string }> {
  const normalized = normalizeEmail(email);
  const parent = await findParentByEmail(normalized);
  if (!parent) throw new ParentError("その メールアドレスの 親アカウントが ありません", 404);
  const recoveryCode = generateRecoveryCode();
  const recovery = recoveryHash(recoveryCode);
  await withPool((pool) => {
    const target = (pool.parents ?? []).find((p) => p.id === parent.id);
    if (!target) throw new ParentError("親アカウントが みつかりません", 404);
    target.recoveryHash = recovery;
    target.updatedAt = new Date().toISOString();
  });
  return { parent: summarize(parent), recoveryCode: formatRecoveryCode(recoveryCode) };
}

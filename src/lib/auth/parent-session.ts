import { cookies, headers } from "next/headers";
import { cache } from "react";
import { sessionSecret } from "./config";
import { signToken, verifyToken } from "./crypto";
import { findParentById } from "./parents";
import type { PoolParent } from "./pool";

/**
 * 親セッション (issue #165)。
 *
 * 親は「メールアドレス + 管理フレーズ」でログインし、以後は署名付き cookie で
 * 「おうちの ひと」の操作 (こども追加 / 端末追加 / 端末の失効) を通す。
 *
 * こどものセッション (`efk_session`) とは **別の cookie** にしてある。
 * 1 台の端末を親と子で共有するので、片方のログインでもう片方を消さない。
 */
export const PARENT_COOKIE = "efk_parent";

/**
 * 30 日。子ども用と同じ長さにして、親が毎回 管理フレーズを打たなくて済むようにする
 * (レビュー指摘: #166。「強度が気になるなら親も FIDO2」は別 issue で検討)。
 */
const PARENT_SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30;

export type ParentSessionPayload = {
  /** 親アカウント ID */
  pid: string;
  /** 発行時の世代。親側の sessionVersion と違えば無効 */
  pv: number;
  iat: number;
  exp: number;
};

async function isSecureRequest(): Promise<boolean> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  const host = h.get("host") ?? "";
  return !(
    host.startsWith("localhost") ||
    host.startsWith("127.") ||
    host.startsWith("[::1]")
  );
}

export async function setParentSessionCookie(parent: PoolParent): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const payload: ParentSessionPayload = {
    pid: parent.id,
    pv: parent.sessionVersion ?? 0,
    iat: now,
    exp: now + PARENT_SESSION_MAX_AGE_SEC,
  };
  const store = await cookies();
  store.set(PARENT_COOKIE, signToken(payload, sessionSecret()), {
    httpOnly: true,
    sameSite: "lax",
    secure: await isSecureRequest(),
    path: "/",
    maxAge: PARENT_SESSION_MAX_AGE_SEC,
  });
}

export async function clearParentSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(PARENT_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: await isSecureRequest(),
    path: "/",
    maxAge: 0,
  });
}

/** cookie を検証して親アカウント ID を取り出す (存在確認はしない) */
export async function readParentSession(): Promise<ParentSessionPayload | null> {
  const store = await cookies();
  let secret: string;
  try {
    secret = sessionSecret();
  } catch {
    return null;
  }
  const payload = verifyToken<ParentSessionPayload>(store.get(PARENT_COOKIE)?.value, secret);
  if (!payload || typeof payload.pid !== "string") return null;
  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp < now) return null;
  return payload;
}

/**
 * いまログインしている親。cookie が無い・期限切れ・世代違い・削除済みなら null。
 * 1 リクエスト内ではキャッシュする。
 */
export const getCurrentParent = cache(async (): Promise<PoolParent | null> => {
  const session = await readParentSession();
  if (!session) return null;
  const parent = await findParentById(session.pid);
  if (!parent) return null;
  if ((parent.sessionVersion ?? 0) !== session.pv) return null;
  return parent;
});

import { clientKey, jsonError, jsonOk, readJson } from "@/lib/auth/http";
import { setParentSessionCookie } from "@/lib/auth/parent-session";
import { ParentError, registerParent } from "@/lib/auth/parents";
import { findParentById } from "@/lib/auth/parents";
import { clearFailures, isLocked, lockMessage, recordFailure } from "@/lib/auth/throttle";

export const dynamic = "force-dynamic";

/**
 * 親アカウントの登録 (issue #165)。
 *
 * メールアドレス + 管理フレーズで登録する。成功したら
 * **リカバリーコードを 1 回だけ** 返す (サーバーには HMAC しか残らない)。
 *
 * 既存インストール (親 0 人 + 旧「おうち 共通の合言葉」あり) では、
 * `legacyPassphrase` を移行の証明として要求する。成功すると合言葉は破棄され、
 * 以降は親アカウントだけが認可の根拠になる。
 */
export async function POST(request: Request) {
  const body = await readJson<{
    email?: string;
    phrase?: string;
    legacyPassphrase?: string;
  }>(request);
  if (!body?.email || !body?.phrase) {
    return jsonError("メールアドレス と 管理フレーズを いれてください");
  }

  const ip = await clientKey();
  const lockKey = `parent-register:${ip}`;
  if (isLocked(lockKey)) return jsonError(lockMessage(), 429);

  try {
    const { parent, recoveryCode } = await registerParent({
      email: body.email,
      phrase: body.phrase,
      legacyPassphrase: body.legacyPassphrase,
    });

    /* 登録した本人は、そのまま「おうちの ひと」として使える状態にする */
    const stored = await findParentById(parent.id);
    if (stored) await setParentSessionCookie(stored);

    clearFailures(lockKey);
    return jsonOk({ parent, recoveryCode });
  } catch (error) {
    if (error instanceof ParentError) {
      if (error.status === 403) recordFailure(lockKey);
      return jsonError(error.message, error.status);
    }
    console.error("[auth] 親の登録に失敗しました", error);
    return jsonError("とうろくに しっぱい しました", 500);
  }
}

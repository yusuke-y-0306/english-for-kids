import { clientKey, jsonError, jsonOk, readJson } from "@/lib/auth/http";
import {
  findParentByEmail,
  ParentError,
  resetParentPhrase,
} from "@/lib/auth/parents";
import { setParentSessionCookie } from "@/lib/auth/parent-session";
import { clearFailures, isLocked, lockMessage, recordFailure } from "@/lib/auth/throttle";

export const dynamic = "force-dynamic";

/**
 * 管理フレーズのリセット (issue #165)。
 *
 * メールアドレス + **リカバリーコード** + 新しい管理フレーズ。
 * リカバリーコードは登録時に 1 回だけ表示される (サーバーには HMAC のみ)。
 * 成功すると **新しいリカバリーコード** を返す (古いコードは失効)。
 *
 * コードも失った場合は、サーバー上で `npm run auth:parent -- reset <email>`。
 */
export async function POST(request: Request) {
  const body = await readJson<{
    email?: string;
    recoveryCode?: string;
    newPhrase?: string;
  }>(request);
  if (!body?.email || !body?.recoveryCode || !body?.newPhrase) {
    return jsonError("メールアドレス・リカバリーコード・あたらしい 管理フレーズを いれてください");
  }

  const ip = await clientKey();
  const lockKey = `parent-reset:${ip}`;
  if (isLocked(lockKey)) return jsonError(lockMessage(), 429);

  try {
    const { recoveryCode } = await resetParentPhrase({
      email: body.email,
      recoveryCode: body.recoveryCode,
      newPhrase: body.newPhrase,
    });

    /* リセットした本人は、そのまま「おうちの ひと」として使える状態にする */
    const parent = await findParentByEmail(body.email);
    if (parent) await setParentSessionCookie(parent);

    clearFailures(lockKey);
    return jsonOk({ recoveryCode });
  } catch (error) {
    if (error instanceof ParentError) {
      if (error.status === 403) recordFailure(lockKey);
      return jsonError(error.message, error.status);
    }
    console.error("[auth] 管理フレーズのリセットに失敗しました", error);
    return jsonError("リセットに しっぱい しました", 500);
  }
}

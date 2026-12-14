import { clientKey, jsonError, jsonOk, readJson } from "@/lib/auth/http";
import { setParentSessionCookie } from "@/lib/auth/parent-session";
import { authenticateParent, normalizeEmail } from "@/lib/auth/parents";
import { findParentById } from "@/lib/auth/parents";
import { clearFailures, isLocked, lockMessage, recordFailure } from "@/lib/auth/throttle";

export const dynamic = "force-dynamic";

/**
 * 親のログイン (issue #165)。
 *
 * メールアドレス + 管理フレーズ。失敗しても「どちらが違うか」は返さない。
 * 総当たりは IP 単位で 10 分 5 回まで (throttle.ts)。
 */
export async function POST(request: Request) {
  const body = await readJson<{ email?: string; phrase?: string }>(request);
  if (!body?.email || !body?.phrase) {
    return jsonError("メールアドレス と 管理フレーズを いれてください");
  }

  const ip = await clientKey();
  const lockKey = `parent-login:${ip}`;
  if (isLocked(lockKey)) return jsonError(lockMessage(), 429);

  const parent = await authenticateParent(body.email, body.phrase);
  if (!parent) {
    recordFailure(lockKey);
    return jsonError("メールアドレス または 管理フレーズが ちがいます", 403);
  }

  clearFailures(lockKey);
  const stored = await findParentById(parent.id);
  if (stored) await setParentSessionCookie(stored);

  return jsonOk({
    parent: { id: parent.id, email: normalizeEmail(parent.email) },
  });
}

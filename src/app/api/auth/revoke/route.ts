import { headers } from "next/headers";
import { jsonError, jsonOk, readJson } from "@/lib/auth/http";
import { guardianAccess } from "@/lib/auth/guard";
import {
  findUser,
  revokeAllSessions,
  revokeDeviceSessions,
} from "@/lib/auth/pool";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth/session";
import { bindingOf } from "@/lib/auth/ua";

export const dynamic = "force-dynamic";

/**
 * セッションの即時失効 — issue #52
 *
 * 2 通りの呼び方がある:
 *
 *  1. **親セッションで呼ぶ** (issue #165)
 *     → `userId` を指定して、その子の全端末 / 特定端末を切る。
 *  2. **本人のセッションで呼ぶ**
 *     → 自分のセッションを切る。`scope: "all"` は全端末、`"device"` はこの端末だけ。
 *
 * `efk_device` (この端末が覚えている こども) は **消さない**。セッションだけ切って、
 * 次にログインするときの候補は残す方が子どもに優しい。
 */

type RevokeBody = {
  scope?: "all" | "device";
  /** 親セッションで呼ぶときに切る対象 */
  userId?: string;
  /** `scope: "device"` のときの端末 (UA ハッシュ) */
  ua?: string;
};

export async function POST(request: Request) {
  const body = await readJson<RevokeBody>(request);
  const scope = body?.scope === "device" ? "device" : "all";

  /* ---------- 1. おうちの ひと (親セッションで対象を指定) ---------- */

  const parentAccess = await guardianAccess();
  const requestedUserId = (body?.userId ?? "").trim();
  if (requestedUserId !== "" && !parentAccess) {
    /* 他人のセッションを切るのは おうちの ひと だけ */
    return jsonError("おうちの ひとの ログインが ひつようです", 403);
  }

  if (parentAccess) {
    const userId = requestedUserId;
    if (userId !== "") {
      if (!(await findUser(userId))) return jsonError("ユーザーが見つかりません", 404);

      if (scope === "device") {
        const ua = (body?.ua ?? "").trim();
        if (ua === "") return jsonError("ua が 必要です");
        const deviceVersion = await revokeDeviceSessions(userId, ua);
        if (deviceVersion === undefined) return jsonError("その端末は 見つかりません", 404);
        return jsonOk({ scope, userId, deviceVersion });
      }

      const tokenVersion = await revokeAllSessions(userId);
      return jsonOk({ scope: "all", userId, tokenVersion });
    }
  }

  /* ---------- 2. 本人のセッション ---------- */

  const current = await getCurrentUser();
  if (!current) return jsonError("ログインが必要です", 401);

  if (scope === "device") {
    const ua = bindingOf((await headers()).get("user-agent")).ua;
    const deviceVersion = await revokeDeviceSessions(current.id, ua);
    /* この端末の cookie も消す (自分の首を切るので、消さないと次で弾かれる) */
    await clearSessionCookie();
    return jsonOk({ scope, deviceVersion: deviceVersion ?? 0 });
  }

  const tokenVersion = await revokeAllSessions(current.id);
  await clearSessionCookie();
  return jsonOk({ scope: "all", tokenVersion: tokenVersion ?? 0 });
}

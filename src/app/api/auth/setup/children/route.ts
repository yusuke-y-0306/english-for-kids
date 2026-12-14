import { jsonError, jsonOk } from "@/lib/auth/http";
import { listUsersForPicker } from "@/lib/auth/pool";
import { guardianAccess } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

/**
 * この端末で えらべる こどもの 一覧を返す。
 *
 * 「新しい端末で URL を開いただけで 家族の なまえが 見える」のを避けるため、
 * 一覧は **親としてログインしている ときだけ** 返す (issue #165)。
 * 端末の とうろく (mode=device) の前段として使う。
 */
export async function POST() {
  const access = await guardianAccess();
  if (!access) {
    return jsonError("おうちの ひとの ログインが ひつようです", 403);
  }
  return jsonOk({ users: await listUsersForPicker(access) });
}

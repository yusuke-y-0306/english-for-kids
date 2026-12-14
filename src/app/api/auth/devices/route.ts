import { jsonError, jsonOk, readJson } from "@/lib/auth/http";
import { findUser, listDevices } from "@/lib/auth/pool";
import { guardianAccess } from "@/lib/auth/guard";

export const dynamic = "force-dynamic";

/**
 * その子がログインしたことのある端末の一覧 — issue #52
 *
 * 「端末を失くした」ときに、親が **どの端末を切るか** を選ぶためのもの。
 * 親としてログインしている ときだけ、その子の端末を返す (issue #165)。
 *
 * 端末の識別子は `User-Agent` のハッシュ (16 文字) なので、生の UA は出さない。
 */
export async function POST(request: Request) {
  const body = await readJson<{ userId?: string }>(request);

  if (!(await guardianAccess())) {
    return jsonError("おうちの ひとの ログインが ひつようです", 403);
  }

  const userId = (body?.userId ?? "").trim();
  if (userId === "") return jsonError("userId が 必要です");
  if (!(await findUser(userId))) return jsonError("ユーザーが見つかりません", 404);

  const devices = (await listDevices(userId)) ?? [];
  return jsonOk({
    devices: devices.map((device) => ({
      ua: device.ua,
      uc: device.uc,
      lastSeenAt: device.lastSeenAt,
    })),
  });
}

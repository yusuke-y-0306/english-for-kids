import { generateRegistrationOptions } from "@simplewebauthn/server";
import { CHALLENGE_MAX_AGE_SEC, RP_NAME } from "@/lib/auth/config";
import { randomId } from "@/lib/auth/crypto";
import { guardianAccess } from "@/lib/auth/guard";
import { jsonError, jsonOk, readJson } from "@/lib/auth/http";
import { readPool } from "@/lib/auth/pool";
import { relyingParty } from "@/lib/auth/rp";
import { setChallengeCookie } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type SetupMode = "first" | "new" | "device";

type SetupOptionsBody = {
  mode?: SetupMode;
  userId?: string;
  displayName?: string;
  avatar?: string;
  color?: string;
};

/**
 * 端末 (生体認証) の登録 options を作る。
 *
 * - first  : こどもが 1 人もいないときの初期セットアップ
 * - new    : 2 人目以降を追加
 * - device : 既存の こどもに、この端末を追加登録
 *
 * **すべて親セッションが必要** (issue #165)。#165 以前は「おうち 共通の合言葉」
 * 1 つで通していたが、いまは親アカウント (メール + 管理フレーズ) に一本化した。
 * こども自身は今まで通り、端末の生体認証だけでログインする。
 */
export async function POST(request: Request) {
  const body = await readJson<SetupOptionsBody>(request);
  if (!body?.mode || !["first", "new", "device"].includes(body.mode)) {
    return jsonError("mode が不正です");
  }

  if (!(await guardianAccess())) {
    return jsonError("おうちの ひとの ログインが ひつようです", 403);
  }

  const pool = await readPool();
  const { rpID } = await relyingParty();
  const challengeExp = Math.floor(Date.now() / 1000) + CHALLENGE_MAX_AGE_SEC;

  if (body.mode === "first" && pool.users.length > 0) {
    return jsonError("すでに ユーザーが とうろく されています", 409);
  }

  if (body.mode === "first" || body.mode === "new") {
    const displayName = (body.displayName ?? "").trim();
    if (displayName === "") return jsonError("なまえを いれてください");
    if (displayName.length > 24) return jsonError("なまえは 24 もじまでです");
    if (pool.users.some((u) => u.displayName === displayName)) {
      return jsonError(`「${displayName}」は すでに います`, 409);
    }

    const userId = randomId("u");

    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID,
      userID: Buffer.from(userId, "utf8"),
      userName: userId,
      userDisplayName: displayName,
      attestationType: "none",
      excludeCredentials: [],
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "required",
        authenticatorAttachment: "platform",
      },
    });

    await setChallengeCookie({
      challenge: options.challenge,
      mode: body.mode,
      userId,
      pendingDisplayName: displayName,
      pendingAvatar: body.avatar,
      pendingColor: body.color,
      exp: challengeExp,
    });

    return jsonOk({ options, userId });
  }

  /* mode === "device" */
  if (!body.userId) return jsonError("ユーザーが選ばれていません");
  const user = pool.users.find((u) => u.id === body.userId);
  if (!user) return jsonError("ユーザーが見つかりません", 404);

  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID,
    userID: Buffer.from(user.id, "utf8"),
    userName: user.id,
    userDisplayName: user.displayName,
    attestationType: "none",
    excludeCredentials: user.credentials.map((c) => ({
      id: c.id,
      transports: c.transports,
    })),
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "required",
      authenticatorAttachment: "platform",
    },
  });

  await setChallengeCookie({
    challenge: options.challenge,
    mode: "device",
    userId: user.id,
    exp: challengeExp,
  });

  return jsonOk({ options, userId: user.id });
}

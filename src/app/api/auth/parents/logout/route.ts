import { jsonOk } from "@/lib/auth/http";
import { clearParentSessionCookie } from "@/lib/auth/parent-session";

export const dynamic = "force-dynamic";

/** 親セッションだけを消す (こどものセッションには触らない) */
export async function POST() {
  await clearParentSessionCookie();
  return jsonOk({ loggedOut: true });
}

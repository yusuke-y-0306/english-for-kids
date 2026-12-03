import { jsonError, jsonOk, readJsonLimited } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";
import { findCatalogBook } from "@/lib/books/catalog";
import { dayKeyOf } from "@/lib/progress/day";
import { recordBookRead } from "@/lib/progress/store";

/**
 * 絵本を 1 冊読み終えたことを記録する — issue #91
 *
 * カード (#76) と同じ流儀:
 *  - **`getCurrentUser()` を最初に呼ぶ** (Route Handler は layout の保護対象外)
 *  - **`userId` はセッションからのみ**取る。ボディの `userId` は読まない (IDOR 対策)
 *  - 値はホワイトリスト (`findCatalogBook`) で検証する
 *  - **絵本 ID が冪等キー**。再読・再送で冊数が水増しされない
 *  - 失敗しても内部パスやスタックトレースは返さない
 */

export const dynamic = "force-dynamic";

/** 絵本 ID しか運ばない。512B で十分 */
const MAX_BODY_BYTES = 512;

type BookBody = {
  bookId?: unknown;
};

export async function POST(request: Request) {
  // 1. 認証。未ログインなら何も書かないし、何も教えない。
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインが必要です", 401);

  // 2. ボディ (サイズ上限つき)
  const parsed = await readJsonLimited<BookBody>(request, MAX_BODY_BYTES);
  if (!parsed.ok) {
    if (parsed.reason === "too-large") return jsonError("リクエストが大きすぎます", 413);
    return jsonError("リクエストの形式が正しくありません", 400);
  }

  // 3. ホワイトリスト検証
  const { bookId } = parsed.body;
  if (typeof bookId !== "string" || !findCatalogBook(bookId)) {
    return jsonError("絵本 ID が不正です", 400);
  }

  // 4. 保存。userId はセッションから取った値だけを使う。
  const day = dayKeyOf();
  try {
    const { state, duplicate } = await recordBookRead(user.id, {
      bookId,
      day,
      now: new Date().toISOString(),
    });
    /* 返すのは冊数だけ。ファイルパスもユーザー ID も返さない */
    return jsonOk({ day, duplicate, read: Object.keys(state.books).length });
  } catch (error) {
    console.error("[api/progress/books] 保存に失敗しました:", error);
    return jsonError("保存に失敗しました", 500);
  }
}

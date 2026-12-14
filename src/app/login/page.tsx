import { listUsersForPicker, readPool } from "@/lib/auth/pool";
import { deviceAccess } from "@/lib/auth/guard";
import { getCurrentParent } from "@/lib/auth/parent-session";
import { listParents } from "@/lib/auth/parents";
import { getCurrentUser } from "@/lib/auth/session";
import LoginPanel from "./LoginPanel";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "ログイン | こども英語ひろば",
};

/**
 * ログイン画面 — アバターを えらんで、ゆび/かお で ログイン
 *
 * ログイン中でも この画面を 開けるようにしている (リダイレクトしない)。
 * 家族で 1 台を 共有していると「いま だれで ログインしているか」を
 * 切りかえたいし、こどもを 追加する 入口も ここにしかないため。
 */
export default async function LoginPage({
  searchParams,
}: {
  /** proxy が付ける `?reason=ua_changed` (端末の指紋が変わった) を拾う — issue #53 */
  searchParams: Promise<{ reason?: string }>;
}) {
  const reason = (await searchParams)?.reason;
  const current = await getCurrentUser();

  /* この端末で つかったことのある こどもだけを出す。
     URL を知っているだけの 新しい端末に 家族の なまえを 見せない。
     絞り込みは呼び出し側ではなく `deviceAccess()` の許可証が持っている
     (listUsersForPicker は許可証の範囲外を返さない)。 */
  const [users, pool, parents, parent] = await Promise.all([
    listUsersForPicker(await deviceAccess()),
    readPool(),
    listParents(),
    getCurrentParent(),
  ]);
  const firstTimeDevice = pool.users.length > 0 && users.length === 0;
  /* 親アカウントが 1 つも無い = まだ この おうちの 初期設定が 終わっていない (issue #165) */
  const needsParentSetup = parents.length === 0;

  return (
    <main className="relative app-shell app-shell--narrow flex flex-1 flex-col py-8 ipad:justify-center ipad:py-12">
      <div className="text-center">
        <h1 className="text-kid-title leading-tight font-extrabold tracking-tight text-ink">
          こども英語<span className="text-forest">ひろば</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed font-bold text-[#5b4a3c]">
          {needsParentSetup ? (
            <>
              はじめに、おうちの ひとが
              <br />
              とうろくしてね。
            </>
          ) : firstTimeDevice ? (
            <>
              この たんまつは はじめて ですね。
              <br />
              おうちの ひとと いっしょに はじめよう。
            </>
          ) : (
            <>
              じぶんの なまえを おしてね。
              <br />
              ゆび か かお で ログイン できるよ。
            </>
          )}
        </p>
      </div>

      <LoginPanel
        users={users}
        needsSetup={needsParentSetup}
        firstTimeDevice={firstTimeDevice}
        deviceChanged={reason === "ua_changed"}
        hasParent={parents.length > 0}
        parentEmail={parent?.email ?? null}
        currentUser={
          current
            ? {
                id: current.id,
                displayName: current.displayName,
                avatar: current.avatar,
                color: current.color,
              }
            : null
        }
      />
    </main>
  );
}

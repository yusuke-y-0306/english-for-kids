import { hasLegacySecret } from "@/lib/auth/pool";
import { getCurrentParent } from "@/lib/auth/parent-session";
import ParentPanel from "./ParentPanel";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "おうちの ひと | こども英語ひろば",
};

/**
 * 親アカウントの画面 (issue #165)。
 *
 * 登録 / ログイン / リセットの 3 つを 1 画面にまとめている。
 * ログイン中なら、こども・端末の とうろく (/login) への入口を出す。
 */
export default async function ParentPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const mode = (await searchParams)?.mode;
  const [parent, legacy] = await Promise.all([getCurrentParent(), hasLegacySecret()]);

  return (
    <main className="relative app-shell app-shell--narrow flex flex-1 flex-col py-8 ipad:justify-center ipad:py-12">
      <div className="text-center">
        <h1 className="text-kid-title leading-tight font-extrabold tracking-tight text-ink">
          おうちの<span className="text-forest">ひと</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed font-bold text-[#5b4a3c]">
          こどもを ふやす・端末を ふやす ときは、
          <br />
          おうちの ひとが ログインしてね。
        </p>
      </div>

      <div className="mt-8">
        <ParentPanel
          initialMode={mode === "register" || mode === "reset" ? mode : "login"}
          needsLegacy={!parent && legacy}
          parentEmail={parent?.email ?? null}
        />

        <p className="mx-auto mt-5 max-w-md text-center text-[0.7rem] leading-relaxed font-bold text-[#8f7a5e]">
          管理フレーズを わすれて、リカバリーコードも なくした ときは、
          <br />
          サーバーで <code className="rounded bg-white px-1 py-0.5">npm run auth:parent -- reset</code> を
          つかいます。
        </p>

        <div className="mt-5 text-center">
          <a
            href="/login"
            className="inline-flex min-h-12 items-center justify-center rounded-full border-2 border-[#d8c7b2] bg-white/80 px-5 py-2.5 text-sm font-extrabold text-[#5b4a3c] shadow-[0_3px_0_rgba(138,90,59,0.14)] transition hover:-translate-y-0.5 hover:border-[#f4801f] hover:text-[#c25f0d]"
          >
            こどもの ログイン画面へ
          </a>
        </div>
      </div>
    </main>
  );
}

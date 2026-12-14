"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { checkPhraseStrength, type PhraseCheck } from "@/lib/auth/phrase-policy";

/**
 * 親アカウントの とうろく / ログイン / リセット (issue #165)
 *
 * 管理フレーズの強度は **ブラウザでも同じ関数で** 先に確かめる
 * (サーバー側でも同じ判定をする。画面は「なぜ弱いか」を早く伝えるため)。
 */

type Mode = "register" | "login" | "reset";

type Props = {
  initialMode?: Mode;
  /** 旧「おうち 共通の合言葉」が残っている = 最初の親登録で移行の証明が要る */
  needsLegacy?: boolean;
  /** いまログイン中の親 (いれば null) */
  parentEmail?: string | null;
};

type ApiOk = { ok: true } & Record<string, unknown>;
type ApiErr = { ok: false; error: string };

async function postJson(url: string, body: unknown): Promise<ApiOk> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as ApiOk | ApiErr;
  if (!res.ok || !("ok" in data) || !data.ok) {
    const message = "error" in data && typeof data.error === "string" ? data.error : "うまく いきませんでした";
    throw new Error(message);
  }
  return data;
}

function strengthNotice(input: string, email: string): PhraseCheck | null {
  if (input === "") return null;
  return checkPhraseStrength(input, email);
}

export default function ParentPanel({ initialMode = "login", needsLegacy = false, parentEmail = null }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState(parentEmail ?? "");
  const [phrase, setPhrase] = useState("");
  const [phrase2, setPhrase2] = useState("");
  const [legacy, setLegacy] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");

  /** 発行されたリカバリーコード (表示は 1 回だけ) */
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [issuedFor, setIssuedFor] = useState<Mode>("register");
  const [saved, setSaved] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  const check = strengthNotice(phrase, email);
  const weak = check && !check.ok ? check.reason : null;

  function reset() {
    setPhrase("");
    setPhrase2("");
    setLegacy("");
    setRecoveryInput("");
    setError(null);
  }

  async function submitRegister() {
    setError(null);
    if (phrase !== phrase2) {
      setError("管理フレーズが 2 回とも おなじに なっていません");
      return;
    }
    if (check && !check.ok) {
      setError(check.reason);
      return;
    }
    setBusy(true);
    try {
      const data = await postJson("/api/auth/parents/register", {
        email,
        phrase,
        legacyPassphrase: legacy === "" ? undefined : legacy,
      });
      setIssuedCode(String(data.recoveryCode ?? ""));
      setIssuedFor("register");
      setPhrase("");
      setPhrase2("");
      setLegacy("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitLogin() {
    setError(null);
    setBusy(true);
    try {
      await postJson("/api/auth/parents/login", { email, phrase });
      router.replace("/login");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitReset() {
    setError(null);
    if (phrase !== phrase2) {
      setError("あたらしい 管理フレーズが 2 回とも おなじに なっていません");
      return;
    }
    if (check && !check.ok) {
      setError(check.reason);
      return;
    }
    setBusy(true);
    try {
      const data = await postJson("/api/auth/parents/reset", {
        email,
        recoveryCode: recoveryInput,
        newPhrase: phrase,
      });
      setIssuedCode(String(data.recoveryCode ?? ""));
      setIssuedFor("reset");
      setPhrase("");
      setPhrase2("");
      setRecoveryInput("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setLogoutBusy(true);
    try {
      await postJson("/api/auth/parents/logout", {});
      router.refresh();
    } finally {
      setLogoutBusy(false);
    }
  }

  /* ---------- リカバリーコードの表示 (登録直後 / リセット直後) ---------- */
  if (issuedCode) {
    return (
      <section className="rounded-[26px] border-4 border-white bg-white/90 p-5 shadow-[0_8px_20px_rgba(122,104,87,0.14)] sm:p-7">
        <h2 className="text-center text-base font-extrabold text-ink">
          リカバリーコード（いま だけ ひょうじ）
        </h2>
        <p className="mt-2 text-center text-xs leading-relaxed font-bold text-[#8f7a5e]">
          管理フレーズを わすれた ときに ひつようです。
          <br />
          メモして、こどもに 見えない ところに しまってください。
          <br />
          この 画面を とじると、もう 二度と ひょうじ されません。
        </p>
        <p className="mt-4 select-all rounded-2xl border-2 border-dashed border-[#e0b21c] bg-[#fff8e1] px-4 py-4 text-center font-mono text-xl font-extrabold tracking-widest text-[#a85f08]">
          {issuedCode}
        </p>
        <label className="mt-4 flex items-center justify-center gap-2 text-xs font-extrabold text-[#5b4a3c]">
          <input
            type="checkbox"
            checked={saved}
            onChange={(event) => setSaved(event.target.checked)}
            className="h-4 w-4"
          />
          メモしました
        </label>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            disabled={!saved}
            onClick={() => {
              router.replace("/login");
              router.refresh();
            }}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#f4801f] px-6 py-3 text-base font-extrabold text-white shadow-[0_5px_0_#c25f0d] transition hover:-translate-y-0.5 disabled:opacity-50"
          >
            {issuedFor === "reset" ? "ログインして つづける" : "つぎへ（こどもを とうろく）"}
          </button>
          <button
            type="button"
            onClick={() => {
              setIssuedCode(null);
              setSaved(false);
              setMode("login");
            }}
            className="inline-flex min-h-12 items-center justify-center rounded-full border-2 border-[#d8c7b2] bg-white/80 px-5 py-2.5 text-sm font-extrabold text-[#5b4a3c]"
          >
            とじる
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-[26px] border-4 border-white bg-white/90 p-5 shadow-[0_8px_20px_rgba(122,104,87,0.14)] sm:p-7">
      <h2 className="text-center text-base font-extrabold text-ink">おうちの ひと</h2>
      <p className="mt-2 text-center text-xs leading-relaxed font-bold text-[#8f7a5e]">
        メールアドレス と 管理フレーズで とうろくします。
        <br />
        こどもの ログインは 今まで通り、ゆび か かお です。
      </p>

      {parentEmail && (
        <p className="mt-4 flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-[#e6d9c8] bg-white px-3 py-2 text-xs font-extrabold text-[#5b4a3c]">
          {parentEmail} で ログインちゅう
          <button
            type="button"
            onClick={logout}
            disabled={logoutBusy}
            className="rounded-full border-2 border-[#e6d9c8] px-3 py-1 text-[0.7rem] font-extrabold text-[#5b4a3c] transition hover:border-[#f4801f] hover:text-[#c25f0d] disabled:opacity-50"
          >
            {logoutBusy ? "…" : "ログアウト"}
          </button>
        </p>
      )}

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <ModeButton active={mode === "register"} onClick={() => { setMode("register"); reset(); }} label="とうろく" />
        <ModeButton active={mode === "login"} onClick={() => { setMode("login"); reset(); setEmail(parentEmail ?? ""); }} label="ログイン" />
        <ModeButton active={mode === "reset"} onClick={() => { setMode("reset"); reset(); setEmail(parentEmail ?? ""); }} label="わすれた" />
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-2xl border-2 border-[#ffb3c6] bg-[#fff0f4] px-4 py-3 text-center text-sm font-extrabold text-[#b03a63]"
        >
          {error}
        </p>
      )}

      <div className={`mt-5 grid gap-4 ${busy ? "pointer-events-none opacity-60" : ""}`}>
        <label className="block">
          <span className="text-xs font-extrabold text-[#5b4a3c]">メールアドレス</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="mt-1 w-full rounded-xl border-2 border-[#e6d9c8] bg-white px-3 py-2.5 text-base font-bold text-ink outline-none focus:border-[#f4801f]"
          />
        </label>

        {mode === "reset" && (
          <label className="block">
            <span className="text-xs font-extrabold text-[#5b4a3c]">リカバリーコード</span>
            <span className="mt-1 block text-[0.7rem] leading-relaxed font-bold text-[#8f7a5e]">
              とうろく した ときに 1 回だけ ひょうじ された コードです。
            </span>
            <input
              value={recoveryInput}
              onChange={(event) => setRecoveryInput(event.target.value)}
              placeholder="XXXX-XXXX-XXXX-XXXX"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="mt-1 w-full rounded-xl border-2 border-[#e6d9c8] bg-white px-3 py-2.5 font-mono text-base font-bold tracking-widest text-ink outline-none focus:border-[#f4801f]"
            />
          </label>
        )}

        <label className="block">
          <span className="text-xs font-extrabold text-[#5b4a3c]">
            {mode === "reset" ? "あたらしい 管理フレーズ" : "管理フレーズ"}
          </span>
          <span className="mt-1 block text-[0.7rem] leading-relaxed font-bold text-[#8f7a5e]">
            {mode === "login"
              ? "とうろく した ときの 管理フレーズです。"
              : `${PHRASE_HINT}（すうじ・えいじ・ひらがな などを まぜてね）`}
          </span>
          <input
            type="password"
            value={phrase}
            onChange={(event) => setPhrase(event.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="mt-1 w-full rounded-xl border-2 border-[#e6d9c8] bg-white px-3 py-2.5 text-base font-bold text-ink outline-none focus:border-[#f4801f]"
          />
        </label>

        {mode !== "login" && (
          <label className="block">
            <span className="text-xs font-extrabold text-[#5b4a3c]">もう一度（かくにん）</span>
            <input
              type="password"
              value={phrase2}
              onChange={(event) => setPhrase2(event.target.value)}
              autoComplete="new-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="mt-1 w-full rounded-xl border-2 border-[#e6d9c8] bg-white px-3 py-2.5 text-base font-bold text-ink outline-none focus:border-[#f4801f]"
            />
          </label>
        )}

        {weak && (
          <p className="rounded-2xl border-2 border-[#e0b21c] bg-[#fff8e1] px-4 py-2 text-center text-[0.7rem] font-extrabold text-[#a85f08]">
            {weak}
          </p>
        )}

        {mode === "register" && needsLegacy && (
          <label className="block">
            <span className="text-xs font-extrabold text-[#5b4a3c]">いまの「おうちの 合言葉」</span>
            <span className="mt-1 block text-[0.7rem] leading-relaxed font-bold text-[#8f7a5e]">
              この アプリを もう つかっている おうちは、いまの 合言葉を 1 回だけ いれてください。
              とうろく すると 合言葉は なくなります。
            </span>
            <input
              type="password"
              value={legacy}
              onChange={(event) => setLegacy(event.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="mt-1 w-full rounded-xl border-2 border-[#e6d9c8] bg-white px-3 py-2.5 text-base font-bold text-ink outline-none focus:border-[#f4801f]"
            />
          </label>
        )}

        <button
          type="button"
          onClick={
            mode === "register" ? submitRegister : mode === "login" ? submitLogin : submitReset
          }
          disabled={busy}
          className="mt-1 inline-flex min-h-12 items-center justify-center rounded-full bg-[#f4801f] px-6 py-3 text-base font-extrabold text-white shadow-[0_5px_0_#c25f0d] transition hover:-translate-y-0.5 hover:shadow-[0_7px_0_#c25f0d] active:translate-y-1 active:shadow-[0_2px_0_#c25f0d] disabled:opacity-60"
        >
          {busy
            ? "…"
            : mode === "register"
              ? "とうろく する"
              : mode === "login"
                ? "ログイン"
                : "リセット する"}
        </button>
      </div>
    </section>
  );
}

const PHRASE_HINT = "12 もじ いじょう";

function ModeButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
        active
          ? "bg-badge text-white shadow-[0_3px_0_rgba(61,50,41,0.28)]"
          : "bg-white text-[#5b4a3c] ring-2 ring-[#e6d9c8]"
      }`}
    >
      {label}
    </button>
  );
}

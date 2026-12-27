import { chmod, rename, unlink, writeFile } from "node:fs/promises";

/**
 * 一時ファイルに書いて `rename` で置き換える — issue #182
 *
 * `saveContent()` (`content.ts`) と `writePool()` (`pool.ts`) は同じ方式で保存する。
 * Windows は **置き換え先を誰かが開いていると `rename` を拒否する** ことがあり、
 * 学習記録の保存がときどき 500 になる (EPERM)。Linux (本番の VPS) では起きない。
 *
 *  - EPERM / EACCES / EBUSY は一時的な失敗として、短い間隔で数回やり直す
 *  - それでも失敗したら `.tmp` を消してから投げる (失敗のたびに残さない)
 */

/** やり直しを含めた rename の回数 */
export const RENAME_ATTEMPTS = 5;
/** やり直しの待ち時間 (ms)。回数が増えるほど倍にしていく */
export const RENAME_RETRY_DELAY_MS = 10;

/** 読み手がファイルを開いているだけで起きる失敗 (やり直せば通る) */
const TRANSIENT_RENAME_CODES = new Set(["EPERM", "EACCES", "EBUSY"]);

export type WriteAtomicOptions = {
  /** 作るファイルのパーミッション (既定 0o600) */
  mode?: number;
  /** rename のあとに付け直すパーミッション (省略時は触らない) */
  finalMode?: number;
  /** テストから差し替える (既定は node:fs/promises) */
  renameImpl?: typeof rename;
  writeFileImpl?: typeof writeFile;
  unlinkImpl?: typeof unlink;
  chmodImpl?: typeof chmod;
  sleep?: (ms: number) => Promise<void>;
  attempts?: number;
  retryDelayMs?: number;
};

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** やり直せば成功する見込みのある失敗か */
export function isTransientRenameError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return typeof code === "string" && TRANSIENT_RENAME_CODES.has(code);
}

/**
 * JSON などのテキストをアトミックに置き換える。
 *
 * 途中で落ちても `.tmp` を残さない。呼び出し側は失敗をそのまま受け取る
 * (Route Handler が 500 を返す)。
 */
export async function writeFileAtomic(
  file: string,
  data: string,
  options: WriteAtomicOptions = {},
): Promise<void> {
  const {
    mode = 0o600,
    finalMode,
    renameImpl = rename,
    writeFileImpl = writeFile,
    unlinkImpl = unlink,
    chmodImpl = chmod,
    sleep = defaultSleep,
    attempts = RENAME_ATTEMPTS,
    retryDelayMs = RENAME_RETRY_DELAY_MS,
  } = options;

  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;

  try {
    await writeFileImpl(tmp, data, { encoding: "utf8", mode });
    for (let attempt = 1; ; attempt += 1) {
      try {
        await renameImpl(tmp, file);
        break;
      } catch (error) {
        /* 読み手が開いているだけなら、少し待てば置き換えられる */
        if (!isTransientRenameError(error) || attempt >= attempts) throw error;
        await sleep(retryDelayMs * attempt);
      }
    }
  } catch (error) {
    /* 失敗した `.tmp` は残さない (掃除もできなければ元の失敗を優先する) */
    await unlinkImpl(tmp).catch(() => undefined);
    throw error;
  }

  if (finalMode !== undefined) await chmodImpl(file, finalMode);
}

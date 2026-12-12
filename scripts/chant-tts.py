#!/usr/bin/env python3
"""チャンツ 1 行ぶんの音声と、語ごとのタイミングを作る — issue #89

`scripts/generate-chants.mjs` から呼ばれる。edge-tts の WordBoundary を
そのまま使うので、カラオケ表示のハイライトは音声と一致する。

入力 (JSON ファイル): [{"text":..., "voice":..., "rate":..., "out":...}]
出力 (JSON ファイル): [{"ok":true,"words":[...],"durationMs":...}] / [{"ok":false,"error":...}]

準備: `pip install edge-tts` または `pip install --target ~/.local/lib/edge-tts edge-tts`
      (+ `PYTHONPATH=~/.local/lib/edge-tts`)
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path

try:
    import edge_tts
except ImportError:  # pragma: no cover - 環境依存のメッセージ
    sys.exit(
        "edge-tts が見つかりません。`pip install edge-tts` か "
        "`pip install --target ~/.local/lib/edge-tts edge-tts` を実行し、"
        "PYTHONPATH を通してください。"
    )

MAX_ATTEMPTS = 3
CONCURRENCY = 3


async def synthesize(job: dict) -> dict:
    # ピッチ (声の高さ) は必須ではない。絵本 (issue #154) が渡す。
    # 指定があるときだけ渡し、チャンツ (ピッチ無し) には影響させない。
    communicate_kwargs: dict = {}
    if job.get("pitch"):
        communicate_kwargs["pitch"] = job["pitch"]
    communicate = edge_tts.Communicate(
        job["text"],
        job["voice"],
        rate=job["rate"],
        boundary="WordBoundary",
        **communicate_kwargs,
    )
    words: list[dict] = []
    chunks: list[bytes] = []
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            chunks.append(chunk["data"])
        elif chunk["type"] == "WordBoundary":
            words.append(
                {
                    "w": chunk["text"],
                    "start": round(chunk["offset"] / 10000),
                    "end": round((chunk["offset"] + chunk["duration"]) / 10000),
                }
            )

    if not words:
        raise RuntimeError("WordBoundary が 1 つも返りませんでした")

    data = b"".join(chunks)
    if not data:
        raise RuntimeError("音声が空でした")

    out = Path(job["out"])
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)

    # 語の終わり + 余韻。音声の実長は画面側の HTMLAudioElement.duration を使う
    return {"ok": True, "words": words, "durationMs": words[-1]["end"] + 400}


async def run(job: dict, semaphore: asyncio.Semaphore) -> dict:
    for attempt in range(MAX_ATTEMPTS):
        async with semaphore:
            try:
                return await synthesize(job)
            except Exception as error:  # noqa: BLE001 - 失敗理由をそのまま返す
                if attempt == MAX_ATTEMPTS - 1:
                    return {"ok": False, "error": f"{type(error).__name__}: {error}"}
        # セマフォを離してから待つ (待機中に枠を占有しない)
        await asyncio.sleep(1.5 * (attempt + 1))
    return {"ok": False, "error": "unreachable"}


async def main_async(args: argparse.Namespace) -> int:
    jobs = json.loads(Path(args.jobs).read_text(encoding="utf-8"))
    semaphore = asyncio.Semaphore(args.concurrency)
    results = await asyncio.gather(*(run(job, semaphore) for job in jobs))
    Path(args.out).write_text(json.dumps(results, ensure_ascii=False), encoding="utf-8")
    failed = [index for index, result in enumerate(results) if not result.get("ok")]
    for index in failed:
        print(f"[{index}] {results[index].get('error')}", file=sys.stderr)
    return 1 if failed else 0


def main() -> int:
    parser = argparse.ArgumentParser(description="チャンツ行の TTS とタイミング生成")
    parser.add_argument("--jobs", required=True, help="入力 JSON のパス")
    parser.add_argument("--out", required=True, help="出力 JSON のパス")
    parser.add_argument("--concurrency", type=int, default=CONCURRENCY)
    args = parser.parse_args()
    return asyncio.run(main_async(args))


if __name__ == "__main__":
    raise SystemExit(main())

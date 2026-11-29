import type { Metadata } from "next";
import ChantsPanel from "./ChantsPanel";

/**
 * チャンツ — issue #89
 *
 * 認証は `(protected)/layout.tsx` が担保する。
 * 音声は生成済みの mp3 (`/audio/chants/...`) を鳴らすだけで、サーバへは送らない。
 */

export const metadata: Metadata = {
  title: "チャンツ | こども英語ひろば",
  description: "リズムで おぼえる うた。うたに あわせて ことばが ひかるよ。",
};

export default function ChantsPage() {
  return <ChantsPanel />;
}

import type { Mission, MissionItem, MissionStep } from "@/lib/missions/mission";
import type { MissionState } from "@/lib/missions/mission-state";

/** バディの表情。sad は「おしい」の やさしい顔で、泣き顔にはしない */
export type BuddyMood = "normal" | "happy" | "sad";

/**
 * 2 つの見た目（A: PlainSkin / B: GameSkin）に渡す、同じ内容。
 * ロジックは MissionRunner が持ち、見た目は **これだけ** を見て描く。
 */
export type MissionView = {
  mission: Mission;
  state: MissionState;
  /** 1 始まり */
  stepNumber: number;
  total: number;
  step: MissionStep;
  /** いまの問題の絵カード（表示順） */
  choices: MissionItem[];
  /** いまの問題の正解 */
  target: MissionItem;
  /** バディの吹き出し（かな。同じ文を音声でも読み上げる） */
  buddyText: string;
  mood: BuddyMood;
  /** 結果のひとこと（finished のとき） */
  resultText: string;
  /** 答えのあとの日本語の一言（「milk は ぎゅうにゅう だよ」） */
  jaText: string;
  muted: boolean;
  /** もう一方の見た目への切り替え先 */
  switchHref: string;
  onStart: () => void;
  onChoose: (id: string) => void;
  onNext: () => void;
  onRestart: () => void;
  /** お客さんのセリフをもう一度 */
  onReplay: () => void;
  /** 絵カードの 🔊（その単語を聞く） */
  onSpeak: (item: MissionItem) => void;
};

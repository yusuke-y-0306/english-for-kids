"use client";

import { useCallback, useEffect, useReducer } from "react";
import { playBookPage, stopBookPlayback } from "@/lib/audio/book-playback";
import { isMuted, subscribeMuted } from "@/lib/audio/settings";
import { useAudioMuted } from "@/lib/audio/use-audio-muted";
import type { Mission, MissionItem } from "@/lib/missions/mission";
import {
  initialMissionState,
  jaLine,
  missionReducer,
  resultLine,
  type MissionAction,
  type MissionState,
} from "@/lib/missions/mission-state";
import GameSkin from "./GameSkin";
import PlainSkin from "./PlainSkin";
import type { BuddyMood, MissionView } from "./skin-types";

/**
 * ミッションの進行役 — issue #177
 *
 * 出題・採点・音声はここに 1 つだけ置き、見た目（A: plain / B: game）は
 * `MissionView` を受け取って描くだけにする。A/B の差は **見た目だけ** にするため。
 *
 * 音声は、タップしたその場（イベントハンドラの中）で鳴らす。iPhone / iPad の
 * Safari は、タップと切り離された自動再生を止めることがあるため。
 */

export type MissionSkin = "plain" | "game";

type Props = {
  mission: Mission;
  skin: MissionSkin;
};

export default function MissionRunner({ mission, skin }: Props) {
  const muted = useAudioMuted();
  const [state, dispatch] = useReducer(
    (current: MissionState, action: MissionAction) => missionReducer(mission, current, action),
    initialMissionState,
  );

  /* 画面を離れたら音を止める */
  useEffect(() => () => stopBookPlayback(), []);

  /* ミュートにされたら止める */
  useEffect(
    () =>
      subscribeMuted(() => {
        if (isMuted()) stopBookPlayback();
      }),
    [],
  );

  const speak = useCallback((src: string) => {
    if (isMuted()) return;
    playBookPage(src);
  }, []);

  const itemById = (id: string): MissionItem => {
    const item = mission.items.find((candidate) => candidate.id === id);
    if (!item) throw new Error(`mission item not found: ${id}`);
    return item;
  };

  const stepIndex = Math.min(state.stepIndex, mission.steps.length - 1);
  const step = mission.steps[stepIndex];
  const target = itemById(step.targetId);
  const choices = state.choices.map(itemById);

  function start() {
    dispatch({ type: "START", seed: Date.now() });
    speak(mission.steps[0].audioUrl);
  }

  function choose(id: string) {
    if (state.phase !== "asking") return;
    const correct = id === step.targetId;
    dispatch({ type: "CHOOSE", id });
    speak(mission.buddy[correct ? "correct" : "wrong"].audioUrl);
  }

  function next() {
    if (state.phase !== "answered") return;
    dispatch({ type: "NEXT" });
    const last = state.stepIndex + 1 >= mission.steps.length;
    speak(last ? mission.buddy.end.audioUrl : mission.steps[state.stepIndex + 1].audioUrl);
  }

  function restart() {
    dispatch({ type: "RESTART", seed: Date.now() });
    speak(mission.steps[0].audioUrl);
  }

  let buddyText = mission.buddy.ask.text;
  let mood: BuddyMood = "normal";
  if (state.phase === "intro") buddyText = mission.buddy.intro.text;
  else if (state.phase === "answered") {
    buddyText = mission.buddy[state.correct ? "correct" : "wrong"].text;
    mood = state.correct ? "happy" : "sad";
  } else if (state.phase === "finished") {
    buddyText = mission.buddy.end.text;
    mood = state.score >= mission.steps.length - 1 ? "happy" : "normal";
  }

  const view: MissionView = {
    mission,
    state,
    stepNumber: stepIndex + 1,
    total: mission.steps.length,
    step,
    choices,
    target,
    buddyText,
    mood,
    resultText: resultLine(state.score, mission.steps.length),
    jaText: jaLine(target),
    muted,
    switchHref: `/missions/${mission.id}?ui=${skin === "game" ? "plain" : "game"}`,
    onStart: start,
    onChoose: choose,
    onNext: next,
    onRestart: restart,
    onReplay: () => speak(step.audioUrl),
    onSpeak: (item) => speak(item.wordAudioUrl),
  };

  return skin === "game" ? <GameSkin view={view} /> : <PlainSkin view={view} />;
}

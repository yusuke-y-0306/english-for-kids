import { missionData as restaurant } from "../../../content/missions/restaurant.ts";
import { missionData as tidy } from "../../../content/missions/tidy.ts";
import { missionData as hamburger } from "../../../content/missions/hamburger.ts";
import { missionData as odekake } from "../../../content/missions/odekake.ts";
import { missionData as otukai } from "../../../content/missions/otukai.ts";
import { buildMissions, type Mission, type MissionSource } from "./mission.ts";

/**
 * ミッションの一覧 — issue #177
 *
 * 追加したらこの配列に 1 行足すこと（`npm run missions:check` と
 * `tests/unit/missions.test.mjs` がディレクトリとの一致を検査する）。
 */
export const missionSources: MissionSource[] = [
  { path: "content/missions/otukai.ts", data: otukai },
  { path: "content/missions/restaurant.ts", data: restaurant },
  { path: "content/missions/hamburger.ts", data: hamburger },
  { path: "content/missions/odekake.ts", data: odekake },
  { path: "content/missions/tidy.ts", data: tidy },
];

export const missions: Mission[] = buildMissions(missionSources);

/** ID からミッションを引く。無ければ null */
export function findMission(id: string): Mission | null {
  return missions.find((mission) => mission.id === id) ?? null;
}

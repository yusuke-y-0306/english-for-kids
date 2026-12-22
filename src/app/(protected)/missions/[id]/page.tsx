import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MissionRunner, { type MissionSkin } from "@/components/missions/MissionRunner";
import { findMission, missions } from "@/lib/missions/missions";

/**
 * ミッション（2 分・4 もん）— issue #177
 *
 * `/missions/<id>?ui=plain|game`
 *  - `game`（既定）… ゲームのような画面（B）
 *  - `plain` … 今のアプリの見た目（A）
 * 同じ出題・採点で、見た目だけを入れ替えて、子ども本人に比べてもらう試作。
 *
 * `params` と `searchParams` は Next 16 では **Promise**。`await` してから使う。
 */

type Params = { id: string };
type SearchParams = { ui?: string | string[] };

export function generateStaticParams(): Params[] {
  return missions.map((mission) => ({ id: mission.id }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { id } = await params;
  const mission = findMission(id);
  return { title: mission ? `${mission.title} | ミッション` : "ミッション | こども英語ひろば" };
}

export default async function MissionPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  const { ui } = await searchParams;
  const mission = findMission(id);
  if (!mission) notFound();

  const skin: MissionSkin = ui === "plain" ? "plain" : "game";
  /* 見た目を切り替えたときに、途中の状態を持ち越さない */
  return <MissionRunner key={skin} mission={mission} skin={skin} />;
}

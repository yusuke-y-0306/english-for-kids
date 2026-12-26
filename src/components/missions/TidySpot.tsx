import { cn } from "@/components/ui/cn";
import type { Mission, MissionStep } from "@/lib/missions/mission";
import styles from "./game.module.css";

/**
 * 片づける場所 1 つ（家具と、置いた物）— issue #189
 * 置いた物は on / under / in の位置に出るので、前置詞が目で分かる。
 */
export function TidySpot({ mission, step, placed }: { mission: Mission; step: MissionStep; placed: boolean }) {
  const { place } = step;
  if (!place) return null;
  const item = mission.items.find((candidate) => candidate.id === step.targetId)!;
  return (
    <div className={styles.spot} data-spot={place.position} data-placed={placed}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す */}
      <img src={place.furnitureUrl} alt={place.name} className={styles.furniture} />
      {placed && (
        // eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す
        <img src={item.imageUrl} alt={item.word} className={cn(styles.tidied, styles[place.position], styles.pop)} />
      )}
    </div>
  );
}

/** 片づけ終わった場所を全部ならべる */
export function TidyRoom({ mission }: { mission: Mission }) {
  return (
    <div className={styles.room}>
      {mission.steps.map((step) => (
        <TidySpot key={step.id} mission={mission} step={step} placed />
      ))}
    </div>
  );
}

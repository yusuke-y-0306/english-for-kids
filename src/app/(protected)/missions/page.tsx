import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { missions } from "@/lib/missions/missions";
import styles from "./menu.module.css";

/**
 * ミッション一覧 — issue #185
 *
 * 文字が読めなくても選べるように、1 ミッション = 大きな絵 1 枚のボタンにする。
 * 一覧は `missions` レジストリから作るので、ミッションを足せば自動で並ぶ。
 */

export const metadata: Metadata = {
  title: "ミッション | こども英語ひろば",
  description: "えいごを きいて、ミッションを クリアしよう。",
};

export default function MissionsPage() {
  return (
    <>
      <SiteHeader />
      <main className={styles.stage}>
        <h1 className={styles.title}>ミッション</h1>
        <p className={styles.lead}>どれで あそぶ？</p>
        <ul className={styles.list}>
          {missions.map((mission) => (
            <li key={mission.id}>
              <Link href={`/missions/${mission.id}`} className={styles.card}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 背景透明の絵をそのまま出す */}
                <img src={mission.coverUrl} alt="" className={styles.cover} />
                <span className={styles.name}>{mission.title}</span>
                <span className={styles.summary}>{mission.summary}</span>
                <span className={styles.play}>あそぶ</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

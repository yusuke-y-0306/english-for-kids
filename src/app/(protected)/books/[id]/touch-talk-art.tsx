import type { ReactElement } from "react";
import type {
  TouchTalkBackgroundId,
  TouchTalkShapeId,
} from "@/lib/books/touch-talk-shapes";

/**
 * タッチ＆トーク絵本の SVG 描画 — issue #155
 *
 * 「背景」と「形（オブジェクト）」をコードで描く（挿絵ファイルは持たない）。
 * 絵柄は既存の「Buddy & Friends」に合わせる：
 *   - 空・地面はグラデーション、形はレイヤーで色を重ねる（黒い輪郭線を引かない）
 *   - キャラクターは大きな目＋白いハイライト＋ほっぺ（blush）＋笑顔
 *
 * 形はすべて原点中心（約 100 単位）に描き、呼び出し側が translate / scale する。
 * 色は @theme トークンを使う。グラデーションの stop だけは raw hex（HeroScene と同じ）。
 */

type Art = () => ReactElement;

/** 背景が使うグラデーション。1 ページ = 1 SVG なので固定 id で衝突しない */
export function TouchTalkDefs() {
  return (
    <defs>
      <linearGradient id="tt-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#cdeeff" />
        <stop offset="100%" stopColor="#eefaff" />
      </linearGradient>
      <linearGradient id="tt-meadow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#a8e07a" />
        <stop offset="100%" stopColor="#6cc24a" />
      </linearGradient>
      <linearGradient id="tt-path" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f2e3c3" />
        <stop offset="100%" stopColor="#e6d5b8" />
      </linearGradient>
      <linearGradient id="tt-wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fffdf8" />
        <stop offset="100%" stopColor="#fff6e3" />
      </linearGradient>
    </defs>
  );
}

/** 共通の地面の影。どの背景にもなじむよう、ごく薄い茶色 */
function GroundShadow({ rx = 28 }: { rx?: number }) {
  return <ellipse cx="0" cy="44" rx={rx} ry="8" fill="var(--color-ink)" opacity="0.08" />;
}

export const TOUCH_TALK_SHAPE_ART: Record<TouchTalkShapeId, Art> = {
  buddy: () => (
    <g>
      <GroundShadow rx={34} />
      {/* 脚 */}
      <rect x="-24" y="32" width="18" height="28" rx="9" fill="var(--color-bear-deep)" />
      <rect x="6" y="32" width="18" height="28" rx="9" fill="var(--color-bear-deep)" />
      {/* 体 */}
      <ellipse cx="0" cy="8" rx="34" ry="38" fill="var(--color-bear)" />
      {/* 虹色スカーフ */}
      <rect x="-24" y="-24" width="48" height="9" rx="4.5" fill="var(--color-rainbow-red)" />
      <rect x="-22" y="-15" width="44" height="8" rx="4" fill="var(--color-rainbow-yellow)" />
      <rect x="-20" y="-7" width="40" height="8" rx="4" fill="var(--color-rainbow-blue)" />
      {/* 耳 */}
      <circle cx="-22" cy="-34" r="11" fill="var(--color-bear)" />
      <circle cx="22" cy="-34" r="11" fill="var(--color-bear)" />
      <circle cx="-22" cy="-34" r="5.5" fill="var(--color-muzzle)" />
      <circle cx="22" cy="-34" r="5.5" fill="var(--color-muzzle)" />
      {/* 頭 */}
      <circle cx="0" cy="-28" r="30" fill="var(--color-bear)" />
      {/* 顔 */}
      <ellipse cx="0" cy="-22" rx="18" ry="15" fill="var(--color-muzzle)" />
      <circle cx="-10" cy="-32" r="3.4" fill="var(--color-ink)" />
      <circle cx="10" cy="-32" r="3.4" fill="var(--color-ink)" />
      <circle cx="-9" cy="-33" r="1.2" fill="var(--color-bunny)" />
      <circle cx="11" cy="-33" r="1.2" fill="var(--color-bunny)" />
      <ellipse cx="-18" cy="-24" rx="5" ry="3.4" fill="var(--color-blush)" opacity="0.9" />
      <ellipse cx="18" cy="-24" rx="5" ry="3.4" fill="var(--color-blush)" opacity="0.9" />
      <ellipse cx="0" cy="-19" rx="4" ry="3.2" fill="var(--color-ink)" />
      <path d="M -7 -14 q7 7 14 0" stroke="var(--color-ink)" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </g>
  ),

  mom: () => (
    <g>
      <GroundShadow rx={32} />
      {/* ドレス */}
      <path d="M -26 4 Q 0 14 26 4 L 20 46 L -20 46 Z" fill="var(--color-rainbow-purple)" />
      {/* 腕 */}
      <ellipse cx="-26" cy="12" rx="8" ry="16" fill="var(--color-muzzle)" transform="rotate(16 -26 12)" />
      <ellipse cx="26" cy="12" rx="8" ry="16" fill="var(--color-muzzle)" transform="rotate(-16 26 12)" />
      {/* 頭 */}
      <circle cx="0" cy="-12" r="22" fill="var(--color-muzzle)" />
      {/* 髪 */}
      <path
        d="M -22 -16 Q -20 -40 0 -42 Q 20 -40 22 -16 Q 12 -26 0 -26 Q -12 -26 -22 -16 Z"
        fill="var(--color-badge)"
      />
      {/* 顔 */}
      <circle cx="-8" cy="-14" r="2.6" fill="var(--color-ink)" />
      <circle cx="8" cy="-14" r="2.6" fill="var(--color-ink)" />
      <ellipse cx="-14" cy="-6" rx="4.5" ry="3" fill="var(--color-blush)" opacity="0.9" />
      <ellipse cx="14" cy="-6" rx="4.5" ry="3" fill="var(--color-blush)" opacity="0.9" />
      <path d="M -5 -6 q5 6 10 0" stroke="var(--color-ink)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </g>
  ),

  shopkeeper: () => (
    <g>
      <GroundShadow rx={32} />
      {/* 体（エプロン） */}
      <path d="M -22 8 L 22 8 L 18 46 L -18 46 Z" fill="var(--color-rainbow-green)" />
      <rect x="-13" y="12" width="26" height="20" rx="6" fill="var(--color-bunny)" />
      {/* 頭 */}
      <circle cx="0" cy="-10" r="20" fill="var(--color-muzzle)" />
      {/* 帽子 */}
      <path d="M -20 -14 h40 l-6 -12 h-28 Z" fill="var(--color-rainbow-blue)" />
      <rect x="-27" y="-14" width="54" height="5" rx="2.5" fill="var(--color-rainbow-blue)" />
      {/* 顔 */}
      <circle cx="-7" cy="-12" r="2.4" fill="var(--color-ink)" />
      <circle cx="7" cy="-12" r="2.4" fill="var(--color-ink)" />
      <ellipse cx="-13" cy="-4" rx="4" ry="2.8" fill="var(--color-blush)" opacity="0.9" />
      <ellipse cx="13" cy="-4" rx="4" ry="2.8" fill="var(--color-blush)" opacity="0.9" />
      <path d="M -4 -4 q4 5 8 0" stroke="var(--color-ink)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </g>
  ),

  door: () => (
    <g>
      <GroundShadow rx={26} />
      <rect x="-26" y="-34" width="52" height="72" rx="8" fill="var(--color-bear-deep)" />
      <rect x="-17" y="-24" width="34" height="50" rx="6" fill="var(--color-bear)" />
      <circle cx="13" cy="0" r="4" fill="var(--color-rainbow-yellow)" />
    </g>
  ),

  sign: () => (
    <g>
      <GroundShadow rx={24} />
      <rect x="-4" y="-6" width="8" height="48" rx="3" fill="var(--color-badge)" />
      <rect x="-32" y="-32" width="64" height="30" rx="9" fill="var(--color-rainbow-orange)" />
      <path d="M -8 -22 L 0 -28 L 8 -22 L 0 -14 Z" fill="var(--color-bunny)" />
    </g>
  ),

  milk: () => (
    <g>
      <GroundShadow rx={24} />
      <rect x="-20" y="-16" width="40" height="52" rx="5" fill="var(--color-bunny)" stroke="var(--color-bunny-shadow)" strokeWidth="2" />
      <path d="M -20 -16 L 0 -30 L 20 -16 Z" fill="var(--color-rainbow-blue)" />
      <path d="M -20 -16 L 0 -30 L 20 -16" fill="none" stroke="var(--color-rainbow-blue)" strokeWidth="2" strokeLinejoin="round" />
      <rect x="-9" y="-2" width="18" height="12" rx="2" fill="var(--color-rainbow-blue)" />
    </g>
  ),

  bread: () => (
    <g>
      <GroundShadow rx={26} />
      <rect x="-26" y="-14" width="52" height="30" rx="15" fill="var(--color-muzzle)" />
      <path d="M -26 -2 Q 0 -26 26 -2" fill="none" stroke="var(--color-path-deep)" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M -17 -8 Q 0 -24 17 -8" fill="none" stroke="var(--color-path-deep)" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
    </g>
  ),

  apple: () => (
    <g>
      <GroundShadow rx={24} />
      <circle cx="0" cy="-2" r="26" fill="var(--color-rainbow-red)" />
      <circle cx="-8" cy="-12" r="7" fill="var(--color-blush)" opacity="0.7" />
      <path d="M 0 -28 Q 4 -38 10 -42" fill="none" stroke="var(--color-forest)" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="15" cy="-40" rx="8" ry="5" fill="var(--color-rainbow-green)" transform="rotate(24 15 -40)" />
    </g>
  ),

  banana: () => (
    <g>
      <GroundShadow rx={26} />
      <path d="M -26 -10 Q -8 -32 24 -16 Q 4 0 -26 -10 Z" fill="var(--color-rainbow-yellow)" />
      <path d="M -22 -10 Q -8 -28 20 -16" fill="none" stroke="var(--color-rainbow-orange)" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
      <circle cx="26" cy="-16" r="3" fill="var(--color-badge)" />
    </g>
  ),

  egg: () => (
    <g>
      <GroundShadow rx={20} />
      <ellipse cx="0" cy="-2" rx="20" ry="27" fill="var(--color-bunny)" stroke="var(--color-bunny-shadow)" strokeWidth="2" />
      <ellipse cx="-6" cy="-12" rx="6" ry="9" fill="var(--color-surface-muted)" opacity="0.8" />
    </g>
  ),

  coin: () => (
    <g>
      <GroundShadow rx={24} />
      <circle cx="0" cy="0" r="26" fill="var(--color-rainbow-yellow)" />
      <circle cx="0" cy="0" r="26" fill="none" stroke="var(--color-rainbow-orange)" strokeWidth="3" />
      <circle cx="0" cy="0" r="16" fill="none" stroke="var(--color-rainbow-orange)" strokeWidth="2" opacity="0.6" />
      <path d="M 0 -9 L 2.8 -2.8 L 9 0 L 2.8 2.8 L 0 9 L -2.8 2.8 L -9 0 L -2.8 -2.8 Z" fill="var(--color-rainbow-orange)" />
    </g>
  ),

  bag: () => (
    <g>
      <GroundShadow rx={26} />
      <path d="M -18 -8 Q 0 -24 18 -8" fill="none" stroke="var(--color-primary)" strokeWidth="4" strokeLinecap="round" />
      <path d="M -24 -8 L 24 -8 L 18 34 L -18 34 Z" fill="var(--color-rainbow-orange)" />
      <path d="M -24 -8 L 24 -8" stroke="var(--color-rainbow-red)" strokeWidth="3" strokeLinecap="round" />
      <rect x="-6" y="-2" width="12" height="14" rx="4" fill="var(--color-cream)" />
    </g>
  ),

  bird: () => (
    <g>
      <GroundShadow rx={24} />
      <circle cx="-4" cy="-2" r="20" fill="var(--color-rainbow-blue)" />
      <path d="M 14 -12 L 30 -4 L 14 6 Z" fill="var(--color-rainbow-orange)" />
      <path d="M -2 12 Q 6 24 16 18" fill="none" stroke="var(--color-rainbow-purple)" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="-11" cy="-8" r="3" fill="var(--color-ink)" />
      <circle cx="-10" cy="-9" r="1" fill="var(--color-bunny)" />
      <ellipse cx="-18" cy="0" rx="4" ry="2.6" fill="var(--color-blush)" opacity="0.9" />
    </g>
  ),

  house: () => (
    <g>
      <GroundShadow rx={32} />
      <rect x="-30" y="-10" width="60" height="48" rx="6" fill="var(--color-cream)" />
      <path d="M -36 -10 L 0 -34 L 36 -10 Z" fill="var(--color-rainbow-red)" />
      <rect x="-10" y="4" width="20" height="34" rx="3" fill="var(--color-badge)" />
      <circle cx="5" cy="22" r="2.5" fill="var(--color-rainbow-yellow)" />
      <rect x="-24" y="-2" width="12" height="12" rx="3" fill="var(--color-rainbow-blue)" />
    </g>
  ),
};

export const TOUCH_TALK_BACKGROUND_ART: Record<TouchTalkBackgroundId, Art> = {
  room: () => (
    <g>
      <rect width="720" height="480" fill="url(#tt-wall)" />
      <rect y="340" width="720" height="140" fill="url(#tt-path)" />
      <rect y="340" width="720" height="12" fill="var(--color-path-deep)" />
      {/* 窓（空が見える） */}
      <g transform="translate(500 64)">
        <rect width="128" height="118" rx="10" fill="url(#tt-sky)" stroke="var(--color-path-deep)" strokeWidth="6" />
        <path d="M 64 0 V 118 M 0 59 H 128" stroke="var(--color-path-deep)" strokeWidth="5" />
        <path d="M -8 -6 Q 6 16 -8 40 Q 4 20 -8 -6" fill="var(--color-rainbow-orange)" />
        <path d="M 136 -6 Q 122 16 136 40 Q 124 20 136 -6" fill="var(--color-rainbow-orange)" />
      </g>
    </g>
  ),

  street: () => (
    <g>
      <rect width="720" height="480" fill="url(#tt-sky)" />
      <circle cx="620" cy="90" r="38" fill="var(--color-rainbow-yellow)" />
      <circle cx="620" cy="90" r="52" fill="var(--color-rainbow-yellow)" opacity="0.25" />
      {/* 雲 */}
      <g fill="var(--color-bunny)" opacity="0.92">
        <ellipse cx="180" cy="88" rx="42" ry="18" />
        <ellipse cx="222" cy="94" rx="30" ry="14" />
        <ellipse cx="140" cy="96" rx="26" ry="12" />
      </g>
      {/* 奥の丘 */}
      <path d="M 0 340 Q 180 280 360 320 T 720 310 V 380 H 0 Z" fill="var(--color-meadow)" opacity="0.55" />
      {/* 地面 */}
      <rect y="360" width="720" height="120" fill="url(#tt-meadow)" />
      {/* 小道 */}
      <path d="M 290 360 Q 330 420 310 480 L 470 480 Q 450 420 480 360 Z" fill="url(#tt-path)" />
    </g>
  ),

  shop: () => (
    <g>
      <rect width="720" height="480" fill="url(#tt-wall)" />
      <rect y="360" width="720" height="120" fill="url(#tt-path)" />
      <rect y="360" width="720" height="12" fill="var(--color-path-deep)" />
      {/* 棚（3 段） */}
      {[110, 210, 310].map((y) => (
        <g key={y}>
          <rect x="40" y={y} width="640" height="16" rx="8" fill="var(--color-badge)" />
          <rect x="44" y={y - 46} width="632" height="48" rx="10" fill="var(--color-surface-muted)" />
        </g>
      ))}
    </g>
  ),

  park: () => (
    <g>
      <rect width="720" height="480" fill="url(#tt-sky)" />
      <circle cx="120" cy="100" r="42" fill="var(--color-rainbow-yellow)" />
      <circle cx="120" cy="100" r="56" fill="var(--color-rainbow-yellow)" opacity="0.22" />
      {/* 雲 */}
      <g fill="var(--color-bunny)" opacity="0.92">
        <ellipse cx="520" cy="86" rx="38" ry="16" />
        <ellipse cx="556" cy="92" rx="26" ry="12" />
      </g>
      {/* 地面 */}
      <path d="M 0 300 Q 200 260 400 300 T 720 300 V 480 H 0 Z" fill="url(#tt-meadow)" />
      {/* 木 */}
      <g transform="translate(600 180)">
        <rect x="-14" y="80" width="28" height="120" rx="8" fill="var(--color-badge)" />
        <circle cx="0" cy="20" r="58" fill="var(--color-rainbow-green)" />
        <circle cx="-34" cy="48" r="36" fill="var(--color-meadow-deep)" />
        <circle cx="36" cy="48" r="36" fill="var(--color-meadow-deep)" />
      </g>
    </g>
  ),

  kitchen: () => (
    <g>
      <rect width="720" height="480" fill="url(#tt-wall)" />
      <rect y="360" width="720" height="120" fill="url(#tt-path)" />
      <rect y="360" width="720" height="12" fill="var(--color-path-deep)" />
      {/* カウンター */}
      <rect x="60" y="270" width="600" height="34" rx="10" fill="var(--color-badge)" />
      <rect x="70" y="300" width="580" height="60" fill="var(--color-surface-raised)" />
      {/* 窓 */}
      <g transform="translate(600 64)">
        <rect width="88" height="96" rx="9" fill="url(#tt-sky)" stroke="var(--color-path-deep)" strokeWidth="5" />
        <path d="M 44 0 V 96" stroke="var(--color-path-deep)" strokeWidth="4" />
      </g>
    </g>
  ),
};

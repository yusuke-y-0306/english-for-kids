import type { ReactElement } from "react";
import type {
  TouchTalkBackgroundId,
  TouchTalkShapeId,
} from "@/lib/books/touch-talk-shapes";

/**
 * タッチ＆トーク絵本の SVG 描画 — issue #155
 *
 * 「背景」と「形（オブジェクト）」をコードで描く（挿絵ファイルは持たない）。
 * インライン SVG は CSP の nonce なしで安全で、外部画像の読み込みも起きない。
 *
 * 形はすべて原点中心（約 100 単位）に描き、呼び出し側が translate / scale する。
 * 色は globals.css の @theme トークンだけを使う（生の hex を書かない）。
 */

const INK = "var(--color-ink)";

type Art = () => ReactElement;

export const TOUCH_TALK_SHAPE_ART: Record<TouchTalkShapeId, Art> = {
  buddy: () => (
    <g>
      <ellipse cx="0" cy="42" rx="30" ry="8" fill={INK} opacity="0.10" />
      <circle cx="-13" cy="-12" r="9" fill="var(--color-bear)" stroke={INK} strokeWidth="3" />
      <circle cx="13" cy="-12" r="9" fill="var(--color-bear)" stroke={INK} strokeWidth="3" />
      <circle cx="-13" cy="-12" r="3.5" fill="var(--color-muzzle)" />
      <circle cx="13" cy="-12" r="3.5" fill="var(--color-muzzle)" />
      <circle cx="0" cy="0" r="23" fill="var(--color-bear)" stroke={INK} strokeWidth="3" />
      <circle cx="0" cy="4" r="8" fill="var(--color-muzzle)" />
      <circle cx="-6" cy="2" r="2.2" fill={INK} />
      <circle cx="6" cy="2" r="2.2" fill={INK} />
      <path d="M -4 8 Q 0 11 4 8" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <rect x="-19" y="20" width="38" height="24" rx="12" fill="var(--color-bear)" stroke={INK} strokeWidth="3" />
    </g>
  ),

  mom: () => (
    <g>
      <ellipse cx="0" cy="42" rx="30" ry="8" fill={INK} opacity="0.10" />
      <circle cx="0" cy="-6" r="20" fill="var(--color-muzzle)" stroke={INK} strokeWidth="3" />
      <path d="M -20 -14 Q 0 -34 20 -14 Q 0 -24 -20 -14 Z" fill="var(--color-bunny)" stroke={INK} strokeWidth="3" />
      <circle cx="-7" cy="-7" r="2.4" fill={INK} />
      <circle cx="7" cy="-7" r="2.4" fill={INK} />
      <path d="M -4 -1 Q 0 3 4 -1" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M -18 18 L 18 18 L 24 42 L -24 42 Z" fill="var(--color-primary)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </g>
  ),

  shopkeeper: () => (
    <g>
      <ellipse cx="0" cy="42" rx="30" ry="8" fill={INK} opacity="0.10" />
      <circle cx="0" cy="-6" r="18" fill="var(--color-muzzle)" stroke={INK} strokeWidth="3" />
      <rect x="-16" y="-22" width="32" height="9" rx="4.5" fill="var(--color-secondary)" stroke={INK} strokeWidth="2.5" />
      <circle cx="-6" cy="-7" r="2.2" fill={INK} />
      <circle cx="6" cy="-7" r="2.2" fill={INK} />
      <path d="M -4 0 Q 0 3 4 0" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M -16 12 L 16 12 L 20 42 L -20 42 Z" fill="var(--color-secondary)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="-12" y="16" width="24" height="16" rx="4" fill="var(--color-surface-raised)" stroke={INK} strokeWidth="2.5" />
    </g>
  ),

  door: () => (
    <g>
      <ellipse cx="0" cy="42" rx="28" ry="8" fill={INK} opacity="0.10" />
      <rect x="-26" y="-34" width="52" height="70" rx="6" fill="var(--color-path-deep)" stroke={INK} strokeWidth="3" />
      <rect x="-18" y="-20" width="36" height="24" rx="3" fill="var(--color-surface-raised)" stroke={INK} strokeWidth="2.5" />
      <circle cx="14" cy="4" r="3.5" fill="var(--color-rainbow-yellow)" stroke={INK} strokeWidth="2" />
    </g>
  ),

  sign: () => (
    <g>
      <ellipse cx="0" cy="42" rx="26" ry="8" fill={INK} opacity="0.10" />
      <rect x="-3" y="-6" width="6" height="46" fill="var(--color-path-deep)" stroke={INK} strokeWidth="2.5" />
      <rect x="-30" y="-30" width="60" height="30" rx="8" fill="var(--color-primary)" stroke={INK} strokeWidth="3" />
      <path d="M -8 -20 L 0 -26 L 8 -20 L 0 -12 Z" fill="var(--color-rainbow-yellow)" stroke={INK} strokeWidth="2" />
    </g>
  ),

  milk: () => (
    <g>
      <ellipse cx="0" cy="40" rx="26" ry="8" fill={INK} opacity="0.10" />
      <rect x="-20" y="-14" width="40" height="50" rx="4" fill="var(--color-surface-raised)" stroke={INK} strokeWidth="3" />
      <path d="M -20 -14 L 0 -28 L 20 -14 Z" fill="var(--color-focus)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="-10" y="0" width="20" height="12" rx="2" fill="var(--color-focus)" stroke={INK} strokeWidth="2" />
    </g>
  ),

  bread: () => (
    <g>
      <ellipse cx="0" cy="40" rx="28" ry="8" fill={INK} opacity="0.10" />
      <rect x="-26" y="-16" width="52" height="30" rx="14" fill="var(--color-muzzle)" stroke={INK} strokeWidth="3" />
      <path d="M -16 -16 Q 0 -30 16 -16" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </g>
  ),

  apple: () => (
    <g>
      <ellipse cx="0" cy="40" rx="26" ry="8" fill={INK} opacity="0.10" />
      <circle cx="0" cy="-2" r="26" fill="var(--color-danger)" stroke={INK} strokeWidth="3" />
      <path d="M 0 -28 Q 4 -38 10 -40" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="12" cy="-38" rx="7" ry="4" fill="var(--color-success)" stroke={INK} strokeWidth="2" transform="rotate(20 12 -38)" />
    </g>
  ),

  banana: () => (
    <g>
      <ellipse cx="0" cy="40" rx="28" ry="8" fill={INK} opacity="0.10" />
      <path d="M -28 -8 Q -6 -30 24 -14 Q 4 -2 -28 -8 Z" fill="var(--color-rainbow-yellow)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M 24 -14 Q 30 -16 32 -10" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </g>
  ),

  egg: () => (
    <g>
      <ellipse cx="0" cy="40" rx="22" ry="8" fill={INK} opacity="0.10" />
      <ellipse cx="0" cy="-2" rx="20" ry="28" fill="var(--color-surface-raised)" stroke={INK} strokeWidth="3" />
    </g>
  ),

  coin: () => (
    <g>
      <ellipse cx="0" cy="40" rx="26" ry="8" fill={INK} opacity="0.10" />
      <circle cx="0" cy="0" r="26" fill="var(--color-rainbow-yellow)" stroke={INK} strokeWidth="3" />
      <circle cx="0" cy="0" r="17" fill="none" stroke={INK} strokeWidth="2.5" />
      <path d="M 0 -8 L 2.5 -2.5 L 8 0 L 2.5 2.5 L 0 8 L -2.5 2.5 L -8 0 L -2.5 -2.5 Z" fill={INK} />
    </g>
  ),

  bag: () => (
    <g>
      <ellipse cx="0" cy="40" rx="28" ry="8" fill={INK} opacity="0.10" />
      <path d="M -18 -8 Q 0 -22 18 -8" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M -24 -8 L 24 -8 L 18 34 L -18 34 Z" fill="var(--color-primary)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="-6" y="-2" width="12" height="14" rx="3" fill="var(--color-surface-raised)" stroke={INK} strokeWidth="2" />
    </g>
  ),

  bird: () => (
    <g>
      <ellipse cx="0" cy="40" rx="26" ry="8" fill={INK} opacity="0.10" />
      <circle cx="-2" cy="-2" r="20" fill="var(--color-focus)" stroke={INK} strokeWidth="3" />
      <path d="M 16 -12 L 30 -4 L 16 4 Z" fill="var(--color-rainbow-orange)" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="-8" cy="-8" r="3" fill={INK} />
      <path d="M -2 12 Q 4 22 12 16" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </g>
  ),

  house: () => (
    <g>
      <ellipse cx="0" cy="42" rx="34" ry="8" fill={INK} opacity="0.10" />
      <rect x="-30" y="-10" width="60" height="46" fill="var(--color-cream)" stroke={INK} strokeWidth="3" />
      <path d="M -36 -10 L 0 -34 L 36 -10 Z" fill="var(--color-danger)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="-10" y="4" width="20" height="32" rx="2" fill="var(--color-secondary)" stroke={INK} strokeWidth="2.5" />
    </g>
  ),
};

export const TOUCH_TALK_BACKGROUND_ART: Record<TouchTalkBackgroundId, Art> = {
  room: () => (
    <g>
      <rect x="0" y="0" width="720" height="320" fill="var(--color-cream)" />
      <rect x="0" y="320" width="720" height="160" fill="var(--color-path)" />
      <rect x="470" y="70" width="150" height="130" rx="12" fill="var(--color-sky-top)" stroke={INK} strokeWidth="4" />
      <path d="M 470 70 L 545 40 L 620 70" fill="none" stroke={INK} strokeWidth="4" />
    </g>
  ),

  street: () => (
    <g>
      <rect x="0" y="0" width="720" height="300" fill="var(--color-sky-top)" />
      <rect x="0" y="300" width="720" height="180" fill="var(--color-path)" />
      <circle cx="620" cy="90" r="40" fill="var(--color-rainbow-yellow)" />
      <rect x="0" y="300" width="720" height="14" fill="var(--color-path-deep)" />
    </g>
  ),

  shop: () => (
    <g>
      <rect x="0" y="0" width="720" height="480" fill="var(--color-surface-muted)" />
      <rect x="0" y="340" width="720" height="140" fill="var(--color-path)" />
      <rect x="40" y="40" width="640" height="40" rx="8" fill="var(--color-path-deep)" />
      <rect x="40" y="100" width="200" height="210" rx="10" fill="var(--color-surface-raised)" stroke={INK} strokeWidth="4" />
      <rect x="280" y="100" width="200" height="210" rx="10" fill="var(--color-surface-raised)" stroke={INK} strokeWidth="4" />
      <rect x="520" y="100" width="160" height="210" rx="10" fill="var(--color-surface-raised)" stroke={INK} strokeWidth="4" />
    </g>
  ),

  park: () => (
    <g>
      <rect x="0" y="0" width="720" height="280" fill="var(--color-sky-top)" />
      <rect x="0" y="280" width="720" height="200" fill="var(--color-meadow)" />
      <circle cx="120" cy="100" r="42" fill="var(--color-rainbow-yellow)" />
      <rect x="560" y="180" width="36" height="140" fill="var(--color-path-deep)" />
      <circle cx="578" cy="140" r="70" fill="var(--color-meadow-deep)" />
    </g>
  ),

  kitchen: () => (
    <g>
      <rect x="0" y="0" width="720" height="480" fill="var(--color-cream)" />
      <rect x="0" y="360" width="720" height="120" fill="var(--color-path)" />
      <rect x="60" y="260" width="600" height="40" rx="10" fill="var(--color-surface-raised)" stroke={INK} strokeWidth="4" />
      <rect x="600" y="60" width="70" height="150" rx="8" fill="var(--color-sky-top)" stroke={INK} strokeWidth="4" />
    </g>
  ),
};

import type { BuddyMood } from "./skin-types";

/**
 * バディ（クマ）と お客さん（ウサギ）— issue #177
 *
 * 画像は使わず SVG で描く（docs/ui-system.md の「Buddy & Friends」）。
 * 色は globals.css のトークンだけ。表情は 3 つ:
 *  - normal … ふつうの顔
 *  - happy  … 目を細めて にっこり
 *  - sad    … 「おしい」のやさしい顔（まゆが下がるだけで、泣き顔にはしない）
 */

export function Buddy({ mood, className = "" }: { mood: BuddyMood; className?: string }) {
  return (
    <svg
      viewBox="0 0 160 170"
      role="img"
      aria-label="バディのクマ"
      className={className}
      data-mood={mood}
    >
      {/* からだ */}
      <ellipse cx="80" cy="140" rx="46" ry="30" fill="var(--color-bear)" />
      <ellipse cx="80" cy="144" rx="28" ry="20" fill="var(--color-muzzle)" />
      {/* みみ */}
      <circle cx="38" cy="38" r="22" fill="var(--color-bear)" />
      <circle cx="122" cy="38" r="22" fill="var(--color-bear)" />
      <circle cx="38" cy="38" r="11" fill="var(--color-muzzle)" />
      <circle cx="122" cy="38" r="11" fill="var(--color-muzzle)" />
      {/* あたま */}
      <ellipse cx="80" cy="82" rx="58" ry="52" fill="var(--color-bear)" />
      <ellipse cx="80" cy="98" rx="30" ry="22" fill="var(--color-muzzle)" />
      {/* ほっぺ */}
      <ellipse cx="42" cy="98" rx="11" ry="7" fill="var(--color-blush)" opacity="0.85" />
      <ellipse cx="118" cy="98" rx="11" ry="7" fill="var(--color-blush)" opacity="0.85" />
      {/* め */}
      {mood === "happy" ? (
        <g fill="none" stroke="var(--color-ink)" strokeWidth="5" strokeLinecap="round">
          <path d="M52 74q10-12 20 0" />
          <path d="M88 74q10-12 20 0" />
        </g>
      ) : (
        <g fill="var(--color-ink)">
          <ellipse cx="62" cy="74" rx="7" ry="9" />
          <ellipse cx="98" cy="74" rx="7" ry="9" />
          <circle cx="64.5" cy="70.5" r="2.6" fill="#fff" />
          <circle cx="100.5" cy="70.5" r="2.6" fill="#fff" />
        </g>
      )}
      {mood === "sad" && (
        <g fill="none" stroke="var(--color-ink)" strokeWidth="4" strokeLinecap="round">
          <path d="M50 63l20-6" />
          <path d="M110 63l-20-6" />
        </g>
      )}
      {/* はな・くち */}
      <ellipse cx="80" cy="90" rx="9" ry="6.5" fill="var(--color-ink)" />
      {mood === "happy" && (
        <path
          d="M64 102q16 16 32 0Z"
          fill="var(--color-blush)"
          stroke="var(--color-ink)"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}
      {mood === "normal" && (
        <path
          d="M68 102q12 9 24 0"
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      )}
      {mood === "sad" && <ellipse cx="80" cy="106" rx="6" ry="5" fill="var(--color-ink)" />}
    </svg>
  );
}

export function CustomerBunny({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 170" role="img" aria-label="お客さんのウサギ" className={className}>
      {/* みみ */}
      <ellipse cx="50" cy="36" rx="15" ry="36" fill="var(--color-bunny)" stroke="var(--color-bunny-shadow)" strokeWidth="3" />
      <ellipse cx="90" cy="36" rx="15" ry="36" fill="var(--color-bunny)" stroke="var(--color-bunny-shadow)" strokeWidth="3" />
      <ellipse cx="50" cy="38" rx="7" ry="24" fill="var(--color-blush)" opacity="0.8" />
      <ellipse cx="90" cy="38" rx="7" ry="24" fill="var(--color-blush)" opacity="0.8" />
      {/* からだ */}
      <ellipse cx="70" cy="146" rx="40" ry="26" fill="var(--color-bunny)" stroke="var(--color-bunny-shadow)" strokeWidth="3" />
      {/* あたま */}
      <ellipse cx="70" cy="98" rx="46" ry="42" fill="var(--color-bunny)" stroke="var(--color-bunny-shadow)" strokeWidth="3" />
      <ellipse cx="38" cy="108" rx="9" ry="6" fill="var(--color-blush)" opacity="0.85" />
      <ellipse cx="102" cy="108" rx="9" ry="6" fill="var(--color-blush)" opacity="0.85" />
      <ellipse cx="54" cy="92" rx="5.5" ry="7.5" fill="var(--color-ink)" />
      <ellipse cx="86" cy="92" rx="5.5" ry="7.5" fill="var(--color-ink)" />
      <circle cx="56" cy="89" r="2" fill="#fff" />
      <circle cx="88" cy="89" r="2" fill="#fff" />
      <path d="M64 106q6 6 12 0" fill="none" stroke="var(--color-ink)" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="70" cy="102" rx="4" ry="3" fill="var(--color-blush)" />
    </svg>
  );
}

/**
 * サイト内の行き先 (#163)。
 *
 * iPad 縦 (768px) のヘッダーに全部は入らない。`compact` の 3 つだけ常に出し、
 * 残りは iPad 横向き (1024px〜) で出す。iPhone と iPad 縦では
 * `MobileMenu` から全部に届く。
 */
export type NavItem = {
  href: string;
  label: string;
  /** iPad 縦でもヘッダーに出す (入りきる 3 つだけ) */
  compact?: boolean;
};

export const PRIMARY_NAV: readonly NavItem[] = [
  { href: "/flashcards", label: "カード", compact: true },
  { href: "/chants", label: "チャンツ" },
  { href: "/books", label: "えほん", compact: true },
  { href: "/build", label: "ぶんを つくる" },
  { href: "/pronunciation", label: "発音" },
  { href: "/quiz", label: "クイズ", compact: true },
];

/** iPhone / iPad 縦のメニューにだけ出す行き先 */
export const SECONDARY_NAV: readonly NavItem[] = [
  { href: "/zukan", label: "ずかん" },
  { href: "/progress", label: "きろく" },
];

export const ALL_NAV: readonly NavItem[] = [...PRIMARY_NAV, ...SECONDARY_NAV];

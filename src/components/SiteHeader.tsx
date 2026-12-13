import Link from "next/link";
import MobileMenu from "@/components/MobileMenu";
import { PRIMARY_NAV } from "@/components/SiteNav";
import UserChip from "@/components/UserChip";
import { LinkButton } from "@/components/ui";
import { cn } from "@/components/ui/cn";

/**
 * SiteHeader — ロゴ(s)・サイト名・ナビゲーション。
 *
 * 基準は iPad 縦 (#163)。ヘッダーの高さとロゴは iPad で持って見える大きさにし、
 * iPhone (< 768px) ではナビを `MobileMenu` に畳む。
 */
export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 w-full">
      <div className="border-b-2 border-white/70 bg-cream/80 backdrop-blur-md">
        <div className="app-shell flex items-center gap-3 py-3">
          <Link href="/" className="group flex items-center gap-3">
            <LogoMark className="h-11 w-11 shrink-0 drop-shadow-[0_3px_0_rgba(138,90,59,0.18)] ipad:h-12 ipad:w-12" />
            <span className="flex flex-col leading-none">
              <span className="text-[1.35rem] font-extrabold tracking-tight text-ink ipad:text-[1.6rem]">
                こども英語<span className="text-forest">ひろば</span>
              </span>
              <span className="mt-1 font-display text-[0.58rem] font-semibold uppercase tracking-[0.28em] text-ink-soft max-ipad:hidden">
                Kodomo Eigo Hiroba
              </span>
            </span>
          </Link>

          <UserChip />

          <nav className="ml-auto hidden items-center gap-1 ipad:flex" aria-label="メインメニュー">
            {PRIMARY_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "min-h-11 items-center rounded-full px-4 py-2 text-kid-label font-extrabold text-ink-muted transition hover:bg-white hover:text-ink ipad-l:px-5",
                  item.compact ? "inline-flex" : "hidden ipad-l:inline-flex",
                )}
              >
                {item.label}
              </Link>
            ))}
            <LinkButton href="/#menu" size="md" className="ml-1">
              あそぶ
            </LinkButton>
          </nav>

          <div className="ml-auto">
            <MobileMenu />
          </div>
        </div>
      </div>
    </header>
  );
}

function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#ffd93d" />
      <circle cx="32" cy="32" r="30" fill="none" stroke="#e8b520" strokeWidth="3" />
      <path
        d="M12 22h18q4 0 4 4v20q0-4-4-4H12Z"
        fill="#fff8ec"
        stroke="#c98b5e"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M52 22H34q-4 0-4 4v20q0-4 4-4h18Z"
        fill="#fff8ec"
        stroke="#c98b5e"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <text
        x="32"
        y="42"
        textAnchor="middle"
        fontFamily="var(--font-fredoka), sans-serif"
        fontSize="20"
        fontWeight="700"
        fill="#ff6b6b"
      >
        A
      </text>
    </svg>
  );
}

import Link from "next/link";
import AppLink from "@/components/AppLink";
import MobileMenu from "@/components/MobileMenu";
import { PRIMARY_NAV } from "@/components/SiteNav";
import UserChip from "@/components/UserChip";
import { LinkButton } from "@/components/ui";
import { cn } from "@/components/ui/cn";

/**
 * SiteHeader — ロゴ(s)・サイト名・ナビゲーション。
 *
 * 基準は iPad **横** (#163)。1024px 以上では 6 つとも並べ、iPad 縦
 * (768〜1023px) では主要 3 つ + メニュー、iPhone (< 768px) ではメニューだけ。
 */
export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 w-full">
      <div className="border-b-2 border-white/70 bg-cream/80 backdrop-blur-md">
        <div className="app-shell app-shell--bar flex items-center gap-3 py-3">
          <Link href="/" className="group flex shrink-0 items-center gap-3">
            <LogoMark className="h-11 w-11 shrink-0 drop-shadow-[0_3px_0_rgba(138,90,59,0.18)] ipad:h-12 ipad:w-12" />
            {/* iPhone ではロゴの絵だけ。名前まで出すとメニューボタンが押し出される */}
            <span className="flex flex-col leading-none max-ipad:hidden">
              <span className="text-[1.35rem] font-extrabold tracking-tight whitespace-nowrap text-ink ipad:text-[1.55rem] min-[75rem]:text-[1.6rem]">
                こども英語<span className="text-forest">ひろば</span>
              </span>
              <span className="mt-1 font-display text-[0.58rem] font-semibold tracking-[0.28em] whitespace-nowrap uppercase text-ink-soft max-ipad:hidden">
                Kodomo Eigo Hiroba
              </span>
            </span>
          </Link>

          <UserChip />

          <nav className="ml-auto flex items-center gap-1 max-ipad:hidden" aria-label="メインメニュー">
            {PRIMARY_NAV.map((item) => (
              <AppLink
                key={item.href}
                href={item.href}
                className={cn(
                  "min-h-11 items-center rounded-full px-2.5 py-2 text-kid-label font-extrabold whitespace-nowrap text-ink-muted transition hover:bg-white hover:text-ink min-[75rem]:px-4",
                  item.compact ? "inline-flex" : "inline-flex max-ipad-l:hidden",
                )}
              >
                {item.label}
              </AppLink>
            ))}
            <LinkButton href="/#menu" size="md" className="ml-1 shrink-0 whitespace-nowrap">
              あそぶ
            </LinkButton>
          </nav>

          <div className="ml-auto shrink-0">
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

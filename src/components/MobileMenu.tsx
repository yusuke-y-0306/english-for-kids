"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import AppLink from "@/components/AppLink";
import { ALL_NAV } from "@/components/SiteNav";

/**
 * iPhone 用のメニュー (#163)。
 *
 * iPad 横 (1024px 以上) ではヘッダーに 6 つとも並ぶので要らない。iPad 縦と
 * iPhone では入りきらないので、**48px 以上のタップ領域** を確保したシートを開く。
 * 画面遷移・Escape・背景タップで閉じる。
 */
export default function MobileMenu() {
  const pathname = usePathname();
  /*
   * 「どのページで開いたか」を持つと、遷移した瞬間に `open` が false に戻る。
   * effect で閉じるより素直で、戻る/進むでも勝手に閉じる。
   */
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  const setOpen = (value: boolean) => setOpenedOn(value ? pathname : null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenedOn(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="relative ipad-l:hidden">
      <button
        type="button"
        aria-label={open ? "メニューを とじる" : "メニューを ひらく"}
        aria-expanded={open}
        aria-controls="site-mobile-menu"
        data-testid="mobile-menu-button"
        onClick={() => setOpen(!open)}
        className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-secondary/25 bg-surface-raised text-secondary shadow-button transition active:translate-y-0.5"
      >
        <MenuIcon open={open} />
      </button>

      {open && (
        <>
          {/* 背景。押したら閉じる (シートの外側) */}
          <button
            type="button"
            aria-label="メニューを とじる"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-30 cursor-default bg-ink/20"
          />
          <nav
            id="site-mobile-menu"
            data-testid="mobile-menu"
            className="absolute right-0 top-full z-40 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-card border-4 border-white bg-surface p-3 shadow-float"
          >
            <ul className="grid grid-cols-2 gap-2">
              {ALL_NAV.map((item) => (
                <li key={item.href}>
                  <AppLink
                    href={item.href}
                    className="flex min-h-14 items-center justify-center rounded-2xl bg-surface-muted px-2 text-center text-kid-label font-extrabold text-ink transition active:translate-y-0.5"
                  >
                    {item.label}
                  </AppLink>
                </li>
              ))}
            </ul>
          </nav>
        </>
      )}
    </div>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none">
      {open ? (
        <path
          d="M6 6l12 12M18 6L6 18"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M4 7h16M4 12h16M4 17h16"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

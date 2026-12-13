import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

/**
 * PageContainer — 画面の共通ガワ (#163)。
 *
 * 端末の基準は **iPad 縦 (768×1024)**。幅と左右の余白は `globals.css` の
 * `.app-shell` が持っているので、ページ側で `px-4 sm:px-6` を書かない。
 * iPhone (< 768px) では同じ幅のまま余白だけ詰まり、セーフエリアも避ける。
 *
 * - `wide`     … ホーム・一覧 (864px)
 * - `practice` … 学習の1カラム (704px)
 * - `narrow`   … 読み物・ログイン (544px)
 */
export type PageWidth = "narrow" | "practice" | "wide";

const WIDTH_CLASS: Record<PageWidth, string> = {
  narrow: "app-shell app-shell--narrow",
  practice: "app-shell app-shell--practice",
  wide: "app-shell",
};

type Tag = "div" | "main" | "section" | "footer" | "header" | "nav";

type Props = {
  as?: Tag;
  width?: PageWidth;
  className?: string;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, "children">;

export function PageContainer({
  as = "div",
  width = "wide",
  className,
  children,
  ...rest
}: Props) {
  const Tag = as;
  return (
    <Tag className={cn(WIDTH_CLASS[width], className)} {...rest}>
      {children}
    </Tag>
  );
}

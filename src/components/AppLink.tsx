import Link from "next/link";
import type { ComponentProps } from "react";
import { needsFullNavigation } from "@/lib/security/navigation";

type LinkProps = ComponentProps<typeof Link>;

/**
 * アプリ内リンク。CSP の都合で full reload が要るページだけ `<a>` にする。
 * 理由は `lib/security/navigation.ts` を参照 (#2)。
 */
export default function AppLink({ href, prefetch, replace, scroll, ...rest }: LinkProps) {
  if (typeof href === "string" && needsFullNavigation(href)) {
    // Link 固有の props は (<a> には渡さないため) 上で外している
    void prefetch;
    void replace;
    void scroll;
    return <a href={href} {...(rest as ComponentProps<"a">)} />;
  }
  return <Link href={href} prefetch={prefetch} replace={replace} scroll={scroll} {...rest} />;
}

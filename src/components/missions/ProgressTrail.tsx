import { cn } from "@/components/ui/cn";
import { FlagIcon } from "./icons";

/**
 * 進み具合（1 → 2 → 3 → 4 → ゴール旗）— issue #177
 *
 * 画面の同じ場所に出し続けて、「あと どれくらい」を見せる。
 * `current` は 1 始まり。終わったら `done` で旗まで全部ひらく。
 */
export function ProgressTrail({
  total,
  current,
  done = false,
}: {
  total: number;
  current: number;
  done?: boolean;
}) {
  return (
    <ol
      aria-label={`${current} もんめ（ぜんぶで ${total} もん）`}
      className="flex items-center gap-1 rounded-full border-4 border-white bg-white/90 px-2.5 py-1 landscape:gap-1.5 landscape:px-3 landscape:py-1.5 shadow-card"
    >
      {Array.from({ length: total }, (_, index) => {
        const number = index + 1;
        const passed = done || number < current;
        const active = !done && number === current;
        return (
          <li key={number} className="flex items-center gap-1.5">
            <span
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm font-extrabold landscape:h-8 landscape:w-8",
                passed && "border-rainbow-orange bg-rainbow-orange text-white",
                active && "border-primary bg-white text-primary-ink ring-4 ring-rainbow-yellow",
                !passed && !active && "border-path-deep bg-path text-ink-soft",
              )}
            >
              {number}
            </span>
            <span aria-hidden className="h-1 w-3 rounded-full bg-path-deep" />
          </li>
        );
      })}
      <FlagIcon className="h-8 w-8" />
    </ol>
  );
}

import { cn } from "@/lib/utils";

type MemoraLogoProps = {
  size?: "sm" | "md";
  /** Hide the mark image; keep the wordmark only. */
  showMark?: boolean;
  /** `responsive` hides the wordmark below `md` (compact navbar). */
  showWordmark?: boolean | "responsive";
  className?: string;
};

export function MemoraLogo({
  size = "md",
  showMark = true,
  showWordmark = true,
  className,
}: MemoraLogoProps) {
  const wordmarkVisible =
    showWordmark === true
      ? "inline-flex"
      : showWordmark === "responsive"
        ? "hidden md:inline-flex"
        : "hidden";

  const wordmarkShown = showWordmark !== false;

  return (
    <span
      className={cn(
        "memora-logo group/logo inline-flex items-center gap-1.5 leading-none",
        className,
      )}
    >
      {showMark ? (
        <span
          className={cn(
            "inline-flex shrink-0 items-center justify-center rounded-full border border-ring-accent/45 font-serif font-semibold text-ring-accent",
            size === "sm" ? "size-7 text-base" : "size-9 text-xl",
          )}
          aria-label={wordmarkShown ? undefined : "Memora"}
          aria-hidden={wordmarkShown}
        >
          M
        </span>
      ) : null}
      <span
        className={cn("inline-flex items-center leading-none", wordmarkVisible)}
      >
        <span
          className={cn(
            "font-serif leading-none text-ring-accent",
            size === "sm"
              ? "text-[1rem] font-medium tracking-[0.06em]"
              : "text-[1.15rem] font-semibold tracking-[0.08em] sm:text-[1.22rem]",
          )}
        >
          Memora
        </span>
      </span>
    </span>
  );
}

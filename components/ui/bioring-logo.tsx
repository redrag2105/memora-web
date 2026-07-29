import { LocalImage } from "@/components/ui/local-image";
import { cn } from "@/lib/utils";

type BioringLogoProps = {
  size?: "sm" | "md";
  /** Hide the mark image; keep the wordmark only. */
  showMark?: boolean;
  /** `responsive` hides the wordmark below `md` (compact navbar). */
  showWordmark?: boolean | "responsive";
  className?: string;
};

const LOGO_SRC = "/image/logo.png";

export function BioringLogo({
  size = "md",
  showMark = true,
  showWordmark = true,
  className,
}: BioringLogoProps) {
  const wordmarkVisible =
    showWordmark === true
      ? "inline-flex"
      : showWordmark === "responsive"
        ? "hidden md:inline-flex"
        : "hidden";

  const markPx = size === "sm" ? 28 : 36;
  const wordmarkShown = showWordmark !== false;

  return (
    <span
      className={cn(
        "bioring-logo group/logo inline-flex items-center gap-1.5 leading-none",
        className,
      )}
    >
      {showMark ? (
        <span
          className={cn(
            "relative inline-flex shrink-0 items-center justify-center overflow-hidden",
            size === "sm" ? "size-7" : "size-9",
          )}
        >
          <LocalImage
            src={LOGO_SRC}
            alt={wordmarkShown ? "" : "BioRing"}
            fill
            sizes={`${markPx}px`}
            className="pointer-events-none object-contain object-center"
            aria-hidden={wordmarkShown}
            priority
          />
        </span>
      ) : null}
      <span
        className={cn(
          "inline-flex items-center leading-none",
          wordmarkVisible,
        )}
      >
        <span
          className={cn(
            "font-serif text-ring-accent leading-none",
            size === "sm"
              ? "text-[1rem] font-medium tracking-[0.06em]"
              : "text-[1.15rem] font-semibold tracking-[0.08em] sm:text-[1.22rem]",
          )}
        >
          BioRing
        </span>
      </span>
    </span>
  );
}

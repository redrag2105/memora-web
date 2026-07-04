import { cn } from "@/lib/utils";

type BioringLogoProps = {
  size?: "sm" | "md";
  /** `responsive` hides the wordmark below `md` (compact navbar). */
  showWordmark?: boolean | "responsive";
  className?: string;
};

function BioringLogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("bioring-logo-mark shrink-0 text-ring-accent", className)}
      aria-hidden
    >
      <circle
        cx="18"
        cy="18"
        r="13.25"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeDasharray="70 14"
        transform="rotate(-68 18 18)"
      />
      <circle
        cx="18"
        cy="18"
        r="9.25"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeLinecap="round"
        strokeDasharray="46 10"
        opacity="0.5"
        transform="rotate(-68 18 18)"
      />
      <path
        d="M18 11.25c4.56 0 8.25 3.4 8.25 7.58 0 2.1-1.02 3.96-2.58 5.17"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinecap="round"
        opacity="0.65"
      />
      <path
        d="M18 14.25c2.7 0 4.88 2.02 4.88 4.5 0 1.15-.55 2.17-1.4 2.82"
        stroke="currentColor"
        strokeWidth="0.65"
        strokeLinecap="round"
        opacity="0.45"
      />
      <circle cx="18" cy="18" r="2.1" fill="currentColor" />
      <circle cx="18" cy="18" r="0.85" fill="var(--color-ring-secondary, #0a1519)" opacity="0.85" />
    </svg>
  );
}

export function BioringLogo({
  size = "md",
  showWordmark = true,
  className,
}: BioringLogoProps) {
  const markSize = size === "sm" ? "h-7 w-7" : "h-8 w-8 sm:h-9 sm:w-9";
  const wordmarkVisible =
    showWordmark === true
      ? "inline-flex"
      : showWordmark === "responsive"
        ? "hidden md:inline-flex"
        : "hidden";

  return (
    <span
      className={cn(
        "bioring-logo group/logo inline-flex items-center gap-2.5 transition-opacity duration-300",
        className,
      )}
    >
      <span className="relative flex shrink-0 items-center justify-center transition-transform duration-500 group-hover/logo:scale-[1.04]">
        <span
          className="absolute inset-0 rounded-full bg-ring-accent/15 blur-md"
          aria-hidden
        />
        <BioringLogoMark className={cn("relative", markSize)} />
      </span>

      <span
        className={cn(
          "flex-col items-start leading-none",
          wordmarkVisible,
          size === "sm" ? "gap-0" : "gap-0.5",
        )}
      >
        <span
          className={cn(
            "font-serif font-light tracking-[0.32em] text-txt-inverse uppercase",
            size === "sm" ? "text-[0.62rem]" : "text-[0.68rem] sm:text-[0.72rem]",
          )}
        >
          Bio
        </span>
        <span
          className={cn(
            "font-serif font-semibold tracking-[0.14em] text-ring-accent",
            size === "sm" ? "text-[0.95rem] -mt-0.5" : "text-[1.05rem] sm:text-[1.12rem] -mt-0.5",
          )}
        >
          Ring
        </span>
      </span>
    </span>
  );
}

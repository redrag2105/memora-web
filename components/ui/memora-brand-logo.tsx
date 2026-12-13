import { cn } from "@/lib/utils";
import styles from "./memora-brand-logo.module.css";

type MemoraBrandLogoProps = {
  variant?: "metallic" | "gold" | "porcelain" | "ocean";
  layout?: "stacked" | "horizontal" | "symbol" | "wordmark";
  size?: "sm" | "md" | "lg";
  decorative?: boolean;
  className?: string;
};

export function MemoraBrandLogo({ variant = "porcelain", layout = "horizontal", size = "md", decorative = false, className }: MemoraBrandLogoProps) {
  return (
    <span className={cn(styles.logo, className)} data-brand-tone={variant} data-brand-layout={layout} data-brand-size={size}
      role={decorative ? undefined : "img"} aria-label={decorative ? undefined : "Memora"} aria-hidden={decorative || undefined}>
      {layout === "stacked" && <span className={styles.stacked} />}
      {(layout === "symbol" || layout === "horizontal") && <span className={styles.symbol} data-brand-symbol />}
      {(layout === "wordmark" || layout === "horizontal") && <span className={styles.wordmark} data-brand-wordmark />}
    </span>
  );
}

import { cn } from "@/lib/utils";
import styles from "./skeleton.module.css";

export function Skeleton({ className, tone }: { className?: string; tone?: "inverse" }) {
  return <span data-skeleton data-tone={tone} aria-hidden className={cn(styles.shape, "rounded-sm", className)} />;
}

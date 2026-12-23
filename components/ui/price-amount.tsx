import { formatVND } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import styles from "./price-amount.module.css";

type Amount = { amount: number | null; formatted?: never } | { formatted: string; amount?: never };

export function PriceAmount({ amount, formatted, variant = "inline", compactCurrency, fallback = "Unavailable", className }: Amount & {
  variant?: "display" | "total" | "deposit" | "inline" | "original" | "discount";
  compactCurrency?: boolean;
  fallback?: string;
  className?: string;
}) {
  const value = formatted ?? (amount === null || amount === undefined ? fallback : `${amount < 0 ? "−" : ""}${formatVND(amount)}`);
  const Tag = variant === "original" ? "s" : "span";
  return <Tag className={cn(styles.amount, styles[variant], className)}>
    {compactCurrency && value.endsWith("₫") ? <>{value.slice(0, -1).trimEnd()} <small>₫</small></> : value}
  </Tag>;
}

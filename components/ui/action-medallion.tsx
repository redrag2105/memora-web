import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export function ActionMedallion({ icon: Icon, tone = "navy", className }: {
  icon: LucideIcon;
  tone?: "navy" | "champagne" | "soft";
  className?: string;
}) {
  return <span aria-hidden="true" className={cn("grid size-9 shrink-0 place-items-center rounded-full [&>svg]:transition-transform [&>svg]:duration-200 [&>svg]:ease-(--luminous-ease) motion-reduce:[&>svg]:transition-none",
    tone === "champagne" ? "bg-(--luminous-solid-gold) text-(--luminous-midnight)" : tone === "soft"
      ? "bg-ring-primary/8 text-(--luminous-ocean)" : "bg-(--luminous-ocean) text-(--luminous-porcelain)", className)}>
    <Icon size={16} />
  </span>;
}

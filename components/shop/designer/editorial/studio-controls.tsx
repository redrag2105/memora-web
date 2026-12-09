import { Check } from "lucide-react";
import type { ReactNode } from "react";

export const studioPill = "inline-flex min-h-11 items-center justify-center rounded-full border border-ring-primary/20 bg-white/35 px-3 text-sm transition-colors duration-150 enabled:hover:border-ring-primary/50 enabled:hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:opacity-40 aria-pressed:border-ring-primary aria-pressed:bg-ring-primary aria-pressed:text-ring-background aria-pressed:enabled:hover:bg-ring-secondary motion-reduce:transition-none";

export function StudioOption({ selected, disabled, onSelect, children }: {
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return <button type="button" aria-pressed={selected} disabled={disabled} onClick={onSelect}
    className="flex min-h-13 w-full items-center gap-3 border-b border-ring-primary/15 px-2 py-2.5 text-left text-sm transition-colors enabled:hover:bg-ring-primary/5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring-primary aria-pressed:bg-ring-primary/5 aria-pressed:font-semibold disabled:opacity-55 motion-reduce:transition-none">
    <span className="flex min-w-0 flex-1 items-center gap-3">{children}</span>
    <span aria-hidden className="size-4 shrink-0">{selected && <Check size={16} />}</span>
  </button>;
}

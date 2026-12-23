import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { customerUi } from "@/lib/ui/memora-tw";

export function GuestCartTransfer({ count, children }: { count: number; children: ReactNode }) {
  return <details className={customerUi.panel}>
    <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-semibold">
      {count} {count === 1 ? "ring" : "rings"} saved as a guest <ChevronDown aria-hidden size={16} />
    </summary>
    {children}
  </details>;
}

import type { ReactNode } from "react";
import type { PublicRingPackage } from "@/lib/catalog/public-catalog";

type PublishedEngravingSlotProps = {
  selected?: PublicRingPackage;
  service: Exclude<PublicRingPackage, "NONE">;
  children: ReactNode;
};

/** Current contracts allow legacy service information and illustrative samples in this slot. */
export function PublishedEngravingSlot({ selected, service, children }: PublishedEngravingSlotProps) {
  return selected === service ? children : null;
}

import type { Metadata } from "next";
import { StudioGate } from "@/components/shop/designer/studio-gate/studio-gate";

export const metadata: Metadata = {
  title: "Design Studio — Memora",
  description: "Personalize a MEMORA ring or begin an original design.",
};

export default function DesignEntryPage() {
  return <StudioGate />;
}

import type { Metadata } from "next";
import { SizeGuidePage } from "@/components/sizing/size-guide-page";

export const metadata: Metadata = {
  title: "Ring Size Guide | BioRing",
  description:
    "Measure your ring size with diameter or circumference, then match it to BioRing’s atelier size chart.",
};

export default function SizingPage() {
  return <SizeGuidePage />;
}

import type { Metadata } from "next";
import { LuminousHome } from "@/components/showcase/luminous-home";

export const metadata: Metadata = {
  title: "Memora — Memory into matter",
  description: "Discover personalized rings that give a fingerprint, a voice, or a moment a form you can wear.",
};

export default function HomePage() {
  return <LuminousHome />;
}

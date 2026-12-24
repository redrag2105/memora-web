import Image from "next/image";
import { artisanMaterialLook } from "@/lib/catalog/artisan-options";
import { inferMetalOption } from "@/lib/catalog/ring-model-options";
import { Check } from "lucide-react";
import type { StudioRing } from "@/lib/catalog/studio-retail";

export function PresetMaterialSwatch({ name, code }: { name: string; code?: StudioRing["variants"][number]["materialCode"] }) {
  const metal = artisanMaterialLook(code)?.[0] ?? inferMetalOption(name).split("-")[0];
  const shade = metal === "platinum" ? "white" : metal;
  return <i aria-hidden data-material={code} className="relative">
    <Image src={`/showcase/atelier/metal-${shade}.webp`} alt="" width={40} height={40} sizes="40px"
      className="size-full rounded-full object-cover" />
    <Check size={13} />
  </i>;
}

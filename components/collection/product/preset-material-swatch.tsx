import Image from "next/image";
import { artisanMaterialLook } from "@/lib/catalog/artisan-options";
import { inferMetalOption } from "@/lib/catalog/ring-model-options";
import type { StudioRing } from "@/lib/catalog/studio-retail";

export function PresetMaterialSwatch({ name, code }: { name: string; code?: StudioRing["variants"][number]["materialCode"] }) {
  const metal = artisanMaterialLook(code)?.[0] ?? inferMetalOption(name).split("-")[0];
  const shade = metal === "platinum" ? "white" : metal;
  return <i aria-hidden data-material={code} className="relative">
    <Image src={`/showcase/atelier/metal-${shade}.webp`} alt="" width={44} height={44} sizes="44px"
      className="size-full rounded-full object-cover" />
  </i>;
}

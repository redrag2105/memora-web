"use client";

import Image from "next/image";
import { HERO_BACKGROUND_URL } from "../hero-config";

export function HeroBackgroundVideo() {
  return (
    <div className="absolute inset-0 bg-[#0a181c]">
      <Image
        src={HERO_BACKGROUND_URL}
        alt=""
        fill
        priority
        quality={85}
        className="object-contain object-center"
        sizes="100vw"
      />
    </div>
  );
}

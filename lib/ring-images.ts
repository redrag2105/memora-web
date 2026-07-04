/** Local BioRing product photography — public/image */
export const RING_IMAGES = {
  goldVelvet: "/image/ring-gold-velvet.png",
  silverSlate: "/image/ring-silver-slate.png",
  silverLavender: "/image/ring-silver-lavender.png",
  silverPedestal: "/image/ring-silver-pedestal.png",
  roseGold: "/image/ring-rose-gold.png",
} as const;

export const RING_HERO_IMAGE = RING_IMAGES.goldVelvet;

export const RING_COLLECTION_IMAGES = [
  RING_IMAGES.goldVelvet,
  RING_IMAGES.silverSlate,
  RING_IMAGES.silverLavender,
  RING_IMAGES.roseGold,
] as const;

/** Three memories section — voice · fingerprint · NFC */
export const MEMORY_PILLAR_IMAGES = {
  voice: RING_IMAGES.goldVelvet,
  touch: RING_IMAGES.silverSlate,
  pulse: RING_IMAGES.silverPedestal,
} as const;

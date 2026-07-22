export type CollectionSlide = {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  description: string;
  chapter: string;
  leftImage: string;
  productImage: string;
  leftObject: string;
  productObject: string;
  frameOffset: string;
  tone: string;
  accent: string;
};

export const collectionSlides: CollectionSlide[] = [
  {
    id: "aurelia",
    eyebrow: "Fingerprint archive",
    title: "Aurelia",
    subtitle: "18K gold, intimate biometric engraving",
    description:
      "A luminous gold band carrying the private texture of touch, hand-finished for vows, anniversaries, and memory rituals.",
    chapter: "01",
    leftImage: "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
    productImage: "/image/ring-gold-velvet.png",
    leftObject: "object-[center_48%]",
    productObject: "object-[center_50%]",
    frameOffset: "-translate-x-3 translate-y-4",
    tone: "#f5efe3",
    accent: "text-[#977b42]",
  },
  {
    id: "nocturne",
    eyebrow: "Midnight silver",
    title: "Nocturne",
    subtitle: "Cool silver, sculptural shadow",
    description:
      "A restrained silver silhouette made for low light, crisp tailoring, and the quiet drama of a ring seen close.",
    chapter: "02",
    leftImage: "/image/khac.jpg",
    productImage: "/image/ring-silver-pedestal.png",
    leftObject: "object-[center_50%]",
    productObject: "object-[center_50%]",
    frameOffset: "translate-x-4 -translate-y-3",
    tone: "#e8edf0",
    accent: "text-[#526775]",
  },
  {
    id: "rose-memory",
    eyebrow: "Rose signature",
    title: "Roseraie",
    subtitle: "Rose gold with a softened inner glow",
    description:
      "Warm metal and personal engraving meet in a romantic edition designed to feel inherited from tomorrow.",
    chapter: "03",
    leftImage: "/image/f7a0d28e-651c-4a85-ab8e-81263210534e.jpg",
    productImage: "/image/ring-rose-gold.png",
    leftObject: "object-[center_48%]",
    productObject: "object-[center_52%]",
    frameOffset: "-translate-x-4 -translate-y-2",
    tone: "#f4e6df",
    accent: "text-[#9f6756]",
  },
  {
    id: "lavender",
    eyebrow: "Soft light edition",
    title: "Lumiere",
    subtitle: "Pale silver, lavender reflection",
    description:
      "An ethereal ring study with a clean biometric line, balanced between jewelry object and personal keepsake.",
    chapter: "04",
    leftImage: "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
    productImage: "/image/ring-silver-lavender.png",
    leftObject: "object-[center_45%]",
    productObject: "object-[center_52%]",
    frameOffset: "translate-x-3 translate-y-5",
    tone: "#ece9f4",
    accent: "text-[#6d6386]",
  },
];

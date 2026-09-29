import { RING_IMAGES } from "@/lib/ring-images";

export const SHOWCASE_RING_VARIANTS = [
  {
    id: "heritage-gold",
    name: "Heritage Gold",
    tagline: "Warm 18K · Voice waveform core",
    specs: ["18K yellow gold", "3.2 mm band", "NFC memory chip"],
    colors: { primary: "#d4b86a", secondary: "#b89552", gem: "#f5f0e8" },
  },
  {
    id: "rose-essence",
    name: "Rose Essence",
    tagline: "Blush tones · Biometric pairing",
    specs: ["18K rose gold", "Fingerprint ready", "Dual QR pages"],
    colors: { primary: "#e8b4a0", secondary: "#c9887a", gem: "#fff5f0" },
  },
  {
    id: "platinum-veil",
    name: "Platinum Veil",
    tagline: "Cool mirror finish · Wedding grade",
    specs: ["950 platinum", "Full circumference wave", "Lifetime polish"],
    colors: { primary: "#e8ecef", secondary: "#b8c0c8", gem: "#ffffff" },
  },
  {
    id: "obsidian-dlc",
    name: "Obsidian DLC",
    tagline: "Matte black · Stealth luxury",
    specs: ["DLC-coated titanium", "Sapphire accent", "IP68 sealed"],
    colors: { primary: "#3a3a3a", secondary: "#1a1a1a", gem: "#6b8cce" },
  },
] as const;

export const SHOWCASE_SPEC_FEATURES = [
  {
    number: "01",
    title: "The Core",
    body: "NFC memory chip and biometric sensor array — the intelligence at the heart of every BioRing.",
  },
  {
    number: "02",
    title: "The Gold Line",
    body: "18K gold inlay and voice waveform engraving — bespoke mastery rendered in precious metal.",
  },
  {
    number: "03",
    title: "The Surface",
    body: "Mirror-polished finish with microns-level tolerance — a surface you feel before you see.",
  },
] as const;

export const SHOWCASE_MARQUEE_LINE =
  "BIOLOGICAL INTELLIGENCE • BESPOKE MASTERY" as const;

export const SHOWCASE_HERO_VIDEO = "/showcase/hero-texture.mp4";

export const SHOWCASE_HERO_POSTER = RING_IMAGES.goldVelvet;

export const SHOWCASE_FEATURES = [
  {
    eyebrow: "Craft",
    title: "Microscopic precision",
    body: "Every BioRing is milled to tolerances measured in microns — a surface you feel before you see.",
    image: RING_IMAGES.goldVelvet,
    align: "left" as const,
  },
  {
    eyebrow: "Memory",
    title: "Stories that live on the band",
    body: "Voice waveforms, hidden messages, and QR-linked pages — encoded into jewelry that never forgets.",
    image: RING_IMAGES.silverLavender,
    align: "right" as const,
  },
  {
    eyebrow: "Biometrics",
    title: "Touch becomes identity",
    body: "Fingerprint capture at partner stores and personal soundwave upload — a bond you can wear, not just remember.",
    image: RING_IMAGES.silverSlate,
    align: "left" as const,
  },
] as const;

export const SHOWCASE_STORY_CHAPTERS = [
  {
    index: "01",
    headline: "Every ring holds a voice.",
    body: "Waveforms engraved in gold — a sound you can touch, not just hear.",
  },
  {
    index: "02",
    headline: "Every touch leaves a trace.",
    body: "Fingerprint and soundwave personalization — memory woven into the metal itself.",
  },
  {
    index: "03",
    headline: "Every memory, wearable.",
    body: "QR-linked pages and NFC cores — stories that travel with you forever.",
  },
] as const;

export const SHOWCASE_COLLECTION_PEEK = [
  {
    id: "heritage-band",
    name: "Heritage Gold",
    image: RING_IMAGES.goldVelvet,
  },
  {
    id: "vow-couple",
    name: "Vow Couple",
    image: RING_IMAGES.roseGold,
  },
  {
    id: "eternity-wave",
    name: "Eternity Wave",
    image: RING_IMAGES.silverLavender,
  },
  {
    id: "solitaire-memory",
    name: "Solitaire Memory",
    image: RING_IMAGES.silverPedestal,
  },
] as const;

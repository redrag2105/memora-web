/** Memora landing — section copy */

export const PROMO_JOURNEY = {
  label: "Journey",
  title: "From design to",
  titleAccent: "memory",
  stepLabel: "Step",
} as const;

export const BIOMETRIC_TOUCH = {
  label: "Biometric Touch · 02",
  title: "A mark from every touch",
  body: "At the atelier, staff capture your fingerprint, while soundwave audio comes directly from your personal device. Each approved source becomes an irreplaceable keepsake.",
  image: "/image/ring-fingerprint-gold.jpeg",
  imageAlt: "Gold ring with fingerprint engraving",
  touches: [
    {
      id: "fingerprint",
      label: "Fingerprint",
      detail: "Multi-layer engraving with adjustable size and placement",
    },
    {
      id: "voice",
      label: "Voice wave",
      detail: "Spoken words transformed into precise engraved patterns",
    },
  ],
} as const;

export const PROMO_STEPS = [
  {
    id: "01",
    title: "Choose & design",
    body: "Pick a ring from the collection and customize stone, metal, and size in 3D Ring Studio. Add it to your cart or sync selected items to another device.",
    image: "/image/ring-engraving.jpg",
  },
  {
    id: "02",
    title: "Deposit & atelier",
    body: "After the provisional quote, pay the deposit to open source collection. Staff capture fingerprints in store; soundwave audio stays on your personal device until you submit it.",
    image: "/image/ring-finished.png",
  },
  {
    id: "03",
    title: "Handcrafted",
    body: "Master goldsmiths craft your approved design — engraving soundwaves or fingerprints with precision.",
    image: "/image/ring-fingerprint-gold.jpeg",
  },
  {
    id: "04",
    title: "Memory card",
    body: "Receive your ring with a physical card and QR code. The recipient scans and enters a Secret to unlock a private memory page.",
    image: "/image/ring-silver-lavender.png",
  },
] as const;

export const PROMO_MEMORY = {
  label: "Memory Page",
  title: "A secret unlocks the story",
  body: "Every ring includes a physical memory card. Scan the QR, enter your Secret — voice, message, anniversary date, waveforms, and fingerprints appear in a space meant only for the one you share it with.",
  image: "/image/ring-rose-gold.png",
  highlights: ["Voice & waveform", "Fingerprint artwork", "Custom themes"],
} as const;

export const PROMO_CTA = {
  label: "Begin",
  title: "Design your ring",
  body: "No sign-in required on web. Complete your design, add it to your cart, and continue to an Order — or sync selected cart items to another device.",
  primary: "Design online",
  secondary: "Find an atelier",
} as const;

export const PROMO_FOOTER = {
  tagline: "Every ring holds a memory.",
  links: [
    { label: "Collection", href: "#capabilities" },
    { label: "Journey", href: "#journey" },
    { label: "Memory", href: "#memory" },
    { label: "Atelier", href: "#atelier" },
    { label: "Biometric privacy", href: "/privacy/biometrics" },
  ],
} as const;

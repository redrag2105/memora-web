/** BioRing landing — section copy */

export const PROMO_JOURNEY = {
  label: "Journey",
  title: "From design to",
  titleAccent: "memory",
  stepLabel: "Step",
} as const;

export const BIOMETRIC_TOUCH = {
  label: "Biometric Touch · 02",
  title: "A mark from every touch",
  body: "At the atelier, IoT sensors capture fingerprint, heartbeat, and voice — translated into engraved lines on the ring and private data inside your memory card. Each touch becomes an irreplaceable keepsake.",
  image: "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
  imageAlt: "Gold ring with fingerprint engraving",
  touches: [
    { id: "fingerprint", label: "Fingerprint", detail: "Multi-layer engraving with adjustable size and placement" },
    { id: "heartbeat", label: "Heartbeat", detail: "Pulse waveform rendered in fine gold lines" },
    { id: "voice", label: "Voice wave", detail: "Spoken words transformed into precise engraved patterns" },
  ],
} as const;

export const PROMO_STEPS = [
  {
    id: "01",
    title: "Choose & design",
    body: "Pick a ring from the collection and customize stone, metal, and size in 3D Ring Studio. Save your design code to continue on the app.",
    image: "/image/khac.jpg",
  },
  {
    id: "02",
    title: "Deposit & atelier",
    body: "Pay your deposit online or in store. Visit the atelier for biometrics and to finalize your design.",
    image: "/image/hoanthanh.png",
  },
  {
    id: "03",
    title: "Handcrafted",
    body: "Master goldsmiths craft your approved design — engraving waveforms, fingerprints, and heartbeat with precision.",
    image: "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
  },
  {
    id: "04",
    title: "Memory card",
    body: "Receive your ring with a physical card and QR code. The recipient scans and enters a Secret to unlock a private memory page.",
    image: "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
  },
] as const;

export const PROMO_MEMORY = {
  label: "Memory Page",
  title: "A secret unlocks the story",
  body: "Every ring includes a physical memory card. Scan the QR, enter your Secret — voice, message, anniversary date, waveforms, and fingerprints appear in a space meant only for the one you share it with.",
  image: "/image/f7a0d28e-651c-4a85-ab8e-81263210534e.jpg",
  highlights: ["Voice & waveform", "Fingerprint & heartbeat", "Custom themes"],
} as const;

export const PROMO_CTA = {
  label: "Begin",
  title: "Design your ring",
  body: "No sign-in required on web. Complete your design, receive a design code, and continue with a deposit on the app — or visit an atelier for the full experience.",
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
  ],
} as const;

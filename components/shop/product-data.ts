import { Gem, Fingerprint, Heart, Sparkles, LucideIcon } from "lucide-react";

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  originalPrice?: number;
  description: string;
  longDescription?: string;
  image: string;
  gallery?: string[];
  icon: LucideIcon;
  features: string[];
  badge?: string;
  specifications?: {
    label: string;
    value: string;
  }[];
  components?: string[];
  craftMetrics?: {
    label: string;
    progress: string;
  }[];
  rating?: number;
  reviews?: number;
  stock?: number;
}

export const products: Product[] = [
  {
    id: "1",
    name: "Aurelia Fingerprint Ring",
    subtitle: "Signature biometric engraving",
    price: 890,
    originalPrice: 1050,
    description:
      "18K gold band with multi-layer fingerprint engraving. Designed in Ring Studio, finalized with live biometrics at the atelier.",
    longDescription:
      "The Aurelia ring captures your unique fingerprint in fine gold lines — adjustable placement, depth, and scale. Each piece is hand-finished after biometric capture at the atelier and ships with a private memory card.",
    image: "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
    gallery: [
      "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
      "/image/khac.jpg",
      "/image/hoanthanh.png",
    ],
    icon: Fingerprint,
    features: ["18K gold", "Live biometric capture", "Memory card included"],
    badge: "BEST SELLER",
    specifications: [
      { label: "Metal", value: "18K yellow gold" },
      { label: "Widths", value: "2.5 – 4.0 mm" },
      { label: "Lead time", value: "14 – 21 days" },
      { label: "Finish", value: "Hand-polished satin" },
    ],
    components: [
      "Custom-engraved ring",
      "Physical memory card with QR",
      "Atelier fitting session",
      "Ring care kit",
      "Lifetime resize (1x)",
    ],
    craftMetrics: [
      { label: "Engraving precision", progress: "98" },
      { label: "Metal purity", progress: "99" },
      { label: "Biometric fidelity", progress: "96" },
      { label: "Hand-finish quality", progress: "97" },
    ],
    rating: 4.9,
    reviews: 214,
    stock: 12,
  },
  {
    id: "2",
    name: "Pulse Wave Band",
    subtitle: "Heartbeat waveform in gold",
    price: 720,
    description:
      "Your heartbeat rendered as a continuous waveform along the band. Captured at the atelier and engraved with micron-level accuracy.",
    longDescription:
      "The Pulse Wave Band transforms a live heartbeat reading into an elegant gold line — a rhythm made permanent. Pair with voice or fingerprint engraving for a fully personal composition.",
    image: "/image/khac.jpg",
    gallery: [
      "/image/khac.jpg",
      "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
      "/image/f7a0d28e-651c-4a85-ab8e-81263210534e.jpg",
    ],
    icon: Heart,
    features: ["Live pulse capture", "Waveform engraving", "Ring Studio design"],
    badge: "NEW",
    specifications: [
      { label: "Metal", value: "14K / 18K options" },
      { label: "Capture", value: "Atelier IoT sensor" },
      { label: "Lead time", value: "12 – 18 days" },
      { label: "Memory page", value: "Voice + waveform" },
    ],
    components: [
      "Heartbeat-engraved band",
      "Memory card with Secret",
      "Digital waveform archive",
      "Sizing guide",
    ],
    craftMetrics: [
      { label: "Waveform clarity", progress: "95" },
      { label: "Sensor accuracy", progress: "97" },
      { label: "Line continuity", progress: "94" },
      { label: "Comfort fit", progress: "96" },
    ],
    rating: 4.8,
    reviews: 89,
    stock: 18,
  },
  {
    id: "3",
    name: "Vox Engraved Ring",
    subtitle: "Voice pattern in precious metal",
    price: 680,
    originalPrice: 790,
    description:
      "Spoken words translated into a precise engraved pattern. Ideal for vows, names, or a message only the wearer understands.",
    longDescription:
      "Record at the atelier or upload via the app. Our engravers map your voice wave into a pattern that wraps the band — subtle from afar, deeply personal up close.",
    image: "/image/hoanthanh.png",
    gallery: [
      "/image/hoanthanh.png",
      "/image/khac.jpg",
      "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
    ],
    icon: Sparkles,
    features: ["Voice waveform", "Custom width", "Private memory page"],
    badge: "LIMITED",
    specifications: [
      { label: "Metal", value: "14K rose / white / yellow" },
      { label: "Pattern", value: "Full or partial wrap" },
      { label: "Lead time", value: "10 – 16 days" },
      { label: "Audio vault", value: "Encrypted on card" },
    ],
    components: [
      "Voice-engraved ring",
      "Memory card + Secret",
      "Audio playback on memory page",
      "Polishing cloth",
    ],
    craftMetrics: [
      { label: "Pattern resolution", progress: "93" },
      { label: "Audio mapping", progress: "96" },
      { label: "Surface polish", progress: "98" },
      { label: "Wear durability", progress: "95" },
    ],
    rating: 4.9,
    reviews: 156,
    stock: 9,
  },
  {
    id: "4",
    name: "Memory Card Edition",
    subtitle: "Physical key to a private page",
    price: 120,
    description:
      "A crafted memory card with QR and Secret — unlock voice, messages, dates, and biometrics on a private page for the one you share it with.",
    longDescription:
      "Every BioRing ships with a memory card. This standalone edition lets you gift or replace a card for an existing ring, with custom theme and encrypted content.",
    image: "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
    gallery: [
      "/image/ca4dbae6-f619-483a-85af-d828a5434841.jpg",
      "/image/f7a0d28e-651c-4a85-ab8e-81263210534e.jpg",
      "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
    ],
    icon: Gem,
    features: ["QR + Secret", "Custom theme", "Encrypted content"],
    specifications: [
      { label: "Material", value: "Metal card, matte finish" },
      { label: "Content", value: "Voice, text, dates, biometrics" },
      { label: "Delivery", value: "3 – 5 days" },
      { label: "Pairing", value: "Any BioRing design" },
    ],
    components: [
      "Physical memory card",
      "Unique Secret code",
      "Private memory page setup",
      "Gift envelope",
    ],
    craftMetrics: [
      { label: "QR reliability", progress: "99" },
      { label: "Theme customization", progress: "92" },
      { label: "Encryption", progress: "99" },
      { label: "Presentation", progress: "96" },
    ],
    rating: 5.0,
    reviews: 67,
    stock: 40,
  },
];

export const getProductById = (id: string): Product | undefined => {
  return products.find((p) => p.id === id);
};

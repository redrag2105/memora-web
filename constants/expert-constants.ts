import type { Expert, ExpertSortOption } from "@/types/expert-types";

export type ExpertTag =
  | "Fingerprint"
  | "Voice Engraving"
  | "Sizing"
  | "Care"
  | "Memory Setup";

export const EXPERT_TAGS: ExpertTag[] = [
  "Fingerprint",
  "Voice Engraving",
  "Sizing",
  "Care",
  "Memory Setup",
];

export const DEFAULT_EXPERT_SORT: ExpertSortOption = "rating";

export const MOCK_EXPERTS: Expert[] = [
  {
    id: "elaine-vo",
    name: "Elaine Vo",
    specialty: "Fingerprint engraving",
    location: "District 1 Atelier",
    bio: "Guides couples through biometric capture, engraving depth, and finish selection.",
    experience: 7,
    rating: 4.9,
    tags: ["Fingerprint", "Sizing", "Care"],
    image: "/image/Gold_ring_fingerprint_engraving_202606231943.jpeg",
  },
  {
    id: "minh-tran",
    name: "Minh Tran",
    specialty: "Voice memory design",
    location: "Saigon Studio",
    bio: "Specializes in waveform placement, message privacy, and card pairing.",
    experience: 5,
    rating: 4.8,
    tags: ["Voice Engraving", "Memory Setup"],
    image: "/image/hoanthanh.png",
  },
  {
    id: "hannah-le",
    name: "Hannah Le",
    specialty: "Atelier care & sizing",
    location: "Online Consult",
    bio: "Helps with fit, comfort, and aftercare plans for heirloom rings.",
    experience: 9,
    rating: 5.0,
    tags: ["Sizing", "Care"],
    image: "/image/khac.jpg",
  },
];

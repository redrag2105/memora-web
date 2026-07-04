/** Hero configuration — BioRing */

export const BIORING_TRAVEL_COMPLETE = "bioring:travel-complete";
export const BIORING_FORCE_UNLOCK = "bioring:force-unlock";

export const HERO_BACKGROUND_URL = "/image/NewBackground.jpg" as const;

export const HERO_TITLE = "BioRing";
export const HERO_TAGLINE = [
  "Rings engraved with voice, heartbeat, and fingerprint",
  "— made once, remembered always.",
] as const;

export const HERO_NAV_LINKS = [
  { label: "COLLECTION", href: "#capabilities" },
  { label: "JOURNEY", href: "#journey" },
  { label: "ATELIER", href: "#atelier" },
] as const;

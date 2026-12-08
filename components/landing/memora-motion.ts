/** Memora luxury motion — transform + opacity, slow eases */

export const MEMORA_EASE_OUT = "power3.out" as const;
export const MEMORA_EASE_EXPO = "expo.out" as const;
export const MEMORA_EASE_IN = "power3.in" as const;
export const MEMORA_EASE_INOUT = "power3.inOut" as const;
export const MEMORA_EASE_SCROLL = "sine.inOut" as const;

export const MEMORA_DURATION = {
  fast: 0.65,
  medium: 1.1,
  slow: 1.8,
  reveal: 2.6,
} as const;

export const TEXT_FADE = {
  out: { duration: MEMORA_DURATION.medium, ease: MEMORA_EASE_IN },
  in: { duration: MEMORA_DURATION.medium, ease: MEMORA_EASE_OUT },
} as const;

export const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

export const scrollProfiles = {
  responsive: { lerp: .10, wheelMultiplier: .90, curtainScrub: true, assemblyScrub: .20 },
  balanced: { lerp: .075, wheelMultiplier: .80, curtainScrub: .15, assemblyScrub: .30 },
  cinematic: { lerp: .055, wheelMultiplier: .70, curtainScrub: .25, assemblyScrub: .45 },
} as const;

type ScrollProfile = {
  lerp: number;
  wheelMultiplier: number;
  curtainScrub: number | true;
  assemblyScrub: number;
};

const selectedHomeScroll: ScrollProfile = {
  ...scrollProfiles.responsive,
  lerp: .085,
  assemblyScrub: .28,
};

// Preserve small wheel deltas and soften only large wheel pulses on Home.
export function showcaseWheelDelta(delta: number) {
  const magnitude = Math.abs(delta);
  const direct = 110;
  if (magnitude <= direct) return delta;
  const excess = magnitude - direct;
  return Math.sign(delta) * (direct + excess / (1 + excess / 360));
}

export function storefrontMotion(pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return "showcase";
  if (["/about", "/blog", "/sizing", "/collection"].includes(path) ||
    /^\/collection\/(?!guest-cart$|catalog$)[^/]+(?:\/[^/]+)?$/.test(path)) return "discovery";
  if (path.startsWith("/design/") || path === "/demo/webar" || /^\/orders\/[^/]+\/personalize$/.test(path)) return "precision";
  return "transaction";
}

export function homeScrollProfile(): ScrollProfile {
  if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
    const study = (window as Window & { memoraScrollStudy?: keyof typeof scrollProfiles | "duration" }).memoraScrollStudy;
    if (study === "duration") return scrollProfiles.balanced;
    if (study && Object.hasOwn(scrollProfiles, study)) return scrollProfiles[study];
  }
  return selectedHomeScroll;
}

export function homeScrollTiming() {
  if (process.env.NODE_ENV === "development" && typeof window !== "undefined" &&
      (window as Window & { memoraScrollStudy?: string }).memoraScrollStudy === "duration") {
    return { duration: .52, easing: (progress: number) => 1 - (1 - progress) ** 3 };
  }
}

export const motionTiming = {
  press: 100,
  micro: 150,
  fast: 190,
  normal: 270,
  expressive: 340,
  cinematic: 610,
} as const;

export const motionEasing = {
  standard: "cubic-bezier(.25,.1,.25,1)",
  enter: "cubic-bezier(.22,1,.36,1)",
  exit: "cubic-bezier(.46,.03,.75,.48)",
  precise: "cubic-bezier(.2,.72,.24,1)",
  settle: "cubic-bezier(.22,.83,.31,1)",
} as const;

// Floating Dialogue transfers the existing composer and its submitted message as a coordinated pair.
export const studioDialogueMotion = {
  composer: 490, message: 520, easing: "cubic-bezier(.22,.75,.23,1)",
} as const;

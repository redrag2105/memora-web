export const webArQaTargets = ["soundwave", "fingerprint"] as const;
export type WebArQaTarget = (typeof webArQaTargets)[number];

export function webArQaTargetPath(target: WebArQaTarget) {
  return `/demo/webar/target/${target}`;
}

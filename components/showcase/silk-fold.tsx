import { createScrollPace } from "./scroll-pace";

export function SilkFold() {
  return (
    <svg data-curtain-fabric viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <path id="memora-silk-surface" data-silk-material />
        <linearGradient id="memora-silk-shadow" x2="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#030911" stopOpacity=".67" />
          <stop offset=".43" stopColor="#050d17" stopOpacity=".29" />
          <stop offset="1" stopColor="#152536" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="memora-silk-turn" x2="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#101c32" />
          <stop offset=".40" stopColor="#344b6d" />
          <stop offset=".67" stopColor="#4b6b8e" />
          <stop offset=".83" stopColor="#294362" />
          <stop offset="1" stopColor="#0a172a" />
        </linearGradient>
        <linearGradient id="memora-silk-light" x1="0" y1="0" x2="1" y2=".16">
          <stop stopColor="#020c1b" stopOpacity=".39" />
          <stop offset=".27" stopColor="#223b63" stopOpacity=".07" />
          <stop offset=".56" stopColor="#9aaec9" stopOpacity=".27" />
          <stop offset=".77" stopColor="#b5c9e0" stopOpacity=".12" />
          <stop offset="1" stopColor="#061226" stopOpacity=".5" />
        </linearGradient>
        <linearGradient id="memora-silk-hem" x2="0" y2="1">
          <stop stopColor="#537196" stopOpacity=".05" />
          <stop offset=".51" stopColor="#7395b8" stopOpacity=".56" />
          <stop offset="1" stopColor="#213b5e" stopOpacity=".12" />
        </linearGradient>
        <linearGradient id="memora-silk-glint">
          <stop stopColor="#7996b4" stopOpacity="0" />
          <stop offset=".37" stopColor="#bccfe0" stopOpacity=".18" />
          <stop offset=".53" stopColor="#d5e5f4" stopOpacity=".44" />
          <stop offset=".71" stopColor="#6c8aaa" stopOpacity=".13" />
          <stop offset="1" stopColor="#7592ad" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path data-silk-shadow fill="url(#memora-silk-shadow)" />
      <use href="#memora-silk-surface" fill="url(#memora-silk-turn)" />
      <use href="#memora-silk-surface" fill="url(#memora-silk-light)" />
      <path data-silk-hem fill="url(#memora-silk-hem)" />
      <path data-silk-glint fill="url(#memora-silk-glint)" />
    </svg>
  );
}

const crossSection = [0, 145, 330, 505, 688, 860, 1000];
const drape = [.43, .72, .95, 1.04, .83, .6, .47];
const curtainTravel = createScrollPace([[0, 0], [.12, .035], [.32, .20], [.66, .64], [.89, .91], [1, 1]]);
const smooth = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

function contour(y: number[], backwards = false) {
  const points = crossSection.map((x, index) => [x, y[index]]);
  if (backwards) points.reverse();
  let path = "";
  for (let index = 0; index < points.length - 1; index += 1) {
    const [x0, y0] = points[index - 1] ?? points[index];
    const [x1, y1] = points[index];
    const [x2, y2] = points[index + 1];
    const [x3, y3] = points[index + 2] ?? points[index + 1];
    path += "C" + (x1 + (x2 - x0) / 6) + " " + (y1 + (y2 - y0) / 6) + " " +
      (x2 - (x3 - x1) / 6) + " " + (y2 - (y3 - y1) / 6) + " " + x2 + " " + y2;
  }
  return path;
}

function ribbon(top: number[], bottom: number[]) {
  return "M0 " + top[0] + contour(top) + "L1000 " + bottom[bottom.length - 1] + contour(bottom, true) + "Z";
}

export type SilkMotion = { tension: number; hem: number };

export function foldGeometry(progress: number, height: number, narrow: boolean, motion: SilkMotion = { tension: 0, hem: 0 }) {
  const travel = curtainTravel(progress);
  const wave = smooth(progress / .22) * (1 - smooth((progress - .63) / .34));
  const foldDepth = wave * (narrow ? 34 : 72) / height * 1000;
  const boundary = 1000 * (1 - travel);
  const waveAt = (x: number, offset: number) => Math.sin(x * 6.9 - progress * 5.7 + offset);
  const upper = crossSection.map((x) => {
    const t = x / 1000;
    return boundary + foldDepth * (.66 * waveAt(t, -.65) + .23 * Math.sin(t * 13.6 + progress * 6) +
      .28 * (t - .5));
  });
  const amplitude = narrow ? .065 : .105;
  const lower = upper.map((y, index) => {
    const across = crossSection[index] / 1000;
    const trailing = Math.sin(across * Math.PI) * motion.hem;
    const tension = waveAt(across, .75) * motion.tension;
    return y + foldDepth * Math.max(.24, drape[index] + .20 * waveAt(across, 2.2) + amplitude * (trailing + tension));
  });
  const shadow = lower.map((y, index) => y + foldDepth * (.18 + .39 * drape[index] + .045 * motion.hem));
  const hem = lower.map((y, index) => y - foldDepth * (.09 + .15 * drape[index] + .04 * motion.hem));
  const highlight = upper.map((y, index) => y + (lower[index] - y) *
    (.35 + .11 * waveAt(crossSection[index] / 1000, -1.3) + .05 * motion.tension));
  // Keep a little campaign artwork under the cloth while its leading edge fades in.
  const backing = upper.map((y) => y + foldDepth * .16);
  return {
    travel, foldDepth, safeEdge: Math.min(...upper) / 1000,
    backingEdge: Math.min(1, (Math.max(...backing) + foldDepth * .14) / 1000),
    clip: "M0 0H1000V" + backing[backing.length - 1] + contour(backing, true) + "Z",
    cloth: ribbon(upper, lower),
    shadow: ribbon(upper, shadow),
    hem: ribbon(hem, lower),
    glint: ribbon(highlight, highlight.map((y, index) => y + foldDepth * (.032 + drape[index] * .025))),
  };
}

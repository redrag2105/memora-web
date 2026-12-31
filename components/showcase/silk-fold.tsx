import { createScrollPace } from "./scroll-pace";

export function SilkFold() {
  return <div data-curtain-fabric aria-hidden="true"><canvas /></div>;
}

// The band has a bounded height. Paint its gradients in a single small
// raster surface rather than submitting five separate SVG layers to the GPU.
export function drawFold(ctx: CanvasRenderingContext2D, fold: ReturnType<typeof foldGeometry>) {
  const { width, height } = ctx.canvas;
  ctx.setTransform(width / 1000, 0, 0, height / 1000, 0, 0);
  ctx.clearRect(0, 0, 1000, 1000);
  function shade(shape: typeof fold.cloth, stops: [number, string][], x = 0, y = 1) {
    ctx.save();
    ctx.translate(0, shape.top);
    ctx.scale(1, (shape.bottom - shape.top) / 1000);
    const gradient = ctx.createLinearGradient(0, 0, 1000 * x, 1000 * y);
    for (const [at, color] of stops) gradient.addColorStop(at, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1000, 1000);
    ctx.restore();
  }
  function layer(shape: typeof fold.cloth, fill: () => void) {
    ctx.save();
    ctx.clip(new Path2D(shape.path));
    fill();
    ctx.restore();
  }
  layer(fold.shadow, () => shade(fold.shadow, [[0, "#030911ab"], [.43, "#050d174a"], [1, "#15253600"]]));
  layer(fold.cloth, () => {
    shade(fold.cloth, [[0, "#101c32"], [.4, "#344b6d"], [.67, "#4b6b8e"], [.83, "#294362"], [1, "#0a172a"]]);
    shade(fold.cloth, [[0, "#020c1b63"], [.27, "#223b6312"], [.56, "#9aaec945"], [.77, "#b5c9e01f"], [1, "#06122680"]], 1, .16);
  });
  layer(fold.hem, () => shade(fold.hem, [[0, "#5371960d"], [.51, "#7395b88f"], [1, "#213b5e1f"]]));
  layer(fold.glint, () => shade(fold.glint, [[0, "#7996b400"], [.37, "#bccfe02e"], [.53, "#d5e5f470"], [.71, "#6c8aaa21"], [1, "#7592ad00"]], 1, 0));
}

const crossSection = [0, 145, 330, 505, 688, 860, 1000];
const drape = [.43, .72, .95, 1.04, .83, .6, .47];
export const curtainTravel = createScrollPace([[0, 0], [.12, .035], [.32, .20], [.66, .64], [.89, .91], [1, 1]]);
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
  const path = "M0 " + top[0] + contour(top) + "L1000 " + bottom[bottom.length - 1] + contour(bottom, true) + "Z";
  // Include a small margin for the spline between control points.
  return { path, top: Math.min(...top) - 5, bottom: Math.max(...bottom) + 5 };
}

export type SilkMotion = { tension: number; hem: number };

export function foldGeometry(progress: number, height: number, narrow: boolean, motion: SilkMotion = { tension: 0, hem: 0 }) {
  const travel = curtainTravel(progress);
  const wave = smooth(progress / .22) * (1 - smooth((progress - .63) / .34));
  const depth = narrow ? 34 : 72;
  const foldDepth = wave * depth / height * 1000;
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
  // Keep the hero mask in viewport coordinates, but rasterize just the moving
  // band. Allow for the crest above the seam and the trailing shadow below it.
  const stripTop = boundary * height / 1000 - 1.5 * depth;
  const stripHeight = 5 * depth;
  const local = (points: number[]) => points.map(y => (y * height - stripTop * 1000) / stripHeight);
  const top = local(upper);
  const bottom = local(lower);
  return {
    stripTop, stripHeight,
    travel, foldDepth, safeEdge: Math.min(...upper) / 1000,
    backingEdge: Math.min(1, (Math.max(...backing) + foldDepth * .14) / 1000),
    clip: "M0 0H1000V" + backing[backing.length - 1] + contour(backing, true) + "Z",
    cloth: ribbon(top, bottom),
    shadow: ribbon(top, local(shadow)),
    hem: ribbon(local(hem), bottom),
    glint: ribbon(local(highlight), local(highlight.map((y, index) => y + foldDepth * (.032 + drape[index] * .025)))),
  };
}

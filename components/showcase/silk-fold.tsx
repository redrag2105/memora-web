export function SilkFold() {
  return (
    <svg data-curtain-fabric viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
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
      </defs>
      <path data-silk-shadow fill="url(#memora-silk-shadow)" />
      <path data-silk-material fill="url(#memora-silk-turn)" />
      <path data-silk-light fill="url(#memora-silk-light)" />
      <path data-silk-hem fill="url(#memora-silk-hem)" />
    </svg>
  );
}

const crossSection = [0, 190, 400, 660, 850, 1000];
const contourShape = [-.38, -.78, -.57, .23, .50, .18];
const drape = [.46, .74, 1, 1.04, .62, .50];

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

export function foldGeometry(progress: number, height: number, narrow: boolean) {
  const wave = Math.sin(Math.PI * progress);
  const travel = progress + .085 * wave;
  const foldDepth = wave * (narrow ? 30 : 62) / height * 1000;
  const boundary = 1000 * (1 - travel);
  const upper = contourShape.map((bend) => boundary + bend * foldDepth);
  const lower = upper.map((y, index) => y + foldDepth * drape[index]);
  const shadow = lower.map((y, index) => y + foldDepth * (.27 + .43 * drape[index]));
  const hem = lower.map((y, index) => y - foldDepth * (.15 + .17 * drape[index]));
  return {
    travel, foldDepth,
    clip: "M0 0H1000V" + upper[upper.length - 1] + contour(upper, true) + "Z",
    cloth: ribbon(upper, lower),
    shadow: ribbon(upper, shadow),
    hem: ribbon(hem, lower),
  };
}

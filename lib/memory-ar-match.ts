import type * as OpenCv from "@techstark/opencv-js";

type Cv = typeof OpenCv;
type Point = { x: number; y: number };
type Frame = Pick<ImageData, "width" | "height" | "data">;

function sensibleOutline(corners: Point[], width: number, height: number) {
  if (corners.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y) || x < -width / 5 || x > width * 1.2 ||
      y < -height / 5 || y > height * 1.2)) return false;
  let area = 0;
  for (let index = 0; index < corners.length; index++) {
    const a = corners[index], b = corners[(index + 1) % 4], c = corners[(index + 2) % 4];
    if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) <= 0) return false;
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2 >= width * height * 0.005 && area / 2 < width * height * 0.92;
}

export function createMemoryArMatcher(cv: Cv, reference: Frame) {
  const detector = new cv.ORB(1000, 1.2, 8, 12, 0, 2, cv.ORB_HARRIS_SCORE, 21, 10);
  const matcher = new cv.BFMatcher(cv.NORM_HAMMING, false);
  const mask = new cv.Mat();
  const referencePoints = new cv.KeyPointVector();
  const referenceDescriptors = new cv.Mat();
  const { width, height } = reference;

  function describe(frame: Frame, points: OpenCv.KeyPointVector, descriptors: OpenCv.Mat, invert = false) {
    const rgba = cv.matFromArray(frame.height, frame.width, cv.CV_8UC4, frame.data);
    const gray = new cv.Mat();
    try {
      cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
      cv.equalizeHist(gray, gray);
      if (invert) cv.bitwise_not(gray, gray);
      detector.detectAndCompute(gray, mask, points, descriptors);
    } finally {
      gray.delete();
      rgba.delete();
    }
  }

  function close() {
    referenceDescriptors.delete();
    referencePoints.delete();
    mask.delete();
    matcher.delete();
    detector.delete();
  }

  try {
    describe(reference, referencePoints, referenceDescriptors);
    if (referenceDescriptors.rows < 12) throw new Error("AR reference has too few distinct features.");
  } catch (error) {
    close();
    throw error;
  }

  function match(frame: Frame, invert = false): Point[] | undefined {
    const points = new cv.KeyPointVector();
    const descriptors = new cv.Mat();
    const nearby = new cv.DMatchVectorVector();
    try {
      describe(frame, points, descriptors, invert);
      if (descriptors.rows < 12) return;
      matcher.knnMatch(referenceDescriptors, descriptors, nearby, 2);
      const pairs = new Map<number, { queryIdx: number; trainIdx: number; distance: number }>();
      for (let index = 0; index < nearby.size(); index++) {
        const choices = nearby.get(index);
        try {
          if (choices.size() < 2) continue;
          const best = choices.get(0), second = choices.get(1);
          if (best.distance < 0.75 * second.distance && best.distance <= 72 &&
              best.distance < (pairs.get(best.trainIdx)?.distance ?? Infinity)) pairs.set(best.trainIdx, best);
        } finally { choices.delete(); }
      }
      if (pairs.size < 12) return;
      const source: number[] = [], destination: number[] = [];
      for (const { queryIdx, trainIdx } of pairs.values()) {
        const from = referencePoints.get(queryIdx).pt, to = points.get(trainIdx).pt;
        source.push(from.x, from.y);
        destination.push(to.x, to.y);
      }
      const from = cv.matFromArray(pairs.size, 1, cv.CV_32FC2, source);
      const to = cv.matFromArray(pairs.size, 1, cv.CV_32FC2, destination);
      const inliers = new cv.Mat();
      const outline = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, width, 0, width, height, 0, height]);
      const projected = new cv.Mat();
      let transform: OpenCv.Mat | undefined;
      try {
        transform = cv.findHomography(from, to, cv.RANSAC, 3, inliers, 600, 0.99);
        if (transform.empty()) return;
        const xs: number[] = [], ys: number[] = [];
        for (const [index, isInlier] of inliers.data.entries()) {
          if (isInlier) { xs.push(source[index * 2]); ys.push(source[index * 2 + 1]); }
        }
        if (xs.length < Math.max(10, Math.ceil(pairs.size * 0.55)) || Math.max(...xs) - Math.min(...xs) < width * 0.25 ||
            Math.max(...ys) - Math.min(...ys) < height * 0.22) return;
        cv.perspectiveTransform(outline, projected, transform);
        const corners = Array.from({ length: 4 }, (_, i) => ({ x: projected.data32F[i * 2], y: projected.data32F[i * 2 + 1] }));
        if (sensibleOutline(corners, frame.width, frame.height)) {
          return corners.map(({ x, y }) => ({ x: x / frame.width, y: y / frame.height }));
        }
      } finally {
        transform?.delete(); projected.delete(); outline.delete(); inliers.delete(); to.delete(); from.delete();
      }
    } finally {
      nearby.delete(); descriptors.delete(); points.delete();
    }
  }
  return { match, close };
}

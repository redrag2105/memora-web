const ease = (value: number) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * t * (t * (6 * t - 15) + 10);
};

export function showroomScore(count: number) {
  const overview = [.035, .285] as const;
  const release = .98;
  const moveLength = 2.65;
  const span = (release - overview[1]) / (count + (count - 1) * moveLength);
  const holds = Array.from({ length: count }, (_, index) => {
    const begin = overview[1] + index * span * (1 + moveLength);
    return { begin, end: begin + span, destination: begin + span / 2 };
  });
  return { overview, holds, release, travel: Math.min(320, 102 + 50 * count) };
}

export function showroomGeometry(progress: number) {
  const t = Math.max(0, Math.min(1, progress));
  return t * t * (3 - 2 * t);
}

export function sampleShowroom(progress: number, score: ReturnType<typeof showroomScore>) {
  const [overviewEnd, firstHold] = score.overview;
  if (progress < overviewEnd) return { from: -1, to: -1, local: 1, layout: 1 };
  if (progress < firstHold) {
    const local = (progress - overviewEnd) / (firstHold - overviewEnd);
    return { from: -1, to: 0, local, layout: showroomGeometry(local) };
  }
  const index = score.holds.findIndex(({ begin }, index) =>
    progress >= begin && (index === score.holds.length - 1 || progress < score.holds[index + 1].begin));
  const hold = score.holds[index];
  if (progress <= hold.end || index === score.holds.length - 1) return { from: index, to: index, local: 1, layout: 1 };
  const local = (progress - hold.end) / (score.holds[index + 1].begin - hold.end);
  return { from: index, to: index + 1, local, layout: showroomGeometry(local) };
}

type Rect = { x: number; y: number; width: number; height: number };

/** Keep the large bay moving while the stacked bays separate and rise. */
export function openShowroomOverview(overview: Rect[], destination: Rect[], width: number, gap: number, progress: number): Rect[] {
  const left = overview[0].width + (destination[0].width - overview[0].width) * showroomGeometry(progress);
  const bay = width - left - gap;
  const rail = (bay - gap) / 2;
  const split = showroomGeometry(progress / .49);
  const rise = showroomGeometry((progress - .49) / .51);
  return [
    { ...overview[0], width: left },
    ...overview.slice(1).map((panel, index) => ({
      x: left + gap + index * (rail + gap) * split,
      y: panel.y * (1 - rise),
      width: bay + (rail - bay) * split,
      height: panel.height + (destination[index + 1].height - panel.height) * rise,
    })),
  ];
}

export function showroomLayouts(count: number, width: number, height: number, gap: number) {
  const featured = (width - gap) * 7 / 12;
  const half = (height - gap) / 2;
  const available = width - (count - 1) * gap;
  const rail = available * (count === 2 ? .18 : .26 / Math.max(1, count - 1));
  const main = available - rail * (count - 1);
  const overview = Array.from({ length: count }, (_, index): Rect => {
    if (count === 1) return { x: 0, y: 0, width, height };
    if (count === 3) return index === 0 ? { x: 0, y: 0, width: featured, height }
      : { x: featured + gap, y: (index - 1) * (half + gap), width: width - featured - gap, height: half };
    const row = count <= 2 || index < Math.ceil(count / 2) ? 0 : 1;
    const columns = count <= 2 ? count : row ? Math.floor(count / 2) : Math.ceil(count / 2);
    const cell = (width - (columns - 1) * gap) / columns;
    const column = row ? index - Math.ceil(count / 2) : index;
    return { x: column * (cell + gap), y: row * (half + gap), width: cell, height: count <= 2 ? height : half };
  });
  return [overview, ...overview.map((_, active) => overview.map((_, index): Rect => ({
    x: index * (rail + gap) + (index > active ? main - rail : 0), y: 0,
    width: index === active ? main : rail, height,
  })))];
}

export function showroomLayer(local: number, start: number, end: number) {
  return ease((local - start) / (end - start));
}

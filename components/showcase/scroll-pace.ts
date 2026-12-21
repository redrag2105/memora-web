type PaceMark = readonly [scroll: number, progress: number];

/** Match the speed of neighbouring beats while keeping both scroll directions reversible. */
export function createScrollPace(marks: readonly PaceMark[]) {
  const speeds = marks.slice(1).map(([scroll, progress], index) => {
    const [previousScroll, previousProgress] = marks[index];
    return (progress - previousProgress) / (scroll - previousScroll);
  });
  const tangents = marks.map((_, index) => {
    const before = speeds[index - 1] ?? speeds[0];
    const after = speeds[index] ?? speeds[speeds.length - 1];
    return before > 0 && after > 0 ? 2 * before * after / (before + after) : 0;
  });

  return (scroll: number) => {
    if (scroll <= marks[0][0]) return marks[0][1];
    const next = marks.findIndex(([position]) => scroll < position);
    if (next < 0) return marks[marks.length - 1][1];

    const [start, from] = marks[next - 1];
    const [end, to] = marks[next];
    const distance = end - start;
    const t = (scroll - start) / distance;
    const travel = to - from;
    // Cubic Hermite interpolation with the same tangent on either side of a mark.
    const lead = tangents[next - 1] * distance - travel;
    const trail = travel - tangents[next] * distance;
    return from + t * travel + t * (1 - t) * ((1 - t) * lead + t * trail);
  };
}

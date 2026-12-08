/** Convert a burst of trackpad events into one step, without locking the animation. */
export function createVerticalWheelIntent(threshold: number) {
  let lastEvent = -Infinity;
  let direction = 0;
  let travel = 0;
  let emitted = false;

  return (event: WheelEvent): -1 | 1 | undefined => {
    if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const nextDirection = event.deltaY > 0 ? 1 : -1;
    if (event.timeStamp - lastEvent >= 55 || nextDirection !== direction) {
      travel = 0;
      emitted = false;
    }
    lastEvent = event.timeStamp;
    direction = nextDirection;
    if (emitted) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? threshold : 1;
    travel += Math.abs(event.deltaY) * unit;
    if (travel < threshold) return;
    emitted = true;
    return nextDirection;
  };
}

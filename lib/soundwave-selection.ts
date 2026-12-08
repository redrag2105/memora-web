export const SOUNDWAVE_SEGMENT_MS = 3000;

export type SoundWaveSelection = {
  durationMs: number;
  startMsByRing: Record<string, number>;
};

/** 12×12 structural grid — shared by layout + ScrollTrigger timeline */
export const MORPH_COLS = 12;
export const MORPH_ROWS = 12;

/** Image left · editorial copy right (Cipher-style zones) */
export const MORPH_LAYOUT = {
  imageStartCol: 0,
  imageStartSpan: 5,
  imageEndCol: 7,
  imageEndSpan: 3,
  contentRowStart: 1,
  contentRowSpan: 8,
  textColStart: 6,
  textColSpan: 5,
  textBColStart: 0,
  textBColSpan: 5,
  statsRowStart: 11,
  statsRowSpan: 1,
} as const;

/** Pinned scroll — morph + fullscreen expand */
export const MORPH_TIMELINE_VH = 2.75;

export const MORPH_PHASE = {
  morphEnd: MORPH_TIMELINE_VH * 0.45,
  expandEnd: MORPH_TIMELINE_VH,
  total: MORPH_TIMELINE_VH,
} as const;

export const MORPH_MORPH_DUR = MORPH_PHASE.morphEnd;
export const MORPH_EXPAND_DUR = MORPH_PHASE.expandEnd - MORPH_PHASE.morphEnd;

export function morphGridInset(
  colStart: number,
  colSpan: number,
  rowStart: number,
  rowSpan: number,
): string {
  const left = (colStart / MORPH_COLS) * 100;
  const right = 100 - ((colStart + colSpan) / MORPH_COLS) * 100;
  const top = (rowStart / MORPH_ROWS) * 100;
  const bottom = 100 - ((rowStart + rowSpan) / MORPH_ROWS) * 100;
  return `inset(${top}% ${right}% ${bottom}% ${left}%)`;
}

export function morphClipStart() {
  const { imageStartCol, imageStartSpan, contentRowStart, contentRowSpan } =
    MORPH_LAYOUT;
  return morphGridInset(
    imageStartCol,
    imageStartSpan,
    contentRowStart,
    contentRowSpan,
  );
}

export function morphClipEnd() {
  const { imageEndCol, imageEndSpan, contentRowStart, contentRowSpan } =
    MORPH_LAYOUT;
  return morphGridInset(
    imageEndCol,
    imageEndSpan,
    contentRowStart,
    contentRowSpan,
  );
}

export function morphClipFull() {
  return morphGridInset(0, MORPH_COLS, 0, MORPH_ROWS);
}

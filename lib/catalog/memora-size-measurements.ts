// Customer Mobile, src/constants/studioMeasure.ts. Keys use the catalog's Vietnamese size scale.
export const memoraSizeMeasurements: Readonly<Partial<Record<number, readonly [number, string]>>> = {
  4: [44, "14.0"],
  5: [45, "14.3"],
  6: [46, "14.7"],
  7: [47, "15.0"],
  8: [48, "15.3"],
  9: [49, "15.6"],
  10: [50, "16.0"],
  11: [51, "16.2"],
  12: [52, "16.5"],
  13: [53, "16.8"],
  15: [54, "17.2"],
  16: [55, "17.5"],
  17: [56, "17.8"],
  18: [57, "18.1"],
  19: [58, "18.5"],
  20: [59, "18.8"],
  21: [60, "19.2"],
  22: [61, "19.5"],
  23: [62, "19.8"],
};

export const memoraSizeOptions = Object.keys(memoraSizeMeasurements);

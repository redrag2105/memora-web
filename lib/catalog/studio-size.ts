type SizeRange = { minSize: number; maxSize: number };
export const studioSizeInputPattern = /^[\d.,+\-]*$/;

export function studioSizeNumber(value: string) {
  const text = value.trim();
  return /^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(text) ? Number(text.replace(",", ".")) : NaN;
}

export function isStudioSize(value: string, range?: SizeRange) {
  const number = studioSizeNumber(value);
  return Boolean(range && Number.isFinite(number) && number > 0 &&
    number >= range.minSize && number <= range.maxSize);
}

/** Shortcuts within the published range. Manual entry retains decimal precision. */
export function studioSizeShortcuts({ minSize, maxSize, standardSize }: SizeRange & { standardSize: number }) {
  const sizes = new Set([minSize, standardSize, maxSize].filter((size) => size >= minSize && size <= maxSize));
  const first = Math.ceil(minSize);
  const last = Math.floor(maxSize);
  if (Number.isSafeInteger(first) && Number.isSafeInteger(last) && last - first <= 32) {
    for (let size = first; size <= last; size++) sizes.add(size);
  }
  return Array.from(sizes).sort((a, b) => a - b);
}

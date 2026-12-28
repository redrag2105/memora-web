export const designPageSize = 8;
export const searchableDesignText = (value: string) =>
  value.toLowerCase().replaceAll("đ", "d").normalize("NFD").replace(/\p{M}/gu, "");

export function partitionDesignResults<T extends { id: string }>(matches: readonly T[], needsAttention: (design: T) => boolean) {
  const attention: T[] = [];
  const normal: T[] = [];
  const seen = new Set<string>();
  for (const design of matches) {
    if (seen.has(design.id)) continue;
    seen.add(design.id);
    (needsAttention(design) ? attention : normal).push(design);
  }
  return { attention, normal };
}

export function designResultsPage<T>(matches: readonly T[], requested = 1) {
  const pageCount = Math.max(1, Math.ceil(matches.length / designPageSize));
  const page = Math.min(Math.max(1, requested), pageCount);
  const offset = (page - 1) * designPageSize;
  return { pageCount, page, offset, visibleDrafts: matches.slice(offset, offset + designPageSize) };
}

export function designPageNumbers(page: number, count: number) {
  const pages = [...new Set([1, page - 1, page, page + 1, count])].filter((number) => number >= 1 && number <= count).sort((a, b) => a - b);
  return pages.flatMap<number | string>((number, index) => index && number - pages[index - 1] > 1 ? [`gap-${number}`, number] : [number]);
}

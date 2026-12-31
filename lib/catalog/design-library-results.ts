export const designPageSize = 4;
export const searchableDesignText = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("đ", "d")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

export function matchingDesigns<
  T extends { title: string; presentation: { status: string } },
>(designs: readonly T[], query: string, status: string) {
  const words = searchableDesignText(query).trim().split(/\s+/);
  return designs.filter((design) => {
    if (status && design.presentation.status !== status) return false;
    const text = searchableDesignText(
      design.title + " " + design.presentation.status,
    );
    return words.every((word) => text.includes(word));
  });
}

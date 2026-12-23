export function cartBadgeLabel(count: number) {
  return count <= 0 ? "" : count > 99 ? "99+" : String(count);
}

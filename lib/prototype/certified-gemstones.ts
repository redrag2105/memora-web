import type { CatalogGemstone } from "../../types/catalog";
import type { PrototypeOrderRecord } from "./orders";

const hour = 60 * 60_000;
const holdDuration = hour / 4;
const reservationDuration = 7 * 24 * hour;

// Individually tracked units for the prototype catalog's single center-stone slot.
export const certifiedGemstones = [
  { id: "certified-mm-001", type: "Lab Diamond", carat: 0.08, cut: "Round", color: "#f4f7ff", clarity: "VS1",
    certificationCode: "MEM-DEMO-001", price: 1_650_000, isAvailable: true, renderConfig: "" },
  { id: "certified-mm-002", type: "Lab Diamond", carat: 0.08, cut: "Round", color: "#f4f7ff", clarity: "VVS2",
    certificationCode: "MEM-DEMO-002", price: 1_850_000, isAvailable: true, renderConfig: "" },
  { id: "certified-mm-003", type: "Blue Sapphire", carat: 0.1, cut: "Round", color: "#3d5a8a", clarity: "Eye clean",
    certificationCode: "MEM-DEMO-003", price: 1_390_000, isAvailable: true, renderConfig: "" },
] satisfies CatalogGemstone[];

export function isCertifiedStoneId(id: string) {
  return id.startsWith("certified-");
}

export function isKnownCertifiedStone(id: string) {
  return certifiedGemstones.some((stone) => stone.id === id);
}

export type CertifiedSelection = {
  ringId: string;
  stoneId: string;
  certificate: string;
  price: number;
};

export type CertifiedReservation = {
  stones: CertifiedSelection[];
  state: "held" | "reserved";
  heldAt: number;
  reservedAt?: number;
  expiresAt: number;
};

export function certifiedTermsMatch(expected: readonly CertifiedSelection[] = [], quoted: readonly CertifiedSelection[] = []) {
  return expected.length === quoted.length && expected.every((selection) => quoted.some((line) =>
    line.ringId === selection.ringId && line.stoneId === selection.stoneId &&
    line.certificate === selection.certificate && line.price === selection.price));
}

type InventoryOrder = Pick<PrototypeOrderRecord, "id" | "certifiedReservation" | "plain" | "personalized">;
type ConfiguredRing = { id: string; design: { productId: string; gemstone: string } };

export function certifiedSelections(
  rings: readonly ConfiguredRing[],
  catalog: (productId: string) => readonly CatalogGemstone[] | null | undefined,
): CertifiedSelection[] {
  const selected: CertifiedSelection[] = [];
  for (const { id, design } of rings) {
    if (!isCertifiedStoneId(design.gemstone)) continue;
    const unit = catalog(design.productId)?.find(({ id }) => id === design.gemstone);
    if (!unit || !isKnownCertifiedStone(unit.id) || !unit.isAvailable) {
      throw new Error("Choose an available certified gemstone compatible with this ring.");
    }
    if (selected.some(({ stoneId }) => stoneId === unit.id)) {
      throw new Error("Choose a different certified gemstone for each ring.");
    }
    selected.push({ ringId: id, stoneId: unit.id, certificate: unit.certificationCode, price: unit.price });
  }
  return selected;
}

export function certifiedReservationLocked({ plain, personalized }: InventoryOrder) {
  return Boolean(plain?.productionLock || plain?.productionStartedAt || personalized?.productionLock);
}

export function certifiedReservationReleased({ plain }: InventoryOrder) {
  const cancellation = plain?.cancellations?.at(-1);
  if (cancellation?.decision?.result !== "approved") return false;
  return cancellation.decision.stage === "before-lock" || (!!cancellation.closure && !plain?.productionStartedAt);
}

export function activeCertifiedStoneIds(orders: readonly InventoryOrder[], at: number, exceptOrderId?: string) {
  const ids = new Set<string>();
  for (const order of orders) {
    if (order.id === exceptOrderId || certifiedReservationReleased(order)) continue;
    const lockedStones = (order.plain?.productionLock ?? order.personalized?.productionLock)?.certifiedStones;
    const reservation = order.certifiedReservation;
    const current = reservation && (at < reservation.expiresAt || certifiedReservationLocked(order)) ? reservation.stones : [];
    for (const stone of lockedStones ?? current) ids.add(stone.stoneId);
  }
  return ids;
}

export function certifiedAvailabilityIssue(stones: CertifiedSelection[], busy: ReadonlySet<string>) {
  const taken = stones.find(({ stoneId }) => busy.has(stoneId));
  return taken ? `Certified gemstone ${taken.certificate} is no longer available. Choose another gemstone before continuing.` : undefined;
}

function ensureAvailable(stones: CertifiedSelection[], orders: readonly InventoryOrder[], orderId: string, at: number) {
  const issue = certifiedAvailabilityIssue(stones, activeCertifiedStoneIds(orders, at, orderId));
  if (issue) throw new Error(issue);
}

export function createCertifiedHold(stones: CertifiedSelection[], orders: readonly InventoryOrder[], orderId: string, at: number) {
  if (!stones.length) return;
  ensureAvailable(stones, orders, orderId, at);
  return { stones, state: "held", heldAt: at, expiresAt: at + holdDuration } satisfies CertifiedReservation;
}

export function reserveCertifiedStones(
  reservation: CertifiedReservation | undefined, orders: readonly InventoryOrder[], id: string, at: number,
): CertifiedReservation | undefined {
  if (!reservation) return;
  ensureAvailable(reservation.stones, orders, id, at);
  if (reservation.state === "reserved" && at < reservation.expiresAt) return reservation;
  return { ...reservation, state: "reserved", reservedAt: at, expiresAt: at + reservationDuration };
}

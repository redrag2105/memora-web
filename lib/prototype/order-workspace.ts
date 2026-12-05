import type { PrototypeDesignDraft, SourcePlan } from "./design-draft";
import { loadGuestContact, type GuestContact } from "./guest-contact";
import { isAllNoneSelection, orderRequiresSourcePlan, resolveOrderSourcePlan } from "./order-policy";
import type { PlainFulfillment } from "./plain-order";
import {
  legacyStorageKey,
  readAndMigrateStorageValue,
  storageKey as brandStorageKey,
} from "@/lib/brand";

export type PrototypeOrderWorkspace = {
  version: 3;
  sourcePlan: SourcePlan | null;
  depositPaid: boolean;
  contact: GuestContact | null;
  fulfillment?: PlainFulfillment;
};

function storageKey(orderId: string): string {
  return `${brandStorageKey("prototype.order")}.${orderId}.workspace`;
}

function legacyWorkspaceKey(orderId: string): string {
  return `${legacyStorageKey("prototype.order")}.${orderId}.workspace`;
}

export { orderRequiresSourcePlan };

export function createPrototypeOrderWorkspace(
  orderId: string,
  selection: PrototypeDesignDraft,
): PrototypeOrderWorkspace {
  const sourcePlan = resolveOrderSourcePlan(selection, null);
  const legacyDepositPaid =
    typeof window !== "undefined" &&
    !isAllNoneSelection(selection) &&
    !orderRequiresSourcePlan(selection) &&
    readAndMigrateStorageValue(
      window.localStorage,
      `${brandStorageKey("prototype.order")}.${orderId}.deposit`,
      [`${legacyStorageKey("prototype.order")}.${orderId}.deposit`],
    ) === "paid";

  return {
    version: 3,
    sourcePlan,
    depositPaid: legacyDepositPaid,
    contact: loadGuestContact(),
  };
}

export function withPrototypeOrderSourcePlan(
  workspace: PrototypeOrderWorkspace,
  sourcePlan: SourcePlan,
): PrototypeOrderWorkspace {
  return {
    ...workspace,
    sourcePlan,
    depositPaid: false,
  };
}

export function loadPrototypeOrderWorkspace(
  orderId: string,
  selection: PrototypeDesignDraft,
): PrototypeOrderWorkspace {
  const fallback = createPrototypeOrderWorkspace(orderId, selection);
  if (typeof window === "undefined") return fallback;

  try {
    const raw = readAndMigrateStorageValue(
      window.localStorage,
      storageKey(orderId),
      [legacyWorkspaceKey(orderId)],
    );
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as {
      version?: number;
      sourcePlan?: SourcePlan | null;
      depositPaid?: boolean;
      contact?: GuestContact | null;
      fulfillment?: PlainFulfillment;
    };
    if (parsed.version !== 3) return fallback;

    const sourcePlan = resolveOrderSourcePlan(selection, parsed.sourcePlan ?? null);

    return {
      version: 3,
      sourcePlan,
      contact: parsed.contact ?? fallback.contact,
      fulfillment: parsed.fulfillment,
      depositPaid:
        isAllNoneSelection(selection) || (orderRequiresSourcePlan(selection) && !sourcePlan)
          ? false
          : Boolean(parsed.depositPaid),
    };
  } catch {
    return fallback;
  }
}

export function savePrototypeOrderWorkspace(
  orderId: string,
  workspace: PrototypeOrderWorkspace,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(orderId), JSON.stringify(workspace));
  } catch {
    // Keep the prototype usable when local storage is unavailable.
  }
}

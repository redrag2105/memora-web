import type { PrototypeDesignDraft, SourcePlan } from "./design-draft";

export type PrototypeOrderWorkspace = {
  version: 3;
  sourcePlan: SourcePlan | null;
  depositPaid: boolean;
};

function storageKey(orderId: string): string {
  return `bioring.prototype.order.${orderId}.workspace`;
}

export function orderRequiresSourcePlan(
  selection: PrototypeDesignDraft,
): boolean {
  const [first, second] = selection.items;
  return Boolean(
    second &&
    first.design.package &&
    first.design.package === second.design.package,
  );
}

function defaultOrderSourcePlan(
  selection: PrototypeDesignDraft,
): SourcePlan | null {
  const [first, second] = selection.items;
  if (
    second?.design.package &&
    first.design.package &&
    first.design.package !== second.design.package
  ) {
    return "separate";
  }
  return null;
}

export function createPrototypeOrderWorkspace(
  orderId: string,
  selection: PrototypeDesignDraft,
): PrototypeOrderWorkspace {
  const sourcePlan = defaultOrderSourcePlan(selection);
  const legacyDepositPaid =
    typeof window !== "undefined" &&
    !orderRequiresSourcePlan(selection) &&
    window.localStorage.getItem(
      `bioring.prototype.order.${orderId}.deposit`,
    ) === "paid";

  return {
    version: 3,
    sourcePlan,
    depositPaid: legacyDepositPaid,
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
    const raw = window.localStorage.getItem(storageKey(orderId));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as {
      version?: number;
      sourcePlan?: SourcePlan | null;
      depositPaid?: boolean;
    };
    if (parsed.version !== 3) return fallback;

    const sourcePlan = parsed.sourcePlan ?? fallback.sourcePlan;

    return {
      version: 3,
      sourcePlan,
      depositPaid:
        orderRequiresSourcePlan(selection) && !sourcePlan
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

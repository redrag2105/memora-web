import { accountOrderStatusHref } from "../account-orders.ts";
import { emptyCreative, hasCreativeWork, presetDesignRequests, restoreCreativeByRing } from "./atelier-creative-state.ts";
import { deleteOriginalDesign, listOriginalDesigns, originalDesignId, originalDesignStorageKey, originalDesignTitleLimit, readOriginalDesign, saveOriginalDesign } from "./original-design-draft.ts";
import { deleteSavedPresetDesign, initialRingId, listSavedPresetDesigns, readStudioDraft, savedPresetScope, studioDraftKey, writeStudioDraft } from "./studio-draft.ts";

type OriginalRecord = ReturnType<typeof listOriginalDesigns>[number];
type PresetRecord = ReturnType<typeof listSavedPresetDesigns>[number];

export type DesignIdentity = Readonly<{ owner: string; key: string }>;
type DevicePersistence = { kind: "recovery" } | { kind: "saved"; savedAt: number };
type DeviceVersion = Readonly<{ updatedAt: number; selectedShapeId?: string }>;

// Only an authorized source that binds the exact design revision to the order item may supply this.
export type VerifiedDesignOrder = Readonly<{
  design: DesignIdentity;
  configurationRevision: string;
  orderId: string;
  ringId: string;
}>;

type DesignLifecycle = {
  archived: boolean;
  currentWork: boolean;
  activeCommerce?: "purchase" | "request" | "quote";
  orders: readonly VerifiedDesignOrder[];
};

export function designLifecycle(identity: DesignIdentity, state: Omit<DesignLifecycle, "orders">,
  verifiedOrders: readonly VerifiedDesignOrder[] = []): DesignLifecycle {
  return { ...state, orders: verifiedOrders.flatMap((order) =>
    order.design.owner === identity.owner && order.design.key === identity.key
      ? [{ ...order, design: { ...order.design } }] : []) };
}

export function designInScope(lifecycle: DesignLifecycle, scope: "all" | "in-progress" | "ordered" | "archive") {
  switch (scope) {
    case "all": return !lifecycle.archived;
    case "in-progress": return !lifecycle.archived && (lifecycle.currentWork || Boolean(lifecycle.activeCommerce));
    case "ordered": return lifecycle.orders.length > 0;
    case "archive": return lifecycle.archived;
  }
}

export function designOrderHref(order: VerifiedDesignOrder) {
  return accountOrderStatusHref({ page: 1, orderId: order.orderId, ringId: order.ringId });
}

type DeviceDesignBase = {
  identity: DesignIdentity;
  businessType: "Preset" | "Custom";
  persistence: DevicePersistence;
  deviceVersion: DeviceVersion;
  lifecycle: DesignLifecycle;
  reviewOptions: boolean;
};

type DeviceDesign = DeviceDesignBase & (
  { origin: "From idea"; record: OriginalRecord } |
  { origin: "From preset"; record: PresetRecord; requestsByRing: Map<string, ReturnType<typeof presetDesignRequests>["applied"]> }
);

function devicePersistence(savedAt?: number): DevicePersistence {
  return savedAt === undefined ? { kind: "recovery" } : { kind: "saved", savedAt };
}

export function readDeviceDesignLibrary(storage: Storage, owner: string): DeviceDesign[] {
  // Account library must not adopt private guest Studio records.
  if (owner === "guest") return [];

  const originals = listOriginalDesigns(storage, owner).map((record): DeviceDesign => {
    const identity = { owner, key: `original:${record.id}` };
    return {
      identity, origin: "From idea", businessType: "Custom", record,
      persistence: devicePersistence(record.savedAt),
      deviceVersion: { updatedAt: record.updatedAt, selectedShapeId: record.draft.shapeSession?.selectedId },
      lifecycle: designLifecycle(identity, { archived: false, currentWork: true }),
      reviewOptions: false,
    };
  });

  const presets = listSavedPresetDesigns(storage, owner).map((source): DeviceDesign => {
    const { record, scope, design } = source;
    const identity = { owner, key: `preset:${scope.templateId}:${design}` };
    const { workspace } = record;
    const creative = restoreCreativeByRing(workspace, initialRingId);
    const editableRings = workspace.rings.filter(({ kind }) => kind === "design");
    const requestsByRing = new Map(editableRings.map(({ id }) =>
      [id, presetDesignRequests(creative[id] ?? emptyCreative).applied]));
    const custom = Array.from(requestsByRing.values()).some((requests) => requests.length > 0);
    return {
      identity, origin: "From preset", businessType: custom ? "Custom" : "Preset", record: source, requestsByRing,
      persistence: devicePersistence(record.savedAt), deviceVersion: { updatedAt: record.updatedAt },
      lifecycle: designLifecycle(identity, { archived: false, currentWork: editableRings.length > 0 }),
      reviewOptions: editableRings.some(({ configuration }) => {
        const review = configuration?.review;
        return Boolean(review?.sizeUnverified || review?.stonesUnverified || review?.certificates.length);
      }),
    };
  });

  return [...originals, ...presets].sort((a, b) => b.deviceVersion.updatedAt - a.deviceVersion.updatedAt);
}

export function deviceDesignPresentation({ persistence, reviewOptions }: DeviceDesign) {
  if (persistence.kind === "recovery") return { status: "Recovered draft", action: "Resume design" } as const;
  if (reviewOptions) return { status: "Review options", action: "Review options" } as const;
  return { status: "Draft", action: "Continue designing" } as const;
}

export function canManageDeviceDesign({ lifecycle, origin, record }: DeviceDesign) {
  return !lifecycle.orders.length && !lifecycle.activeCommerce &&
    (origin === "From idea" || record.record.workspace.rings.every((ring) => ring.kind === "design" && !ring.checkCart));
}

export function canDuplicateDeviceDesign(design: DeviceDesign) {
  if (design.origin !== "From preset" || design.businessType !== "Preset" ||
      design.persistence.kind !== "saved" || !canManageDeviceDesign(design)) return false;
  const { workspace } = design.record.record;
  const [ring] = workspace.rings;
  return workspace.rings.length === 1 && ring.kind === "design" && !ring.keepsakeDesignId && !workspace.creativeBrief &&
    !Object.values(workspace.creativeByRing ?? {}).some(hasCreativeWork) &&
    ring.configuration.package === "NONE" && !ring.configuration.includeMemory && !ring.configuration.signaturePreferences &&
    !ring.configuration.textEngraving && !ring.configuration.review &&
    ring.configuration.stones.every(({ certifiedGemstoneId }) => !certifiedGemstoneId);
}

export function renameDeviceDesign(storage: Storage, design: DeviceDesign, verifiedOwner: string, name: string) {
  const title = name.trim();
  if (verifiedOwner !== design.identity.owner || !canManageDeviceDesign(design) || !title ||
      title.length > (design.origin === "From idea" ? originalDesignTitleLimit : 160)) return false;
  const now = Date.now();
  const updated = Math.max(now, design.deviceVersion.updatedAt + 1);
  if (design.origin === "From idea") {
    const current = readOriginalDesign(storage, verifiedOwner, design.record.id, now);
    if (!current || current.updatedAt !== design.deviceVersion.updatedAt) return false;
    saveOriginalDesign(storage, verifiedOwner, current.id, { ...current.draft, title }, updated);
    return readOriginalDesign(storage, verifiedOwner, current.id, updated)?.draft.title === title;
  }
  const { scope } = design.record;
  const { record } = readStudioDraft(storage, scope, now);
  return Boolean(record && record.updatedAt === design.deviceVersion.updatedAt &&
    writeStudioDraft(storage, scope, { ...record.workspace, title }, updated, true) &&
    readStudioDraft(storage, scope, updated).record?.workspace.title === title);
}

export function duplicateDeviceDesign(storage: Storage, design: DeviceDesign, verifiedOwner: string, newId: string) {
  if (verifiedOwner !== design.identity.owner || design.origin !== "From preset" || !canDuplicateDeviceDesign(design) ||
      !originalDesignId.safeParse(newId).success) return;
  const { scope } = design.record;
  const { record } = readStudioDraft(storage, scope);
  if (!record || record.updatedAt !== design.deviceVersion.updatedAt) return;
  const ring = record.workspace.rings[0];
  const target = savedPresetScope(verifiedOwner, scope.templateId, newId);
  if (target.savedId !== newId || storage.getItem(studioDraftKey(target)) !== null) return;
  const title = `${(record.workspace.title ?? "Preset ring design").slice(0, 153)} (copy)`;
  const copy = { templateId: scope.templateId, title, active: ring.id, rings: [ring] };
  if (writeStudioDraft(storage, target, copy, Date.now(), true, true) && readStudioDraft(storage, target).record?.workspace.title === title) {
    return `preset:${scope.templateId}:${newId}`;
  }
}

// Future commerce mutations must retain their exact command binding across dispatch and readback.
export type DesignMutationOutcome<Binding, Receipt> =
  | { state: "pending"; binding: Binding }
  | { state: "confirmed"; binding: Binding; receipt: Receipt }
  | { state: "error"; binding: Binding; reason: "conflict" | "rejected" }
  | { state: "unknown"; binding: Binding };

export function deleteDeviceDesign(storage: Storage, design: DeviceDesign, verifiedOwner: string):
  DesignMutationOutcome<DesignIdentity & DeviceVersion, "deleted-on-device"> {
  const binding = { ...design.identity, ...design.deviceVersion };
  if (binding.owner !== verifiedOwner || !canManageDeviceDesign(design)) return { state: "error", binding, reason: "rejected" };
  try {
    const key = design.origin === "From idea" ? originalDesignStorageKey(binding.owner, design.record.id) : studioDraftKey(design.record.scope);
    const deleted = design.origin === "From idea"
      ? deleteOriginalDesign(storage, binding.owner, design.record.id, binding.updatedAt)
      : deleteSavedPresetDesign(storage, design.record.scope, binding.updatedAt);
    if (!deleted) return { state: "error", binding, reason: "conflict" };
    if (storage.getItem(key) === null) return { state: "confirmed", binding, receipt: "deleted-on-device" };
    return { state: "unknown", binding };
  } catch {
    return { state: "unknown", binding };
  }
}

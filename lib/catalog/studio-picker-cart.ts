import { accountSessionChanged, getAccountSessionChannel, withCurrentAccountSession } from "../account-client";
import { getGuestSessionChannel, guestSessionChanged, guestSessionRestarted } from "../guest-session-client";
import { accountCartViewSchema, type AccountCartView } from "./account-cart";
import type { GuestCart } from "./guest-cart";
import { GuestCartRequestError, guestCartSession, loadGuestCart } from "./guest-cart-client";
import { cartPickerInvalidated, guestCartClaimCompleted, guestCartReloadRequested } from "./guest-cart-concurrency";
import { publicRingPackageNames, storefrontTemplateCodeSchema } from "./public-catalog";
import { retailCarePlanLabel } from "./retail-care-plan";
import type { DesignPreviewDescriptor } from "./design-thumbnail";

export type StudioSavedRing = {
  draftId: string;
  templateCode?: string;
  name: string;
  material: string;
  size: string;
  packageLabel: string;
  price: number;
  gemstone?: string;
  memory?: string;
  care?: string;
  issue?: string;
  certificateIds?: string[];
  preview?: DesignPreviewDescriptor;
};

const stoneSummary = (count: number) => count === 0 ? "Without gemstone" : count === 1 ? "1 gemstone" : `${count} gemstones`;
const stockIssue = (inStock?: boolean) => inStock === false ? "This saved ring is out of stock. Check your cart." : undefined;

type CartRead = { rings: StudioSavedRing[]; owner: string } & (
  { scope: "guest"; cart: GuestCart; sessionExpiresAt: number } | { scope: "account"; cart: AccountCartView }
);

function guestRead(cart: GuestCart): CartRead | undefined {
  const session = guestCartSession(cart);
  if (!session) return;
  return { scope: "guest", owner: session.owner, sessionExpiresAt: session.expiresAt, cart, rings: cart.items.map((item) => ({
      draftId: item.draftId, name: item.templateName, material: item.materialName, preview: item.preview,
      templateCode: storefrontTemplateCodeSchema.safeParse(item.templateCode).data,
      size: String(item.targetSize), packageLabel: publicRingPackageNames[item.configuration?.personalizationPackage ?? "NONE"],
      price: item.estimatedPrice,
      gemstone: item.configuration ? stoneSummary(item.configuration.gemstoneSelections.length) : undefined,
      memory: item.configuration && item.configuration.personalizationPackage !== "NONE" ? (item.configuration.memoryEnabled ? "Included" : "Declined") : undefined,
      care: item.maintenancePlan ? retailCarePlanLabel : "None",
      issue: stockIssue(item.inStock),
      certificateIds: item.configuration?.gemstoneSelections.flatMap(({ certifiedGemstoneId }) => certifiedGemstoneId ? [certifiedGemstoneId] : []),
  })) };
}

function accountRead(owner: string, view: AccountCartView): CartRead {
  return { scope: "account", owner, cart: view, rings: view.cart.items.map((item) => ({
      draftId: item.draftId, name: item.templateName, material: item.materialName, templateCode: item.templateCode, preview: item.preview,
      size: String(item.targetSize), packageLabel: publicRingPackageNames[item.personalizationPackage],
      price: item.estimatedPrice,
      gemstone: stoneSummary(item.gemstoneCount),
      memory: item.personalizationPackage !== "NONE" ? (item.memoryEnabled ? "Included" : "Declined") : undefined,
      care: item.hasMaintenance ? retailCarePlanLabel : "None",
      issue: stockIssue(item.inStock),
  })) };
}

async function loadSavedRings(signal: AbortSignal, revision: number): Promise<CartRead | undefined> {
  return withCurrentAccountSession(async (session) => {
    signal.throwIfAborted();
    const prior = snapshot.value;
    if (revision === cartRevision && prior &&
      (session.state === "signed-in" ? prior.scope !== "account" || prior.owner !== session.account.id : prior.scope !== "guest")) {
      publish({ status: "loading" });
    }
    if (session.state === "signed-out") {
      // A badge read must not create a guest session for a browsing visitor.
      try { return guestRead(await loadGuestCart(signal)); }
      catch (error) {
        if (error instanceof GuestCartRequestError && (error.status === 401 || error.code === "cart-expired")) return;
        throw error;
      }
    }
    const response = await fetch("/api/account/cart", { signal, cache: "no-store" });
    if (response.status === 401 || response.status === 403) {
      if (revision === cartRevision) publish({ status: "unavailable" });
    }
    if (!response.ok) throw new Error("Cart unavailable");
    return accountRead(session.account.id, accountCartViewSchema.parse(await response.json()));
  });
}

type CartSnapshot = {
  status: "resolving" | "loading" | "ready" | "revalidating" | "unavailable";
  value?: CartRead;
  ids?: readonly string[];
  change: number;
};
const initial: CartSnapshot = { status: "resolving", change: 0 };
let snapshot = initial;
let expiresAt = 0;
let request: { controller: AbortController; result: Promise<CartRead | undefined> } | undefined;
let watching = false;
let cartRevision = 0;
let sessionRevision = 0;
let refreshTimer: number | undefined;
let sessionTimer: number | undefined;
let changes: BroadcastChannel | undefined;
const listeners = new Set<() => void>();

function publish(next: Omit<CartSnapshot, "change">) {
  const sameOwner = next.value?.scope === snapshot.value?.scope && next.value?.owner === snapshot.value?.owner;
  const change = sameOwner && snapshot.ids && next.ids && snapshot.ids.length !== next.ids.length ? snapshot.change + 1 : snapshot.change;
  snapshot = { ...next, change };
  listeners.forEach((listener) => listener());
}

function cancelRead() {
  cartRevision++;
  request?.controller.abort();
  request = undefined;
}

function scheduleRead() {
  expiresAt = 0;
  window.clearTimeout(refreshTimer);
  refreshTimer = window.setTimeout(() => {
    if (listeners.size) void readStudioCart().catch(() => undefined);
  }, 100);
}

function invalidate() {
  cancelRead();
  scheduleRead();
}

function resetSession() {
  sessionRevision++;
  cancelRead();
  window.clearTimeout(sessionTimer);
  publish({ status: "resolving" });
  scheduleRead();
}

function watchCart() {
  if (watching) return;
  watching = true;
  window.addEventListener(cartPickerInvalidated, invalidate);
  window.addEventListener(guestCartReloadRequested, notifyCartChanged);
  window.addEventListener(accountSessionChanged, resetSession);
  const resetGuest = () => { if (snapshot.value?.scope !== "account") resetSession(); };
  window.addEventListener(guestSessionRestarted, resetGuest);
  window.addEventListener("pageshow", ({ persisted }) => { if (persisted) resetSession(); });
  window.addEventListener("focus", () => { if (listeners.size && Date.now() >= expiresAt) void readStudioCart().catch(() => undefined); });
  getAccountSessionChannel()?.addEventListener("message", ({ data }) => { if (data === accountSessionChanged) resetSession(); });
  getGuestSessionChannel()?.addEventListener("message", ({ data }) => {
    if (data === guestSessionChanged) resetGuest();
    if (data === guestCartClaimCompleted) invalidate();
  });
  if (typeof BroadcastChannel !== "undefined") {
    changes = new BroadcastChannel("memora-cart-changes");
    changes.addEventListener("message", ({ data }) => { if (data === "changed") invalidate(); });
  }
}

export function peekCartRead() {
  const value = snapshot.value;
  return value?.scope === "guest" && value.sessionExpiresAt <= Date.now() ? undefined : value;
}

function remember(value: CartRead, revision: number) {
  if (cartRevision !== revision) return false;
  expiresAt = Date.now() + 45_000;
  window.clearTimeout(sessionTimer);
  if (value.scope === "guest") {
    sessionTimer = window.setTimeout(resetSession, Math.min(2_147_483_647, Math.max(0, value.sessionExpiresAt - Date.now())));
  }
  publish({ value, ids: [...new Set(value.rings.map(({ draftId }) => draftId))], status: "ready" });
  return true;
}

export function rememberAccountCartRead(owner: string, view: AccountCartView, revision: number) {
  return remember(accountRead(owner, view), revision);
}

export function rememberGuestCartRead(cart: GuestCart, revision: number) {
  const value = guestRead(cart);
  if (!value || snapshot.value?.scope === "account") return false;
  return remember(value, revision);
}

export function watchStudioCart() {
  watchCart();
  return cartRevision;
}

export function readStudioCart(fresh = false) {
  const revision = watchStudioCart();
  if (request) return request.result;
  if (!fresh && Date.now() < expiresAt) return Promise.resolve(snapshot.value);
  publish({ ...snapshot, status: snapshot.ids ? "revalidating" : "loading" });
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 25_000);
  const result = loadSavedRings(controller.signal, revision).then((value) => {
    controller.signal.throwIfAborted();
    if (value) remember(value, revision);
    else if (revision === cartRevision) {
      expiresAt = Date.now() + 45_000;
      publish({ status: "unavailable" });
    }
    return value;
  }).catch((error: unknown) => {
    if (revision === cartRevision) publish({ ...snapshot, status: "unavailable" });
    throw error;
  }).finally(() => {
    clearTimeout(timeout);
    if (request?.controller === controller) request = undefined;
  });
  request = { controller, result };
  return result;
}

export async function preloadStudioCart() {
  return (await readStudioCart())?.rings ?? [];
}

export const getCartSnapshot = () => snapshot;
export const getServerCartSnapshot = () => initial;
export function subscribeCart(listener: () => void) {
  watchCart();
  listeners.add(listener);
  queueMicrotask(() => { if (listeners.has(listener)) void readStudioCart().catch(() => undefined); });
  return () => { listeners.delete(listener); };
}

export function notifyCartChanged() {
  watchCart();
  invalidate();
  changes?.postMessage("changed");
}

export function cartMutationScope(scope: CartRead["scope"], owner?: string) {
  watchCart();
  return { scope, owner: owner ?? (snapshot.value?.scope === scope ? snapshot.value.owner : undefined), sessionRevision, cartRevision };
}

export function confirmCartIds(actor: ReturnType<typeof cartMutationScope>, { add = [], remove = [] }: {
  add?: readonly string[]; remove?: readonly string[];
} = {}) {
  if (actor.sessionRevision !== sessionRevision) return;
  cancelRead();
  const { value, ids } = snapshot;
  if (actor.owner && value?.scope === actor.scope && value.owner === actor.owner && ids) {
    const remaining = ids.filter((id) => !remove.includes(id));
    publish({ value, ids: [...new Set([...remaining, ...add])], status: "revalidating" });
  } else if (actor.owner && value?.scope === actor.scope && value.owner !== actor.owner) {
    publish({ status: "resolving" });
  }
  scheduleRead();
  changes?.postMessage("changed");
}

export function confirmAccountCart(actor: ReturnType<typeof cartMutationScope>, view: AccountCartView) {
  if (actor.scope !== "account" || !actor.owner || actor.sessionRevision !== sessionRevision) return;
  if (actor.cartRevision !== cartRevision) {
    notifyCartChanged();
    return;
  }
  cancelRead();
  rememberAccountCartRead(actor.owner, view, cartRevision);
  scheduleRead();
  changes?.postMessage("changed");
}

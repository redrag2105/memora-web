import { accountSessionChanged, getAccountSessionChannel, withCurrentAccountSession } from "../account-client";
import { ensureGuestSession, getGuestSessionChannel, guestSessionChanged } from "../guest-session-client";
import { accountCartViewSchema, type AccountCartView } from "./account-cart";
import type { GuestCart } from "./guest-cart";
import { loadGuestCart } from "./guest-cart-client";
import { cartPickerInvalidated, guestCartReloadRequested, studioCartSettled } from "./guest-cart-concurrency";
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

type CartRead = { rings: StudioSavedRing[] } & (
  { scope: "guest"; cart: GuestCart } | { scope: "account"; owner: string; cart: AccountCartView }
);

function guestRead(cart: GuestCart): CartRead {
  return { scope: "guest", cart, rings: cart.items.map((item) => ({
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

async function loadSavedRings(signal: AbortSignal): Promise<CartRead> {
  return withCurrentAccountSession(async (session) => {
    if (session.state === "signed-out") {
      await ensureGuestSession(signal);
      return guestRead(await loadGuestCart(signal));
    }
    const response = await fetch("/api/account/cart", { signal, cache: "no-store" });
    if (!response.ok) throw new Error("Cart unavailable");
    return accountRead(session.account.id, accountCartViewSchema.parse(await response.json()));
  });
}

let snapshot: { value: CartRead; expiresAt: number } | undefined;
let request: { controller: AbortController; result: Promise<StudioSavedRing[]> } | undefined;
let watching = false;
let cartRevision = 0;

function invalidate() {
  cartRevision++;
  snapshot = undefined;
  request?.controller.abort();
  request = undefined;
}

export function studioPickerCartRevision() {
  return cartRevision;
}

function watchCart() {
  if (watching) return;
  watching = true;
  window.addEventListener(cartPickerInvalidated, invalidate);
  window.addEventListener(guestCartReloadRequested, invalidate);
  window.addEventListener(accountSessionChanged, invalidate);
  window.addEventListener(studioCartSettled, invalidate);
  window.addEventListener("pageshow", ({ persisted }) => { if (persisted) invalidate(); });
  getAccountSessionChannel()?.addEventListener("message", ({ data }) => { if (data === accountSessionChanged) invalidate(); });
  getGuestSessionChannel()?.addEventListener("message", ({ data }) => { if (data === guestSessionChanged) invalidate(); });
}

export function peekStudioCart() {
  return peekCartRead()?.rings;
}

export function peekCartRead() {
  return snapshot && snapshot.expiresAt > Date.now() ? snapshot.value : undefined;
}

function remember(value: CartRead, revision: number) {
  if (cartRevision === revision) snapshot = { value, expiresAt: Date.now() + 45_000 };
}

export function rememberAccountCartRead(owner: string, view: AccountCartView, revision: number) {
  remember(accountRead(owner, view), revision);
}

export function rememberGuestCartRead(cart: GuestCart, revision: number) {
  remember(guestRead(cart), revision);
}

export function watchStudioCart() {
  watchCart();
  return cartRevision;
}

export function preloadStudioCart() {
  const revision = watchStudioCart();
  const cached = peekStudioCart();
  if (cached) return Promise.resolve(cached);
  if (request) return request.result;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15_000);
  const result = loadSavedRings(controller.signal).then((value) => {
    controller.signal.throwIfAborted();
    remember(value, revision);
    return value.rings;
  }).finally(() => {
    clearTimeout(timeout);
    if (request?.controller === controller) request = undefined;
  });
  request = { controller, result };
  return result;
}

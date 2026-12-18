"use client";

import { ArrowUpRight, AudioLines, Check, ChevronRight, CircleAlert, CircleSlash2, Fingerprint, Headphones, LoaderCircle, ShieldCheck, ShoppingBag, Sparkles, Truck } from "lucide-react";
import Image from "next/image";
import { Collapsible } from "radix-ui";
import { toast } from "sonner";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Button } from "@/components/ui/button";
import { CollectionFooter } from "@/components/collection/collection-footer";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import type { CollectionProduct, CollectionSlide } from "@/components/collection/collection-data";
import { CertifiedStonePicker } from "@/components/collection/certified-stone-picker";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { addStudioCartRings } from "@/components/shop/designer/studio-cart-add";
import { accountSignInHref } from "@/lib/account-destination";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import { gemstoneSwatchColor, type GemstonePreview } from "@/lib/catalog/gemstone-preview";
import { estimateFirstDeposit } from "@/lib/catalog/cart-checkout-quote";
import type { GemstoneChoice } from "@/lib/catalog/gemstone-selection";
import { publicRingPackageNames, publicRingPackageSchema, publicRingTemplateIdSchema, type PublicCatalogMaterial, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { presetMetalPreviewColor } from "@/lib/catalog/ring-model-options";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { compatiblePresetStone, decodePresetStones, encodePresetStones, presetStonesForVariant, presetVariant, type PresetCatalog, type PresetMaterial,
  type PresetVariant } from "@/lib/catalog/preset-configuration";
import { studioGemstonePositions, type StudioGemstonePosition } from "@/lib/catalog/studio-gemstones";
import { cartCheckoutHref, studioCartHref, studioRingSchema } from "@/lib/catalog/studio-retail";
import { presetCheckoutDraftParam, rememberPresetCheckout } from "@/lib/catalog/preset-checkout-return";
import { isStudioSize, studioSizeNumber } from "@/lib/catalog/studio-size";
import { formatVND } from "@/lib/formatters";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { reportQuoteTiming } from "@/lib/catalog/quote-timing";
import { ProductDetailNotes, type RelatedPreset } from "./product-detail-notes";
import { PresetProductMedia, type PresetModel } from "./preset-product-media";
import { PresetSizeWheel } from "./preset-size-wheel";
import { MemoryDiscoveryDrawer } from "./memory-discovery-drawer";
import { MobilePurchaseJump, PresetConsultation, type PresetContactChannels } from "./preset-shopping-services";
import { useLunarCampaign } from "@/components/ui/lunar-campaign";
import { LunarPreviewFigures, LunarTicketHeader } from "@/components/ui/lunar-ticket";
import { lunarPreviewPrice } from "@/lib/ui/lunar-campaign";
import { usePresetQuote } from "./use-preset-quote";
import { usePresetMediaFit } from "./use-preset-media-fit";
import { PresetCheckoutEditError, savePresetCheckoutEdit, usePresetCheckoutEdit } from "./use-preset-checkout-edit";
import styles from "./preset-product.module.css";

type Configuration = { variantId: string | undefined; size: string; stones: GemstoneChoice[]; package?: PublicRingPackage; memoryEnabled: boolean };
type PurchaseIssue = { text: string; draftId?: string; key?: string; inspectCart?: boolean; canCheckout?: boolean;
  retry?: PurchaseMode; reviewOptions?: boolean; signIn?: boolean };
type PurchaseMode = "checkout" | "bag";
type PriceApproval = { key: string; mode: PurchaseMode; total: number };

const packageOrder = ["NONE", "FINGERPRINT", "SOUNDWAVE"] as const;
const engraving = {
  NONE: { icon: Sparkles, label: "No engraving", detail: "Keep the original finish." },
  FINGERPRINT: { icon: Fingerprint, label: publicRingPackageNames.FINGERPRINT, detail: "Capture a fingerprint in store." },
  SOUNDWAVE: { icon: AudioLines, label: publicRingPackageNames.SOUNDWAVE, detail: "Turn your recording into an engraving." },
};

function productViewport(target: HTMLElement) {
  const viewport = window.visualViewport;
  const nav = document.querySelector("[data-nav-state]");
  const ribbon = document.querySelector("[data-lunar-marquee]");
  const purchaseBar = document.querySelector(`.${styles.mobilePurchase}[data-visible="true"]`);
  const viewportTop = viewport?.offsetTop ?? 0;
  const dock = Number.parseFloat(getComputedStyle(target).getPropertyValue("--pdp-nav-dock")) || 0;
  const bar = purchaseBar?.getBoundingClientRect();
  return {
    top: Math.max(viewportTop, dock, nav?.getBoundingClientRect().bottom ?? 0, ribbon?.getBoundingClientRect().bottom ?? 0) + 12,
    bottom: Math.min(viewportTop + (viewport?.height ?? window.innerHeight), bar?.height ? bar.top : Infinity) - 14,
  };
}

function readConfiguration(catalog: PresetCatalog, search: Pick<URLSearchParams, "get">,
  preferredMaterial?: PublicCatalogMaterial["materialCode"]): Configuration {
  const requestedPackage = publicRingPackageSchema.safeParse(search.get("package")).data;
  const pack = requestedPackage && catalog.packages.includes(requestedPackage) ? requestedPackage
    : catalog.packages.includes("NONE") ? "NONE" : undefined;
  const selectedId = search.get("variant");
  const variant = catalog.variants.find(({ id, inStock }) => id === selectedId && inStock !== false);
  if (!variant) {
    const code = search.get("material") ?? preferredMaterial;
    const preferred = catalog.materials.find(({ materialCode }) => materialCode === code);
    const first = presetVariant(catalog.variants.filter(({ materialId }) => materialId === preferred?.id), "")
      ?? presetVariant(catalog.variants, "");
    return { variantId: first?.id, size: "", stones: [], package: pack, memoryEnabled: false };
  }
  const size = search.get("size") ?? "";
  const stones = decodePresetStones(search.get("stones")) ?? [];
  return {
    variantId: variant.id,
    size: size.length <= 12 && isStudioSize(size, variant) ? size : "",
    stones: catalog.standardStones === undefined ? stones : presetStonesForVariant(catalog, variant, stones, false),
    package: pack,
    memoryEnabled: Boolean(pack && pack !== "NONE" && search.get("memory") === "1"),
  };
}

function StoneChoice({ position, variantId, templateId, stone, stones, slotType, multiple, quotedFee, issue, onChoose }: {
  position: StudioGemstonePosition; variantId: string; templateId: string; stone?: GemstoneChoice; stones: GemstoneChoice[];
  slotType?: string; multiple: boolean; quotedFee?: number; issue?: string;
  onChoose: (slot: number, stone?: GemstoneChoice) => void;
}) {
  const [certifiedOpen, setCertifiedOpen] = useState(false);
  const labelId = `preset-${templateId}-stone-${position.slotNumber}`;
  const certTrigger = useRef<HTMLButtonElement>(null);
  const { slotNumber, standard, certified, required } = position;
  const noOptions = standard.length === 0 && certified.length === 0;
  const cert = stone?.certifiedGemstoneId && stone.priceVersionId
    ? { id: stone.certifiedGemstoneId, priceVersionId: stone.priceVersionId, slotNumber } : undefined;
  const chosen = cert ? certified.find(({ optionId }) => optionId === stone?.optionId) : standard.find(({ optionId }) => optionId === stone?.optionId);
  const role = slotType === "CENTER_STONE" ? "Center stone" : slotType === "SIDE_STONE" ? "Side stone" : undefined;
  const setting = role && !multiple ? role : [`Setting ${slotNumber}`, role].filter(Boolean).join(" · ");
  const issueId = issue ? `${labelId}-issue` : undefined;
  return <div className={styles.stonePosition} id={`${labelId}-field`} tabIndex={-1} role="group"
    aria-labelledby={labelId} aria-describedby={issueId} data-invalid={Boolean(issue) || undefined}>
    <div className={styles.stoneHeading}>
      <span id={labelId} className={styles.stoneLabel}>{setting}{required ? " · Required" : ""}</span>
      <span>{chosen?.name ?? (cert ? "Certified gemstone" : stone ? undefined : required ? "Choose a gemstone" : "No gemstone")}</span>
    </div>
    {noOptions ? <p className={styles.muted}>No compatible gemstones for this setting and metal.</p>
      : <div className={styles.gemSwatches} role="radiogroup" aria-labelledby={labelId} aria-required={required || undefined}
        aria-invalid={Boolean(issue) || undefined} aria-describedby={issueId}>
        {!required && <StoneSwatch group={labelId} name="No gemstone" selected={!stone} issueId={issueId} onSelect={() => onChoose(slotNumber)} />}
        {standard.map(({ optionId, name, shape, color, inStock }) => <StoneSwatch key={optionId} group={labelId}
          name={name} shape={shape} color={color} unavailable={inStock === false} selected={!cert && stone?.optionId === optionId} issueId={issueId}
          onSelect={() => onChoose(slotNumber, { optionId, slotNumber })} />)}
        {cert && <StoneSwatch group={labelId} name={chosen?.name ?? "Certified gemstone"} shape={chosen?.shape} issueId={issueId}
          color={chosen?.color} selected onSelect={() => setCertifiedOpen(true)} />}
      </div>}
    {stone && quotedFee !== undefined && <p className={styles.stoneFee}>Selected stone · +{formatVND(quotedFee)}</p>}
    {standard.length > 0 && !certified.length && standard.every(({ inStock }) => inStock === false) &&
      <p className={styles.muted}>Compatible gemstones are out of stock.</p>}
    {certified.length > 0 && <div className={styles.certifiedAction}>
      <button type="button" ref={certTrigger} className={styles.textAction} aria-expanded={certifiedOpen}
        data-pdp-validation-control="" aria-describedby={issueId}
        onClick={() => setCertifiedOpen(!certifiedOpen)}>{cert ? "Change certified gemstone" : "Browse certified gemstones"}
        <ArrowUpRight size={13} aria-hidden /></button>
      {certifiedOpen && <CertifiedStonePicker templateId={templateId} variantId={variantId} slotNumber={slotNumber}
        options={certified} selected={cert} usedCertificates={stones.flatMap((value) =>
          value.slotNumber !== slotNumber && value.certifiedGemstoneId ? [value.certifiedGemstoneId] : [])}
        onSelect={({ id, optionId, priceVersionId }) => {
          onChoose(slotNumber, { slotNumber, optionId, certifiedGemstoneId: id, priceVersionId });
          setCertifiedOpen(false);
          certTrigger.current?.focus();
        }} />}
    </div>}
    {issue && <p id={issueId} className={styles.fieldError} role="status"><CircleAlert size={14} aria-hidden />{issue}</p>}
  </div>;
}

function StoneSwatch({ group, name, shape, color, selected, unavailable, issueId, onSelect }: {
  group: string; name: string; shape?: string; color?: string; selected: boolean; unavailable?: boolean; issueId?: string; onSelect: () => void;
}) {
  const noStone = name === "No gemstone";
  const swatch = gemstoneSwatchColor(color);
  return <label className={styles.gemSwatch}>
    <input type="radio" className="sr-only" name={group} checked={selected} disabled={unavailable} aria-label={name}
      data-pdp-validation-control="" aria-describedby={issueId} onChange={onSelect} />
    <span aria-hidden className={styles.gemWell}>
      {noStone ? <CircleSlash2 size={16} strokeWidth={1.4} /> : <span className={styles.gemFacet} data-shape={shape}
        style={{ "--gem-color": swatch ?? "#acb8c4" } as CSSProperties} />}
      {selected && <Check className={styles.gemChecked} size={13} />}
    </span>
    <span>{name}</span>
    {(shape || unavailable) && <small>{unavailable ? "Out of stock" : shape?.toLowerCase().replaceAll("_", " ")}</small>}
  </label>;
}

export function ProductDetailPage({ slide, product, siblings, model, catalog, preferredMaterial, lifetimeCarePublished, contact, onHandPilot }: {
  slide: CollectionSlide; product: CollectionProduct; siblings: RelatedPreset[]; model: Promise<PresetModel | undefined>;
  catalog: PresetCatalog; preferredMaterial?: PublicCatalogMaterial["materialCode"];
  lifetimeCarePublished: boolean;
  contact?: PresetContactChannels;
  onHandPilot?: boolean;
}) {
  const router = useRouter();
  const search = useSearchParams();
  const navigate = useStorefrontNavigation();
  const purchaseLock = useRef(false);
  const mediaColumn = useRef<HTMLDivElement>(null);
  const ticketRef = useRef<HTMLElement>(null);
  usePresetMediaFit(mediaColumn);
  const quoteCheck = useRef<AbortController>(undefined);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; quoteCheck.current?.abort(); quoteCheck.current = undefined; };
  }, []);
  const id = `preset-${product.id}`;
  const [configuration, setConfiguration] = useState(() => readConfiguration(catalog, search, preferredMaterial));
  const editingCheckout = search.has(presetCheckoutDraftParam);
  const checkoutDraftId = publicRingTemplateIdSchema.safeParse(search.get(presetCheckoutDraftParam)).data;
  const editResult = usePresetCheckoutEdit(checkoutDraftId, product.id, (seed) => {
    const stones = (seed.gemstones ?? []).map((stone) => ({ slotNumber: stone.slotNumber, optionId: stone.optionId,
      ...(stone.kind === "certified" && { certifiedGemstoneId: stone.id, priceVersionId: stone.priceVersionId }) }));
    setConfiguration({ variantId: seed.variantId, size: String(seed.targetSize), stones, package: seed.personalizationPackage, memoryEnabled: seed.memoryEnabled });
  });
  const checkoutEdit = editResult?.edit;
  const [editMustReopen, setEditMustReopen] = useState(false);
  const returnToCheckout = checkoutDraftId ? cartCheckoutHref([checkoutDraftId]) : "/cart";
  const [checking, setChecking] = useState<PurchaseMode>();
  const [account, setAccount] = useState<"signed-in" | "signed-out" | "unavailable">();
  const [sessionAttempt, retrySession] = useState(0);
  useEffect(() => {
    let revision = 0;
    const refresh = () => {
      const requested = ++revision;
      void accountClient.session().then(({ state }) => {
        if (requested === revision) setAccount(state);
      }, () => {
        if (requested === revision) setAccount("unavailable");
      });
    };
    const refreshAfterSessionChange = () => { setAccount(undefined); refresh(); };
    const channel = getAccountSessionChannel();
    const onMessage = ({ data }: MessageEvent<unknown>) => { if (data === accountSessionChanged) refreshAfterSessionChange(); };
    const onRestore = ({ persisted }: PageTransitionEvent) => { if (persisted) refreshAfterSessionChange(); };
    channel?.addEventListener("message", onMessage);
    window.addEventListener(accountSessionChanged, refreshAfterSessionChange);
    window.addEventListener("pageshow", onRestore);
    refresh();
    return () => {
      revision++;
      channel?.removeEventListener("message", onMessage);
      window.removeEventListener(accountSessionChanged, refreshAfterSessionChange);
      window.removeEventListener("pageshow", onRestore);
    };
  }, [sessionAttempt]);
  const [approval, setApproval] = useState<PriceApproval>();
  const cancelQuoteIntent = useCallback(() => {
    quoteCheck.current?.abort();
    quoteCheck.current = undefined;
    setChecking(undefined);
    setApproval(undefined);
  }, []);
  useEffect(() => {
    const path = location.pathname;
    const restore = () => {
      if (location.pathname === path) {
        cancelQuoteIntent();
        setConfiguration(readConfiguration(catalog, new URLSearchParams(location.search), preferredMaterial));
      }
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [catalog, preferredMaterial, cancelQuoteIntent]);
  const [notice, setNotice] = useState("");
  const [purchase, setPurchase] = useState<PurchaseIssue>();
  const [pending, setPending] = useState<PurchaseMode>();
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [consultationOpen, setConsultationOpen] = useState(false);
  const [editingSize, setEditingSize] = useState(false);
  const [validationRequest, setValidationRequest] = useState<{ target: string }>();
  const validationFocus = useRef(false);
  const lunarTicket = useLunarCampaign();
  useLayoutEffect(() => {
    if (!validationRequest) return;
    const field = document.getElementById(validationRequest.target);
    if (!field) return;
    const control = field.querySelector<HTMLElement>("[data-pdp-validation-control]:not(:disabled)") ?? field;
    const { top, bottom } = productViewport(field);
    validationFocus.current = true;
    control.focus({ preventScroll: true });
    validationFocus.current = false;
    const box = field.getBoundingClientRect();
    const reduced = prefersReducedMotion();
    if (box.top < top || box.bottom > bottom) {
      const padding = Math.max(0, Math.min(32, (bottom - top - box.height) / 2));
      window.scrollBy({ top: box.top - top - padding, behavior: reduced ? "instant" : "smooth" });
    }
    if (reduced) return;
    const halo = field.animate([{ boxShadow: "0 0 0 1px #87343855" }, { boxShadow: "0 0 0 6px #87343800" }],
      { duration: 760, easing: "ease-out" });
    return () => halo.cancel();
  }, [validationRequest]);
  const variant = catalog.variants.find(({ id }) => id === configuration.variantId);
  const material = catalog.materials.find(({ id }) => id === variant?.materialId);
  const variants = catalog.variants.filter(({ materialId, inStock }) => materialId === material?.id && inStock !== false);
  const catalogRetry = useCatalogRequest(catalog.standardStones === undefined && variant
    ? `/api/catalog/studio?ring=${product.id}&part=gemstones` : undefined, undefined, 0, 10_000);
  const loadedCatalog = useMemo(() => {
    const response = studioRingSchema.safeParse(catalogRetry.data).data;
    return response?.templateId === catalog.templateId && response.templateCode === catalog.templateCode &&
      response.standardStones !== undefined ? response : undefined;
  }, [catalog.templateCode, catalog.templateId, catalogRetry.data]);
  const liveCatalog = useMemo(() => loadedCatalog ? { ...catalog, standardStones: loadedCatalog.standardStones,
    certifiedSlots: loadedCatalog.certifiedSlots, certifiedOptions: loadedCatalog.certifiedOptions,
    requiredSlots: loadedCatalog.requiredSlots } : catalog, [catalog, loadedCatalog]);
  const positions = useMemo(() => variant ? studioGemstonePositions(liveCatalog, variant.id) : [], [liveCatalog, variant]);
  const stones = useMemo(() => configuration.stones.filter((stone) => compatiblePresetStone(positions, stone)), [configuration.stones, positions]);
  const gemstonePreviews = useMemo<GemstonePreview[]>(() => stones.flatMap((stone) => {
    const option = compatiblePresetStone(positions, stone);
    return option ? [{ ...option, name: option.name ?? "Certified gemstone", slotNumber: stone.slotNumber }] : [];
  }), [positions, stones]);
  const sizeValid = isStudioSize(configuration.size, variant);
  const size = studioSizeNumber(configuration.size);
  const pack = configuration.package;
  const packageValid = Boolean(pack && catalog.packages.includes(pack));
  const missingRequired = positions.some(({ required, slotNumber }) => required && !stones.some((stone) => stone.slotNumber === slotNumber));
  const hasStaleStones = stones.length !== configuration.stones.length;
  const stoneIssues = new Map(positions.flatMap<[number, string]>(({ required, slotNumber }) => {
    if (stones.some((stone) => stone.slotNumber === slotNumber)) return [];
    if (configuration.stones.some((stone) => stone.slotNumber === slotNumber)) return [[slotNumber, "Choose a compatible gemstone for this setting."]];
    return required ? [[slotNumber, "Choose a gemstone for this setting."]] : [];
  }));
  const firstStoneIssue = stoneIssues.keys().next().value;
  const globalStoneIssue = hasStaleStones && configuration.stones.some((stone) => !positions.some(({ slotNumber }) => slotNumber === stone.slotNumber));
  const sizeIssue = !sizeValid && (configuration.size ? "Choose a size available in this metal." : "Please select your ring size.");
  const stoneIssue = hasStaleStones ? "Review your gemstone choices."
    : missingRequired ? "Choose a gemstone for each required setting." : "";
  const unavailable = !variant || !catalog.packages.length || liveCatalog.standardStones === undefined;
  const blockedField = !sizeValid ? `${id}-size` : firstStoneIssue !== undefined ? `${id}-stone-${firstStoneIssue}-field`
    : stoneIssue ? `${id}-stones` : !packageValid ? `${id}-package` : undefined;
  const attemptedField = validationRequest?.target === blockedField ? validationRequest?.target : undefined;
  if (validationRequest && !attemptedField) setValidationRequest(undefined);
  const quoteSize = sizeValid ? size : variant?.standardSize;
  const canQuote = (!editingCheckout || checkoutEdit) && !unavailable && !stoneIssue && variant && quoteSize && pack && packageValid && (!configuration.size || sizeValid);
  const details = usePresetQuote(canQuote ? {
    templateCode: catalog.templateCode, templateId: product.id, variantId: variant.id,
    targetSize: quoteSize, personalizationPackage: pack, ...(stones.length && { gemstones: stones }),
  } : undefined, catalog.packages);
  const confirmed = details.verified?.quote;
  const quotedStones = details.verified?.priced ?? [];
  const verifiedAmount = confirmed?.estimatedTotal;
  const failed = details.error;
  const [lastQuote, setLastQuote] = useState<{ key: string; basis: string; expires: number; total: number; fee: number }>();
  if (confirmed && details.key && details.basis && details.expiry &&
      (lastQuote?.key !== details.key || lastQuote.expires !== details.expiry)) {
    setLastQuote({ key: details.key, basis: details.basis, expires: details.expiry,
      total: confirmed.estimatedTotal, fee: confirmed.breakdown.personalizationFee });
  }
  const nextFee = pack && details.engravingFee(pack);
  const provisional = details.loading && lastQuote && lastQuote.key !== details.key && lastQuote.basis === details.basis && details.isFresh(lastQuote.expires) &&
    nextFee !== undefined ? lastQuote.total - lastQuote.fee + nextFee : undefined;
  const visiblePrice = confirmed?.estimatedTotal ?? provisional ?? lastQuote?.total;
  const deposit = confirmed && sizeValid && pack === "NONE" ? estimateFirstDeposit({ finalTotal: confirmed.estimatedTotal }) : undefined;
  const lunarPrice = lunarPreviewPrice(lunarTicket, confirmed?.estimatedTotal);
  const priceCaption = confirmed ? (sizeValid ? "Estimated total" : `Reference estimate · Size ${quoteSize}`)
    : provisional !== undefined ? "Provisional estimate" : visiblePrice !== undefined ? "Previous estimate" : "Estimate";
  const quoteStatusKey = details.loading ? JSON.stringify([details.key, details.requestAttempt]) : undefined;
  const [slowQuote, setSlowQuote] = useState<string>();
  useEffect(() => {
    if (!quoteStatusKey) return;
    const timer = window.setTimeout(() => setSlowQuote(quoteStatusKey), 240);
    return () => window.clearTimeout(timer);
  }, [quoteStatusKey]);
  const checkingPrice = Boolean(checking || (quoteStatusKey && quoteStatusKey === slowQuote));
  useEffect(() => {
    if (verifiedAmount !== undefined && details.trace) reportQuoteTiming("rendered-price", { trace: details.trace });
  }, [verifiedAmount, details.expiry, details.trace]);
  const memoryEligible = packageValid && pack !== "NONE";
  const memoryEnabled = memoryEligible && configuration.memoryEnabled;
  const signInRequired = memoryEligible && account === "signed-out";
  const accountPending = memoryEligible && account === undefined;
  const accountUnavailable = memoryEligible && account === "unavailable";
  const purchaseHint = accountUnavailable ? "Couldn’t check your account."
    : signInRequired ? "Sign in to order engraving. Your selections will be saved."
      : pack === "NONE" && account === "signed-out" ? "Guest checkout is available with email verification." : undefined;
  const purchaseKey = JSON.stringify([details.key, memoryEnabled]);
  const saved = sizeValid && purchase?.key === purchaseKey && purchase.draftId ? purchase : undefined;
  const currentApproval = approval?.key === purchaseKey ? approval : undefined;
  const pricingMessage = checkingPrice ? "Checking price…"
    : currentApproval ? `Price updated to ${formatVND(currentApproval.total)}. Confirm to continue.`
      : failed;
  const exactPreviousTotal = details.key && lastQuote?.key === details.key ? lastQuote.total : undefined;
  const canStartPurchase = Boolean(confirmed || (exactPreviousTotal !== undefined && !details.loading));
  const actionsBlocked = Boolean(pending || editingSize || unavailable || purchase?.inspectCart || (saved && !saved.canCheckout) ||
    (editingCheckout && (!checkoutEdit || editMustReopen || (checkoutEdit.scope === "guest" && pack !== "NONE"))));
  const custom = new URLSearchParams({ collection: slide.id });
  if (variant) {
    custom.set("variant", variant.id);
    if (pack && packageValid) custom.set("package", pack);
    if (memoryEnabled) custom.set("memory", "1");
    if (stones.length) custom.set("stones", encodePresetStones(stones));
    if (sizeValid) custom.set("size", String(size));
  }
  const images = useMemo(() => [...new Set(product.gallery.length ? product.gallery : product.image ? [product.image] : [])],
    [product.gallery, product.image]);
  const previewColor = presetMetalPreviewColor(material?.name ?? product.metal, material?.materialCode);
  const customArtwork = (variant && orderRingThumbnailPath({ templateCode: catalog.templateCode, variantId: variant.id, stones: [] },
    material?.materialCode ?? material?.name ?? product.metal)) ?? images[0];
  const [productName, ...editionParts] = product.name.split(/\s+[-–—]\s+/);
  const edition = editionParts.join(" – ");
  const collectionLabel = /\bcollection$/i.test(slide.title) ? slide.title : `${slide.title} Collection`;

  function signInToPreset() {
    const params = new URLSearchParams(custom);
    params.delete("collection");
    if (material?.materialCode) params.set("material", material.materialCode);
    return accountSignInHref(`/collection/${slide.id}/${product.id}${params.size ? `?${params}` : ""}`);
  }

  function remember(next: Configuration) {
    cancelQuoteIntent();
    setConfiguration(next);
    const url = new URL(window.location.href);
    const chosen = catalog.variants.find(({ id }) => id === next.variantId);
    const code = catalog.materials.find(({ id }) => id === chosen?.materialId)?.materialCode;
    const parameters = { variant: chosen?.id, material: code,
      size: isStudioSize(next.size, chosen) ? String(studioSizeNumber(next.size)) : undefined,
      stones: next.stones.length ? encodePresetStones(next.stones) : undefined, package: next.package,
      memory: next.package && next.package !== "NONE" && next.memoryEnabled ? "1" : undefined };
    for (const [name, value] of Object.entries(parameters)) {
      if (value) url.searchParams.set(name, value); else url.searchParams.delete(name);
    }
    if (url.href !== location.href) {
      history.replaceState(null, "", url);
    }
  }

  function updateVariant(next: PresetVariant, nextSize: string, explanation = "") {
    const kept = presetStonesForVariant(liveCatalog, next, stones, next.id !== variant?.id);
    remember({ ...configuration, variantId: next.id, size: nextSize, stones: kept });
    const changes = [explanation, kept.length < stones.length ? "Choose compatible stones for this configuration." : ""].filter(Boolean);
    setNotice(changes.join(" "));
    if (!purchase?.inspectCart && !purchase?.draftId) setPurchase(undefined);
  }

  function chooseMaterial(next: PresetMaterial) {
    if (next.id === material?.id) return;
    const available = catalog.variants.filter(({ materialId }) => materialId === next.id);
    const matched = presetVariant(available, configuration.size);
    const candidate = matched ?? presetVariant(available, "");
    if (candidate) updateVariant(candidate, matched ? configuration.size : "",
      !matched && configuration.size ? "Choose a size for this material." : "");
  }

  function chooseSize(value: string) {
    const next = presetVariant(variants, value, variant?.id);
    if (next && next.id !== variant?.id) updateVariant(next, value);
    else { remember({ ...configuration, size: value }); setNotice(""); }
  }

  function chooseStone(slotNumber: number, stone?: GemstoneChoice) {
    const rest = stones.filter((value) => value.slotNumber !== slotNumber);
    remember({ ...configuration, stones: stone ? [...rest, stone].sort((a, b) => a.slotNumber - b.slotNumber) : rest });
    setNotice("");
  }

  function checkout(draftId: string) {
    const params = new URLSearchParams(custom);
    if (material?.materialCode) params.set("material", material.materialCode);
    rememberPresetCheckout(draftId, params);
    const destination = cartCheckoutHref([draftId]);
    if (navigate) navigate(destination); else router.push(destination);
  }

  async function buy(mode: PurchaseMode) {
    if (actionsBlocked || purchaseLock.current || quoteCheck.current || (currentApproval && currentApproval.mode !== mode)) return;
    if (accountPending || accountUnavailable) return;
    if (blockedField) {
      setValidationRequest({ target: blockedField });
      return;
    }
    if (signInRequired) {
      const href = signInToPreset();
      if (navigate) navigate(href); else router.push(href);
      return;
    }
    if (!variant || !pack || !canStartPurchase || details.loading) return;
    let fresh = details.verified && details.expiry ? { ...details.verified, expires: details.expiry } : undefined;
    if (!fresh || fresh.expires <= Date.now()) {
      const controller = new AbortController();
      quoteCheck.current = controller;
      setChecking(mode);
      if (!saved) setPurchase(undefined);
      try {
        fresh = await details.revalidate(controller.signal);
        if (!mounted.current || quoteCheck.current !== controller) return;
      } catch (cause) {
        if (mounted.current && quoteCheck.current === controller) {
          setPurchase({ ...saved, text: cause instanceof Error ? cause.message : "Price could not be checked. Try again.", retry: mode });
        }
        return;
      } finally {
        if (quoteCheck.current === controller) {
          quoteCheck.current = undefined;
          setChecking(undefined);
        }
      }
      if (fresh.quote.estimatedTotal !== (currentApproval?.total ?? exactPreviousTotal)) {
        setApproval({ key: purchaseKey, mode, total: fresh.quote.estimatedTotal });
        return;
      }
    }
    if (currentApproval && currentApproval.total !== fresh.quote.estimatedTotal) {
      setApproval({ key: purchaseKey, mode, total: fresh.quote.estimatedTotal });
      return;
    }
    setApproval(undefined);
    if (saved?.draftId) {
      if (mode === "checkout") checkout(saved.draftId);
      return;
    }
    purchaseLock.current = true;
    setPending(mode);
    setPurchase(undefined);
    const selection: AccountCartAddSelection = { templateCode: catalog.templateCode, templateId: product.id, variantId: variant.id,
      targetSize: size, personalizationPackage: pack, memoryEnabled, estimatedPrice: fresh.quote.estimatedTotal,
      ...(fresh.priced.length ? { gemstones: fresh.priced.map(({ optionId, slotNumber, price, certifiedGemstoneId, priceVersionId }) =>
        ({ optionId, slotNumber, price, certifiedGemstoneId, priceVersionId })) } : {}) };
    try {
      if (checkoutEdit) {
        try {
          const receipt = await savePresetCheckoutEdit(checkoutEdit, selection);
          if (mounted.current) checkout(receipt.draftId);
        } catch (error) {
          if (!mounted.current) return;
          if (error instanceof PresetCheckoutEditError && error.reopen) setEditMustReopen(true);
          if (error instanceof PresetCheckoutEditError && error.code === "price-changed") details.refresh();
          setPurchase({ text: error instanceof Error ? error.message : "The ring could not be saved." });
        }
        return;
      }
      await addStudioCartRings([{ id: product.id, selection }], (_, receipt) => {
        if (!mounted.current) return;
        if (receipt.price !== selection.estimatedPrice) {
          setPurchase({ text: "Your ring is in the bag with an updated price. Review it before checking out.", draftId: receipt.draftId, key: purchaseKey });
          return;
        }
          setPurchase({ text: "", draftId: receipt.draftId, key: purchaseKey, canCheckout: true });
          if (mode === "bag") {
            toast.success("Added to your bag.", {
              action: { label: "View bag", onClick: () => {
                const href = studioCartHref([receipt.draftId]);
                if (navigate) navigate(href); else router.push(href);
              } },
            });
          }
        if (mode === "checkout") checkout(receipt.draftId);
      }, (text, inspectCart, code) => {
        if (!mounted.current) return;
        if (code === "sign-in-required") {
          const href = signInToPreset();
          if (navigate) navigate(href); else router.push(href);
          return;
        }
        const reviewOptions = code === "out-of-stock" || code === "invalid-selection";
        const signIn = code === "account-session";
        setPurchase({ text, inspectCart, reviewOptions, signIn, retry: !inspectCart && !reviewOptions && !signIn ? mode : undefined });
        if (!inspectCart && (code === "price-changed" || code === "out-of-stock")) details.refresh();
      });
    } finally {
      purchaseLock.current = false;
      if (mounted.current) setPending(undefined);
    }
  }

  return <main className={styles.boutique} data-preset-product onFocusCapture={({ currentTarget, target }) => {
    if (validationFocus.current || !(target instanceof HTMLElement) || !currentTarget.contains(target) ||
        target.closest(`.${styles.mobilePurchase}, .${styles.consultTrigger}, [data-pdp-media-stage]:fullscreen`)) return;
    const { top, bottom } = productViewport(target);
    const box = target.getBoundingClientRect();
    if (box.top < top) window.scrollBy({ top: box.top - top, behavior: "instant" });
    else if (box.bottom > bottom && box.height < bottom - top) window.scrollBy({ top: box.bottom - bottom, behavior: "instant" });
  }}>
    <section className={styles.purchase} aria-labelledby={`${id}-title`}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/collection">Collections</Link><ChevronRight size={12} aria-hidden />
        <Link href={`/collection/${slide.id}#pieces`}>{slide.title}</Link>
      </nav>
      <div className={styles.mediaColumn} ref={mediaColumn} data-pdp-media-column>
        <PresetProductMedia name={product.name} images={images} model={model} pauseRotation={consultationOpen || (memoryOpen && memoryEligible)}
          color={previewColor} gemstones={gemstonePreviews} onHandTemplate={onHandPilot ? product.id : undefined}
          onHandConfigurationReady={Boolean(variant && !hasStaleStones && !missingRequired && liveCatalog.standardStones !== undefined)} />
        <ul className={styles.shoppingBenefits} aria-label="Shopping benefits">
          <li>
            <Truck size={19} strokeWidth={1.6} aria-hidden />
            <span><strong>Free home delivery</strong><small>Eligible HCMC addresses</small></span>
          </li>
          <li>
            <Headphones size={19} strokeWidth={1.6} aria-hidden />
            <span><strong>{contact?.onlineConsultation ? "24/7 AI support" : "Shopping support"}</strong>
              <small>{contact?.onlineConsultation ? "Ask Memora AI anytime" : "Help with your ring"}</small></span>
          </li>
          <li><a href="#warranty-aftercare">
            <ShieldCheck size={19} strokeWidth={1.6} aria-hidden />
            <span><strong>{lifetimeCarePublished ? "Free lifetime polishing" : "Polishing & care"}</strong><small>Warranty details</small></span>
            <ChevronRight size={14} aria-hidden />
          </a></li>
        </ul>
        <section ref={ticketRef} className={styles.purchaseSummary} id="purchase-your-ring" tabIndex={-1} aria-label="Purchase your ring"
          data-seasonal={Boolean(lunarTicket) || undefined}>
          {lunarTicket && <LunarTicketHeader mode={lunarTicket} animated />}
          {lunarPrice ? <LunarPreviewFigures price={lunarPrice} showDeposit={deposit !== undefined}
            referenceSize={!sizeValid && quoteSize ? quoteSize : undefined} /> : <div className={styles.purchaseFigures}>
            <div className={styles.price}>
              <span>{priceCaption}</span>
              <strong data-previous={!confirmed || undefined}>{lunarTicket && visiblePrice !== undefined
                ? <>{formatVND(visiblePrice).replace(/\s*₫$/u, "")} <small>₫</small></>
                : visiblePrice !== undefined ? formatVND(visiblePrice) : "—"}</strong>
            </div>
            {deposit !== undefined && <div className={styles.deposit}>
              <span>Estimated first deposit</span><strong>{formatVND(deposit)}</strong>
            </div>}
          </div>}
          {variant && pack && <p className={styles.purchaseSelection}>{[material?.name,
            sizeValid ? `Size ${size}` : undefined, ...gemstonePreviews.map(({ name }) => name), engraving[pack].label].filter(Boolean).join(" · ")}</p>}
          {purchaseHint && <p className={styles.purchaseHint}>{purchaseHint}</p>}
          <div className={styles.priceStatus} data-note={Boolean(pricingMessage || accountUnavailable) || undefined}>
            <span role="status" aria-atomic="true">
              {checkingPrice && <LoaderCircle size={13} className="motion-safe:animate-spin" aria-hidden />}
              {pricingMessage}
              {!pricingMessage && confirmed && sizeValid && <span className="sr-only">Verified estimate {formatVND(confirmed.estimatedTotal)}</span>}
            </span>
            {(checking || currentApproval) && <button type="button" onClick={cancelQuoteIntent}>Cancel</button>}
            {failed && !checking && !currentApproval && <button type="button" onClick={details.refresh}>Retry estimate</button>}
            {accountUnavailable && !checking && !currentApproval && !failed && <button type="button"
              onClick={() => { setAccount(undefined); retrySession((attempt) => attempt + 1); }}>Try again</button>}
          </div>
          {(!variant || !catalog.packages.length) && <CustomerNotice className={styles.feedback} tone="warning" appearance="panel">
            {catalog.variants.length && !variant && catalog.variants.every(({ inStock }) => inStock === false)
              ? "All published configurations of this ring are out of stock." : "This ring configuration is currently unavailable."}
            {" "}<Link className={styles.feedbackAction} href={`/collection/${slide.id}#pieces`}>Browse the collection</Link>
          </CustomerNotice>}
          <div className={`${styles.actions} ${styles.ticketStub}`}>
            <Button type="button" variant="customer-primary" size="customer" className={styles.buy}
              pending={accountPending || pending === "checkout" || checking === "checkout"}
              pendingLabel={accountPending ? "Checking account…" : checking ? "Checking…" : editingCheckout ? "Saving changes…" : "Preparing checkout…"}
              disabled={actionsBlocked || accountUnavailable || Boolean(checking) || currentApproval?.mode === "bag" || (!blockedField && !canStartPurchase && !signInRequired)}
              onClick={() => void buy("checkout")}>
              {editingCheckout ? currentApproval ? "Confirm price & save" : "Save & return to checkout"
                : accountUnavailable ? "Account check unavailable" : signInRequired ? "Sign in to order"
                : currentApproval?.mode === "checkout" ? "Confirm & buy" : "Buy Now"} <ArrowUpRight size={17} aria-hidden />
            </Button>
            {editingCheckout ? <Link className={styles.design} href={returnToCheckout}>Back to checkout</Link>
              : saved?.draftId ? <Link className={styles.design} href={studioCartHref([saved.draftId])}>
              <ShoppingBag size={16} aria-hidden />{saved.canCheckout ? "View bag" : "Review bag"}
            </Link> : <Button type="button" variant="customer-secondary" size="customer" className={styles.design}
              pending={pending === "bag" || checking === "bag"} pendingLabel={checking ? "Checking…" : "Adding…"}
              disabled={actionsBlocked || accountPending || accountUnavailable || signInRequired || Boolean(checking) || currentApproval?.mode === "checkout"
                || (!blockedField && !canStartPurchase)} onClick={() => void buy("bag")}>
              <ShoppingBag size={16} aria-hidden /> {currentApproval?.mode === "bag" ? "Confirm & add" : "Add to bag"}
            </Button>}
          </div>
          {purchase?.text && (!purchase.draftId || saved) && <CustomerNotice className={styles.feedback} appearance="panel"
            tone={purchase.retry ? "error" : saved?.canCheckout ? "success" : saved ? "warning" : "error"}>
            {purchase.text}
            {purchase.inspectCart && <> <Link className={styles.feedbackAction} href="/cart">Check your cart</Link></>}
            {purchase.reviewOptions && <> <button type="button" className={styles.feedbackAction}
              onClick={() => document.getElementById(`${id}-options`)?.focus()}>Review options</button></>}
            {purchase.signIn && <> <Link href={signInToPreset()} className={styles.feedbackAction}>Sign in again</Link></>}
            {purchase.retry && !failed && <> <button type="button" className={styles.feedbackAction}
              disabled={!canStartPurchase || actionsBlocked || Boolean(checking)} onClick={() => { if (purchase.retry) void buy(purchase.retry); }}>Try again</button></>}
          </CustomerNotice>}
        </section>
      </div>
      <div className={styles.identityColumn}>
        <header className={styles.identity}>
          <p className={styles.collectionName}>{collectionLabel}</p>
          <h1 id={`${id}-title`}>{productName}{edition && <> <span className={styles.edition}>{edition}</span></>}</h1>
          {product.description && <p className={styles.lead}>{product.description}</p>}
        </header>
        <section className={styles.customPanel} aria-labelledby={`${id}-custom`}>
          <div className={styles.customCopy}>
            <h2 id={`${id}-custom`}>Make it truly yours.</h2>
            <p>Explore stones and engraving in Studio.</p>
            <Link className={`${styles.customLink} ${styles.customAction}`} aria-disabled={Boolean(pending) || undefined} tabIndex={pending ? -1 : undefined}
              href={`/design/${product.id}?${new URLSearchParams({ preset: "1", ...Object.fromEntries(custom) })}`}
              onClick={(event) => { if (pending) event.preventDefault(); else cancelQuoteIntent(); }}>
              Customize this ring <ArrowUpRight size={14} aria-hidden />
            </Link>
          </div>
          {customArtwork && <div className={styles.customArt} data-tone={customArtwork.endsWith("-rg18k.webp") ? "rose-gold" : undefined}>
            <Image src={customArtwork} alt="" fill sizes="(min-width: 960px) 145px, 100px" />
          </div>}
        </section>
      </div>
      <div className={styles.information}>
        {editingCheckout && <div className={`${styles.checkoutEdit} mb-4 grid gap-2 text-sm`}>
          <Link href={returnToCheckout} className={styles.feedbackAction}>Back to checkout</Link>
          {editResult?.error || !checkoutDraftId ? <CustomerNotice tone="error" appearance="panel">{editResult?.error ?? "Open Edit ring from checkout to continue."}</CustomerNotice>
            : !checkoutEdit ? <p role="status">Opening your saved ring…</p> : <p>Your changes will update the ring in checkout.</p>}
        </div>}
        <fieldset className={styles.options} id={`${id}-options`} tabIndex={-1}
          disabled={Boolean(pending || (editingCheckout && (!checkoutEdit || editMustReopen)))} aria-label="Ring configuration">
          <section className={styles.optionGroup} aria-labelledby={`${id}-ring`}>
            <h2 className={styles.groupTitle} id={`${id}-ring`}>Configure your ring</h2>
            {catalog.materials.length > 0 && <fieldset className={styles.field}>
              <legend className={styles.materialLegend}><span><strong>Material</strong><span>{material?.name}</span></span></legend>
              <div className={styles.swatches}>
                {catalog.materials.filter(({ id }) => catalog.variants.some(({ materialId }) => materialId === id)).map((option) => <button key={option.id} type="button" aria-pressed={option.id === material?.id}
                  disabled={!catalog.variants.some(({ materialId, inStock }) => materialId === option.id && inStock !== false)}
                  onClick={() => chooseMaterial(option)}>
                  <i aria-hidden data-material={option.materialCode} style={{ color: presetMetalPreviewColor(option.name, option.materialCode) }} />
                  <span>{option.name}</span>
                </button>)}
              </div>
            </fieldset>}
            {variant && <PresetSizeWheel id={`${id}-size`} variants={variants} variant={variant} value={configuration.size}
              issue={sizeIssue && attemptedField === `${id}-size` ? sizeIssue : undefined} resizeFee={confirmed?.breakdown.resizeFee}
              onChoose={chooseSize} onEdit={(editing) => { if (editing) cancelQuoteIntent(); setEditingSize(editing); }} />}
            {variant && <fieldset className={styles.field}>
              <legend>Gemstone</legend>
              <div id={`${id}-stones`} tabIndex={-1}
                aria-describedby={attemptedField === `${id}-stones` && globalStoneIssue ? `${id}-stones-issue` : undefined}>
                {liveCatalog.standardStones === undefined && <p className={styles.muted} role="status">
                  {catalogRetry.loading ? "Loading compatible stones…" : <>Gemstone options could not be loaded. <button type="button"
                    className={styles.textAction} onClick={catalogRetry.refresh}>Try again</button></>}
                </p>}
                {liveCatalog.standardStones !== undefined && !positions.length && <p className={styles.muted}>
                  {catalog.slotTypes && !Object.keys(catalog.slotTypes).length ? "This design has no gemstone settings."
                    : catalog.slotTypes ? "No gemstones are available for the selected metal." : "No compatible gemstone options are listed for this configuration."}
                </p>}
                {positions.map((position) => <StoneChoice key={`${variant.id}:${position.slotNumber}`} position={position}
                  templateId={product.id} variantId={variant.id} stones={stones} onChoose={chooseStone}
                  issue={attemptedField === `${id}-stone-${position.slotNumber}-field` ? stoneIssues.get(position.slotNumber) : undefined}
                  slotType={catalog.slotTypes?.[position.slotNumber]} multiple={positions.length > 1}
                  quotedFee={confirmed ? quotedStones.find(({ slotNumber }) => slotNumber === position.slotNumber)?.price : undefined}
                  stone={stones.find((stone) => stone.slotNumber === position.slotNumber)} />)}
                {attemptedField === `${id}-stones` && globalStoneIssue && <div>
                  <p className={styles.fieldError} role="status" id={`${id}-stones-issue`}>
                    <CircleAlert size={14} aria-hidden />A saved gemstone is unavailable for this ring.
                  </p>
                  <button type="button" data-pdp-validation-control="" className={styles.textAction}
                    aria-describedby={`${id}-stones-issue`}
                    onClick={() => remember({ ...configuration, stones })}>Remove unavailable gemstones</button>
                </div>}
              </div>
            </fieldset>}
            {notice && <CustomerNotice tone="warning" appearance="panel">{notice}</CustomerNotice>}
          </section>
          {catalog.packages.length > 0 && <section className={styles.personalization} aria-labelledby={`${id}-personalize`}>
            <h2 className={styles.groupTitle} id={`${id}-personalize`}>Personalization</h2>
            <fieldset className={styles.field} id={`${id}-package`} tabIndex={-1} data-invalid={attemptedField === `${id}-package` || undefined}
              aria-describedby={attemptedField === `${id}-package` ? `${id}-package-issue` : undefined}>
              <legend className="sr-only">Engraving</legend>
              <div className={styles.packageOptions}>
                {packageOrder.filter((value) => catalog.packages.includes(value)).map((value) => {
                  const { icon: Icon, label } = engraving[value];
                  const fee = details.engravingFee(value);
                  return <label key={value}>
                    <input type="radio" name={`${id}-personalization`} value={value} checked={pack === value} aria-label={label}
                      data-pdp-validation-control=""
                      aria-describedby={attemptedField === `${id}-package` ? `${id}-package-issue` : undefined}
                      disabled={checkoutEdit?.scope === "guest" && value !== "NONE"}
                      onChange={() => { remember({ ...configuration, package: value, memoryEnabled: value !== "NONE" && memoryEnabled }); setNotice(""); }} />
                    <Icon size={19} strokeWidth={1.5} aria-hidden />
                    <span className={styles.packageName}><strong>{label}</strong>
                      <span className={styles.packageFee}>{fee === undefined ? "Priced in estimate" : fee === 0 ? "Included" : `+${formatVND(fee)}`}</span></span>
                  </label>;
                })}
              </div>
              {!editingCheckout && <p className={styles.muted}>Text engraving is currently unavailable.</p>}
              {checkoutEdit?.scope === "guest" && <p className={styles.muted}>Guest checkout is available for No engraving.</p>}
              {pack && pack !== "NONE" && <p className={styles.muted}>{engraving[pack].detail} Engraving begins after your first deposit and consent.</p>}
              {attemptedField === `${id}-package` && <p id={`${id}-package-issue`} className={styles.fieldError} role="status">
                <CircleAlert size={14} aria-hidden />Choose a personalization option.
              </p>}
            </fieldset>
            <Collapsible.Root open={memoryEligible} className="contents">
              <Collapsible.Content id={`${id}-memory-benefits`} className={styles.memoryReveal} inert={!memoryEligible}>
                <section className={styles.memoryOffer} aria-labelledby={`${id}-memory`}>
                  <h3 id={`${id}-memory`}>More than an engraving</h3>
                  <MemoryDiscoveryDrawer onOpenChange={setMemoryOpen} />
                  <label><input type="checkbox" checked={memoryEnabled} onChange={({ currentTarget }) =>
                    remember({ ...configuration, memoryEnabled: currentTarget.checked })} /> Add Digital Memory at no extra cost</label>
                </section>
              </Collapsible.Content>
            </Collapsible.Root>
          </section>}
        </fieldset>
      </div>
    </section>
    {!editingCheckout && <MobilePurchaseJump ticket={ticketRef} total={lunarPrice?.total ?? visiblePrice}
      caption={lunarPrice ? "Lunar preview total" : priceCaption}
      paused={editingSize || consultationOpen || (memoryOpen && memoryEligible)} />}
    <ProductDetailNotes catalogPhoto={images[1] ?? images[0]} model={model} color={previewColor}
      product={product} chapter={slide.id} collectionName={slide.title} siblings={siblings} lifetimeCarePublished={lifetimeCarePublished}
      material={material?.name} size={sizeValid ? size : undefined} gemstones={gemstonePreviews}
      personalization={pack} memoryEnabled={memoryEnabled} />
    {!editingCheckout && <PresetConsultation contact={contact} onOpenChange={setConsultationOpen} />}
    <CollectionFooter />
  </main>;
}

"use client";

import { ChevronRight, CircleAlert, Headphones, LoaderCircle, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { Collapsible } from "radix-ui";
import { customerToast as toast } from "@/lib/ui/customer-toast";
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/ui/site-footer";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import type { CollectionProduct, CollectionSlide } from "@/components/collection/collection-data";
import { CertifiedStonePicker } from "@/components/collection/certified-stone-picker";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { addStudioCartRings } from "@/components/shop/designer/studio-cart-add";
import { accountSignInHref } from "@/lib/account-destination";
import { accountClient, accountSessionChanged, getAccountSessionChannel } from "@/lib/account-client";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import { StoneSwatch } from "./gemstone-swatch";
import { DigitalMemoryBenefit } from "./digital-memory-benefit";
import { estimateFirstDeposit } from "@/lib/catalog/cart-checkout-quote";
import { distinctGemstoneChoices, type GemstoneChoice } from "@/lib/catalog/gemstone-selection";
import { publicRingTemplateIdSchema, type PublicCatalogMaterial, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { presetMetalPreviewColor } from "@/lib/catalog/ring-model-options";
import { PresetMaterialSwatch } from "./preset-material-swatch";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { compatiblePresetStone, presetVariant, type PresetCatalog, type PresetMaterial,
  type PresetVariant } from "@/lib/catalog/preset-configuration";
import { studioGemstonePositions, type StudioGemstonePosition } from "@/lib/catalog/studio-gemstones";
import { cartCheckoutHref, studioCartHref, studioChapterSchema, studioRingSchema } from "@/lib/catalog/studio-retail";
import { presetCheckoutDraftParam, rememberPresetCheckout } from "@/lib/catalog/preset-checkout-return";
import { studioSizeNumber } from "@/lib/catalog/studio-size";
import { formatVND } from "@/lib/formatters";
import { PriceAmount } from "@/components/ui/price-amount";
import { presetProductHref, presetProductReference, presetSelectionParams, presetStudioHref, presetStudioSignInLimit, readPresetStudioHandoff, requestedPresetSelection, type PresetStudioHandoff } from "@/lib/catalog/preset-studio-handoff";
import { readPresetStudioSignIn, storePresetStudioSignIn } from "@/lib/catalog/preset-studio-session";
import { reportQuoteTiming } from "@/lib/catalog/quote-timing";
import { ProductDetailNotes, splitPresetName, type RelatedPreset } from "./product-detail-notes";
import { PresetProductMedia, type PresetModel } from "./preset-product-media";
import { PresetSizeWheel } from "./preset-size-wheel";
import { MemoryDiscoveryDrawer } from "./memory-discovery-drawer";
import { MobilePurchaseJump, PresetConsultation, type PresetContactChannels } from "./preset-shopping-services";
import { useLunarCampaign } from "@/components/ui/lunar-campaign";
import { LunarPreviewFigures, LunarTicketHeader } from "@/components/ui/lunar-ticket";
import { lunarPreviewPrice } from "@/lib/ui/lunar-campaign";
import { usePresetQuote } from "./use-preset-quote";
import { publishedEngravingChoice, reviewPresetSize, reviewPresetStones } from "@/lib/catalog/configuration-validation";
import { catalogEstimateMoney } from "@/lib/catalog/configuration-estimate";
import { usePresetMediaFit } from "./use-preset-media-fit";
import { usePresetValidationFocus } from "./use-preset-validation-focus";
import { PresetStudioEntry } from "./preset-studio-entry";
import { EngravingSelection } from "./engraving-controls";
import { PersonalizationSection, SignatureDemoPurchase } from "./personalization-section";
import ProductKeepsakeEntry, { currentProductKeepsakeHistory, productKeepsakeSignInHistory, rememberProductKeepsakeSignIn } from "./product-keepsake-entry";
import { SignatureAtelier } from "./signature-atelier";
import { publishedPreviewScope, useSignatureAtelier } from "./use-signature-atelier";
import { signatureDemoHref } from "@/lib/catalog/signature-demo-route";
import { demoLivePackage, demoMemoryEligible, demoSignatureStatus, emptySignatureDemo, engravingKind, newDemoChoice, serviceNames, signatureDemoEstimate, signatureDemoIssues } from "@/lib/catalog/signature-demo";
import { isDigitalSignatureService } from "@/lib/catalog/mf01-configuration";
import { updateSignatureDemo, useRingEngravingPreview, useSignatureDemo } from "./use-signature-demo";
import { PresetCheckoutEditError, savePresetCheckoutEdit, usePresetCheckoutEdit } from "./use-preset-checkout-edit";
import styles from "./preset-product.module.css";

type Configuration = { variantId: string | undefined; size: string; stones: GemstoneChoice[]; package?: PublicRingPackage;
  material?: PresetMaterial["materialCode"]; memoryEnabled: boolean; certificateReviews?: number[]; stonesUnverified?: boolean;
  packageUnverified?: boolean; variantUnverified?: boolean; sizeUnverified?: boolean };
type PurchaseIssue = { text: string; draftId?: string; key?: string; inspectCart?: boolean; canCheckout?: boolean;
  retry?: PurchaseMode; reviewOptions?: boolean; signIn?: boolean };
type PurchaseMode = "checkout" | "bag";
type PriceApproval = { key: string; mode: PurchaseMode; total: number; money: string };

const packageOrder = ["NONE", "FINGERPRINT", "SOUNDWAVE"] as const;

function readConfiguration(catalog: PresetCatalog, search: URLSearchParams,
  preferredMaterial?: PublicCatalogMaterial["materialCode"]): Configuration {
  const handoff = readPresetStudioHandoff(catalog.templateId, search);
  const source = handoff && requestedPresetSelection(handoff);
  const review = source?.review;
  const pack = source?.package;
  const packageUnverified = handoff?.source.review?.package || handoff?.invalid.includes("package");
  const selectedId = source?.variant;
  const stones = source?.stones ?? [];
  const preferred = catalog.materials.find(({ materialCode }) => materialCode === (source?.material ?? preferredMaterial));
  const preferredVariant = presetVariant(catalog.variants.filter(({ materialId }) => materialId === preferred?.id), "");
  const variantId = selectedId ?? (review?.variant ? undefined : preferredVariant?.id ?? (!source?.material ? presetVariant(catalog.variants, "")?.id : undefined));
  const resolvedMaterial = catalog.materials.find(({ id }) => id === catalog.variants.find(({ id }) => id === variantId)?.materialId);
  return {
    variantId,
    material: source?.material,
    size: source?.size ?? "",
    stones,
    stonesUnverified: review?.stones,
    packageUnverified,
    sizeUnverified: review?.size,
    variantUnverified: review?.variant || Boolean(source?.material && source.material !== resolvedMaterial?.materialCode),
    package: pack,
    memoryEnabled: Boolean(source?.memory && isDigitalSignatureService(publishedEngravingChoice(catalog.packages, pack, packageUnverified))),
    certificateReviews: selectedId && catalog.variants.some(({ id }) => id === selectedId) ? review?.certificates
      : stones.filter(({ certifiedGemstoneId }) => certifiedGemstoneId).map(({ slotNumber }) => slotNumber),
  };
}

const configurationParams = ["variant", "material", "size", "stones", "package", "memory", "review", "handoff"];
const configurationSearch = (search: URLSearchParams) => JSON.stringify(configurationParams.map((key) => search.get(key)));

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
  const canBrowseCertified = certified.length > 0;
  return <div className={styles.stonePosition} id={`${labelId}-field`} tabIndex={-1} role="group"
    aria-labelledby={labelId} aria-describedby={issueId} data-invalid={Boolean(issue) || undefined}>
    <div className={styles.stoneHeading}>
      <span id={labelId} className={styles.stoneLabel}>{setting}{required ? " · Required" : ""}</span>
      {stone && !chosen && <span>Review selection</span>}
    </div>
    {noOptions && <p className={styles.muted}>No compatible gemstones for this setting and metal.</p>}
    {(!noOptions || !required) && <div className={styles.gemSwatches} role="radiogroup" aria-labelledby={labelId} aria-required={required || undefined}
        aria-invalid={Boolean(issue) || undefined} aria-describedby={issueId}>
        {!required && <StoneSwatch group={labelId} name="No gemstone" selected={!stone} issueId={issueId} onSelect={() => onChoose(slotNumber)} />}
        {standard.map(({ optionId, name, shape, color, inStock }) => <StoneSwatch key={optionId} group={labelId}
          name={name} shape={shape} color={color} unavailable={inStock === false} selected={!cert && stone?.optionId === optionId} issueId={issueId}
          onSelect={() => onChoose(slotNumber, { optionId, slotNumber })} />)}
        {cert && <StoneSwatch group={labelId} name={chosen?.name ?? "Certified gemstone"} shape={chosen?.shape} issueId={issueId}
          color={chosen?.color} selected unavailable={!canBrowseCertified} unavailableLabel="Needs review"
          onSelect={() => setCertifiedOpen(true)} onReselect={() => setCertifiedOpen(true)} />}
      </div>}
    {stone && quotedFee !== undefined && <p className={styles.stoneFee}>Selected stone · +{formatVND(quotedFee)}</p>}
    {standard.length > 0 && !certified.length && standard.every(({ inStock }) => inStock === false) &&
      <p className={styles.muted}>Compatible gemstones are out of stock.</p>}
    {canBrowseCertified && <div className={styles.certifiedAction}>
      <button type="button" ref={certTrigger} className={styles.textAction} aria-expanded={certifiedOpen}
        data-pdp-validation-control="" aria-describedby={issueId}
        onClick={() => setCertifiedOpen(!certifiedOpen)}>{certifiedOpen ? "Hide certified gemstones" : cert ? "Change certified gemstone" : "Browse certified gemstones"}</button>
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

export function ProductDetailPage({ slide, product, siblings, model, catalog, preferredMaterial, lifetimeCarePublished, contact,
  signatureDemo, offerSignatureDemo }: {
  slide: CollectionSlide; product: CollectionProduct; siblings: RelatedPreset[]; model: Promise<PresetModel | undefined>;
  catalog: PresetCatalog; preferredMaterial?: PublicCatalogMaterial["materialCode"];
  lifetimeCarePublished: boolean;
  contact?: PresetContactChannels;
  signatureDemo?: boolean;
  offerSignatureDemo?: boolean;
}) {
  const router = useRouter();
  const atelier = useSignatureAtelier();
  const search = useSearchParams();
  const navigate = useStorefrontNavigation();
  const purchaseLock = useRef(false);
  const purchaseRail = useRef<HTMLDivElement>(null);
  const ticketRef = useRef<HTMLElement>(null);
  usePresetMediaFit(purchaseRail);
  const quoteCheck = useRef<AbortController>(undefined);
  const currentPurchase = useRef<string>(undefined);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; quoteCheck.current?.abort(); quoteCheck.current = undefined; };
  }, []);
  const id = `preset-${product.id}`;
  const [configuration, setConfiguration] = useState(() => readConfiguration(catalog, search, preferredMaterial));
  const selectedSearch = configurationSearch(search);
  const lastConfigurationSearch = useRef(selectedSearch);
  const syncUrlConfiguration = useEffectEvent(() => {
    if (selectedSearch === lastConfigurationSearch.current || selectedSearch !== configurationSearch(new URLSearchParams(location.search))) return;
    lastConfigurationSearch.current = selectedSearch;
    cancelQuoteIntent();
    setConfiguration(readConfiguration(catalog, search, preferredMaterial));
  });
  useEffect(() => { syncUrlConfiguration(); }, [selectedSearch]);
  const editingCheckout = search.has(presetCheckoutDraftParam);
  const demo = Boolean(signatureDemo && !editingCheckout && !search.has("handoff"));
  const initialDemo = useMemo(() => {
    const pack = configuration.package;
    const selected = demo ? publishedEngravingChoice(catalog.packages, pack, configuration.packageUnverified) : undefined;
    if (selected === "NONE") return { ...emptySignatureDemo, noEngravingSelected: true };
    return selected ? { ...emptySignatureDemo, choices: [newDemoChoice(selected)], memory: configuration.memoryEnabled } : emptySignatureDemo;
  }, [demo, configuration.package, configuration.packageUnverified, configuration.memoryEnabled, catalog.packages]);
  const demoState = useSignatureDemo(demo ? product.id : "", initialDemo);
  const checkoutDraftId = publicRingTemplateIdSchema.safeParse(search.get(presetCheckoutDraftParam)).data;
  const editResult = usePresetCheckoutEdit(checkoutDraftId, product.id, (seed) => {
    const stones = (seed.gemstones ?? []).map((stone) => ({ slotNumber: stone.slotNumber, optionId: stone.optionId,
      ...(stone.kind === "certified" && { certifiedGemstoneId: stone.id, priceVersionId: stone.priceVersionId }) }));
    setConfiguration({ variantId: seed.variantId, size: String(seed.targetSize), stones, package: seed.personalizationPackage,
      memoryEnabled: seed.memoryEnabled && isDigitalSignatureService(publishedEngravingChoice(catalog.packages, seed.personalizationPackage)) });
  });
  const checkoutEdit = editResult?.edit;
  const [editMustReopen, setEditMustReopen] = useState(false);
  const returnToCheckout = checkoutDraftId ? cartCheckoutHref([checkoutDraftId]) : "/cart";
  const [checking, setChecking] = useState<PurchaseMode>();
  const [account, setAccount] = useState<"signed-in" | "signed-out" | "unavailable">();
  const [priceActor, setPriceActor] = useState<string>();
  const [sessionAttempt, retrySession] = useState(0);
  useEffect(() => {
    let revision = 0;
    const refresh = () => {
      const requested = ++revision;
      void accountClient.session().then((session) => {
        if (requested !== revision) return;
        setAccount(session.state);
        setPriceActor(session.state === "signed-in" ? session.account.id : undefined);
      }, () => {
        if (requested === revision) { setAccount("unavailable"); setPriceActor(undefined); }
      });
    };
    const refreshAfterSessionChange = () => {
      currentPurchase.current = undefined;
      quoteCheck.current?.abort();
      quoteCheck.current = undefined;
      setChecking(undefined);
      setAccount(undefined);
      setPriceActor(undefined);
      refresh();
    };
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
  const signInReturn = presetProductReference(search);
  useEffect(() => {
    if (!signInReturn) return;
    const frame = requestAnimationFrame(() => {
      let destination: string | undefined;
      try { destination = readPresetStudioSignIn(sessionStorage, product.id, signInReturn, Date.now(), location.pathname); }
      catch { /* The existing product remains available. */ }
      if (destination) {
        setConfiguration(readConfiguration(catalog, new URL(destination, location.origin).searchParams, preferredMaterial));
        history.replaceState(productKeepsakeSignInHistory(product.id, destination), "", destination);
      } else {
        setPurchase({ text: "This sign-in link expired or belongs to another tab. Review your ring before continuing." });
        history.replaceState(null, "", location.pathname);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [catalog, preferredMaterial, product.id, signInReturn]);
  const [pending, setPending] = useState<PurchaseMode>();
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [keepsakeOpen, setKeepsakeOpen] = useState(false);
  const [consultationOpen, setConsultationOpen] = useState(false);
  const [editingSize, setEditingSize] = useState(false);
  const [validationRequest, setValidationRequest] = useState<{ target: string }>();
  const focusValidation = usePresetValidationFocus(validationRequest);
  const lunarTicket = useLunarCampaign();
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
  const stoneReview = useMemo(() => reviewPresetStones(liveCatalog.standardStones !== undefined, positions,
    configuration.stones, configuration.certificateReviews),
  [liveCatalog.standardStones, positions, configuration.stones, configuration.certificateReviews]);
  const stones = stoneReview.effective;
  const gemstonePreviews = useMemo<GemstonePreview[]>(() => stones.flatMap((stone) => {
    const option = compatiblePresetStone(positions, stone);
    return option ? [{ ...option, name: option.name ?? "Certified gemstone", slotNumber: stone.slotNumber }] : [];
  }), [positions, stones]);
  const sizeValid = !configuration.sizeUnverified && !reviewPresetSize(configuration.size, variant);
  const size = studioSizeNumber(configuration.size);
  const demoPublishedPackage = demo ? demoLivePackage(demoState, catalog.packages) : undefined;
  const simulatedPurchase = demo && !demoPublishedPackage;
  const pack = demo ? demoPublishedPackage : publishedEngravingChoice(catalog.packages, configuration.package, configuration.packageUnverified);
  const signature = useRingEngravingPreview(product.id, catalog.packages, demo, engravingKind(pack), undefined, initialDemo);
  const packageValid = Boolean(pack);
  const stoneIssues = new Map(stoneReview.issues.flatMap<[number, string]>(({ kind, slotNumber }) => {
    if (slotNumber === undefined || !positions.some((position) => position.slotNumber === slotNumber)) return [];
    return [[slotNumber, kind === "incomplete" ? "Choose a gemstone for this setting."
      : kind === "unknown" ? "Confirm the certified gemstone for this metal or choose another."
        : kind === "unavailable" ? "This gemstone is out of stock. Choose another." : "Choose a compatible gemstone for this setting."]];
  }));
  const firstStoneIssue = stoneIssues.keys().next().value;
  const globalStoneIssue = configuration.stonesUnverified || liveCatalog.standardStones !== undefined &&
    stoneReview.issues.some(({ slotNumber }) => slotNumber === undefined || !positions.some((position) => position.slotNumber === slotNumber));
  const sizeIssue = !sizeValid && (configuration.sizeUnverified && !reviewPresetSize(configuration.size, variant)
    ? "Confirm your carried size for this metal." : configuration.size ? "Choose a size available in this metal." : "Please select your ring size.");
  const stoneIssue = configuration.stonesUnverified || stoneReview.requiresResolution;
  const materialBlocked = !variant || variant.inStock === false || Boolean(configuration.variantUnverified);
  const noMaterial = !catalog.variants.some(({ inStock }) => inStock !== false);
  const unavailable = materialBlocked || !catalog.packages.length || liveCatalog.standardStones === undefined;
  const blockedField = materialBlocked ? `${id}-material` : !sizeValid ? `${id}-size` : globalStoneIssue ? `${id}-stones`
    : firstStoneIssue !== undefined ? `${id}-stone-${firstStoneIssue}-field`
    : stoneIssue ? `${id}-stones` : !packageValid ? `${id}-package` : undefined;
  const attemptedField = validationRequest?.target === blockedField ? validationRequest?.target : undefined;
  if (validationRequest && !attemptedField) setValidationRequest(undefined);
  const quoteSize = sizeValid ? size : variant?.standardSize;
  const quotePackage = pack ?? (!demo && !configuration.package && !configuration.packageUnverified && catalog.packages.includes("NONE") ? "NONE" : undefined);
  const canQuote = Boolean(!simulatedPurchase && (!editingCheckout || checkoutEdit) && !unavailable && !stoneIssue &&
    !configuration.sizeUnverified && (!configuration.size || sizeValid));
  const variantId = variant?.id;
  const quoteInput = useMemo(() => canQuote && variantId && quoteSize && quotePackage ? {
    templateCode: catalog.templateCode, templateId: product.id, variantId,
    targetSize: quoteSize, personalizationPackage: quotePackage, ...(stones.length && { gemstones: stones }),
  } : undefined, [canQuote, catalog.templateCode, product.id, variantId, quoteSize, quotePackage, stones]);
  const details = usePresetQuote(quoteInput, catalog.packages);
  const latestQuote = details.verified?.quote;
  const confirmed = details.fresh ? latestQuote : undefined;
  const quotedStones = details.verified?.priced ?? [];
  const verifiedAmount = confirmed?.estimatedTotal;
  const failed = details.error;
  const [lastQuote, setLastQuote] = useState<{ key: string; basis: string; expires: number; total: number; fee: number; money: string }>();
  if (latestQuote && details.verified && details.key && details.basis && details.expiry &&
      (lastQuote?.key !== details.key || lastQuote.expires !== details.expiry)) {
    setLastQuote({ key: details.key, basis: details.basis, expires: details.expiry,
      total: latestQuote.estimatedTotal, fee: latestQuote.breakdown.personalizationFee, money: catalogEstimateMoney(details.verified) });
  }
  const nextFee = pack && details.engravingFee(pack);
  const provisional = details.loading && lastQuote && lastQuote.key !== details.key && lastQuote.basis === details.basis && details.isFresh(lastQuote.expires) &&
    nextFee !== undefined ? lastQuote.total - lastQuote.fee + nextFee : undefined;
  const visiblePrice = confirmed?.estimatedTotal ?? provisional ?? lastQuote?.total;
  const deposit = confirmed && sizeValid && pack === "NONE" ? estimateFirstDeposit({ finalTotal: confirmed.estimatedTotal }) : undefined;
  const lunarPrice = lunarPreviewPrice(lunarTicket, visiblePrice);
  const demoEstimate = simulatedPurchase ? signatureDemoEstimate(demoState).total : undefined;
  const demoLunarPrice = lunarPreviewPrice(lunarTicket, demoEstimate);
  const reference = confirmed && [!sizeValid && `Size ${quoteSize}`, !pack && "No engraving"].filter(Boolean).join(" · ");
  const priceCaption = confirmed ? reference ? `Reference estimate · ${reference}` : "Estimated total"
    : provisional !== undefined ? "Provisional estimate" : visiblePrice !== undefined ? "Previous estimate" : failed ? "Estimate unavailable" : "Estimate";
  const quoteStatusKey = details.loading ? JSON.stringify([details.key, details.requestAttempt]) : undefined;
  const [slowQuote, setSlowQuote] = useState<string>();
  useEffect(() => {
    if (!quoteStatusKey) return;
    const timer = window.setTimeout(() => setSlowQuote(quoteStatusKey), 240);
    return () => window.clearTimeout(timer);
  }, [quoteStatusKey]);
  const checkingPrice = Boolean(checking || (quoteStatusKey && quoteStatusKey === slowQuote));
  const updatingEstimate = checkingPrice && !checking && lunarTicket !== "preview";
  useEffect(() => {
    if (verifiedAmount !== undefined && details.trace) reportQuoteTiming("rendered-price", { trace: details.trace });
  }, [verifiedAmount, details.expiry, details.trace]);
  const memoryEligible = demo ? demoMemoryEligible(demoState.choices) : isDigitalSignatureService(pack);
  const memoryEnabled = memoryEligible && (demo ? demoState.memory : configuration.memoryEnabled);
  const memoryStatusKey = JSON.stringify([product.id, checkoutDraftId, account, priceActor, demo, demo ? demoState.choices.map(({ service }) => service) : pack]);
  const [memoryDraftStatus, setMemoryDraftStatus] = useState<{ key: string; label: string }>();
  const reportMemoryDraftStatus = useCallback((label?: string) => {
    setMemoryDraftStatus(label ? { key: memoryStatusKey, label } : undefined);
  }, [memoryStatusKey]);
  const needsAccount = packageValid && pack !== "NONE";
  const signInRequired = needsAccount && account === "signed-out";
  const accountPending = account === undefined;
  const accountUnavailable = account === "unavailable";
  const purchaseHint = accountUnavailable ? "Couldn’t check your account."
    : signInRequired ? "Sign in to order engraving. Your selections will be saved."
      : pack === "NONE" && account === "signed-out" ? "Guest checkout is available for this configuration." : undefined;
  const purchaseKey = JSON.stringify([details.key, pack, memoryEnabled, account, priceActor, checkoutDraftId, checkoutEdit?.seed.revision]);
  useLayoutEffect(() => {
    currentPurchase.current = purchaseKey;
    return () => { currentPurchase.current = undefined; };
  }, [purchaseKey]);
  const engravingScope = JSON.stringify([product.id, checkoutDraftId, checkoutEdit?.seed.revision, priceActor, account]);
  const preparedEngraving = !demo && isDigitalSignatureService(pack) ? atelier.publishedChoice(engravingScope, pack) : undefined;
  const demoEngravingIssues = demo ? signatureDemoIssues(demoState) : undefined;
  const engravingSummary = demo ? demoState.choices.map((choice) => ({ name: serviceNames[choice.service],
    status: demoEngravingIssues?.[choice.service] ? "Placement needs review · Demo" : demoSignatureStatus(choice) }))
    : isDigitalSignatureService(pack) ? [{ name: serviceNames[pack],
      status: preparedEngraving?.prepared ? demoSignatureStatus(preparedEngraving) : "Selected · Preview setup optional" }] : [];
  const saved = sizeValid && purchase?.key === purchaseKey && purchase.draftId ? purchase : undefined;
  const currentApproval = approval?.key === purchaseKey ? approval : undefined;
  const pricingMessage = checkingPrice ? "Checking price…"
    : currentApproval ? `Price updated to ${formatVND(currentApproval.total)}. Confirm to continue.`
      : failed;
  const retryAccount = accountUnavailable && !checking && !currentApproval && !failed;
  const purchaseSelection = variant ? [material?.name, sizeValid ? `Size ${size}` : undefined,
    gemstonePreviews.length === 1 ? gemstonePreviews[0].name : gemstonePreviews.length > 1 ? `${gemstonePreviews.length} gemstones` : undefined,
    pack === "NONE" ? "No engraving" : pack ? serviceNames[pack] : undefined].filter(Boolean).join(" · ") : "";
  const exactPrevious = details.key && lastQuote?.key === details.key ? lastQuote : undefined;
  const canStartPurchase = Boolean(confirmed || (exactPrevious && !details.loading));
  const actionsBlocked = Boolean(pending || editingSize || noMaterial || !catalog.packages.length || purchase?.inspectCart || (saved && !saved.canCheckout) ||
    (editingCheckout && (!checkoutEdit || editMustReopen || (checkoutEdit.scope === "guest" && pack !== "NONE"))));
  const catalogPreset: PresetStudioHandoff = { templateId: product.id, collection: studioChapterSchema.safeParse(slide.id).data, variant: configuration.variantId,
    material: configuration.material ?? material?.materialCode, package: configuration.package, size: configuration.size || undefined,
    stones: configuration.stones, memory: configuration.memoryEnabled &&
      isDigitalSignatureService(publishedEngravingChoice(catalog.packages, configuration.package, configuration.packageUnverified)),
    review: { package: configuration.packageUnverified, stones: configuration.stonesUnverified, size: configuration.sizeUnverified,
      variant: configuration.variantUnverified, certificates: configuration.certificateReviews } };
  const preset = demo ? { ...catalogPreset, package: pack, memory: Boolean(pack && memoryEnabled),
    review: { ...catalogPreset.review, package: undefined }, ...(simulatedPurchase && { intent: "package" as const }) } : catalogPreset;
  const images = useMemo(() => [...new Set(product.gallery.length ? product.gallery : product.image ? [product.image] : [])],
    [product.gallery, product.image]);
  const previewColor = presetMetalPreviewColor(material?.name ?? product.metal, material?.materialCode);
  const customArtwork = (variant && orderRingThumbnailPath({ templateCode: catalog.templateCode, variantId: variant.id, stones: [] },
    material?.materialCode ?? material?.name ?? product.metal)) ?? images[0];
  const { title: productName, edition } = splitPresetName(product.name);
  const collectionLabel = /\bcollection$/i.test(slide.title) ? slide.title : `${slide.title} Collection`;

  function signInToPreset(keepsake = false) {
    const destination = presetProductHref(preset);
    if (destination.length <= presetStudioSignInLimit) {
      if (keepsake) rememberProductKeepsakeSignIn(product.id, destination);
      return accountSignInHref(destination);
    }
    let short: string | undefined;
    try { short = storePresetStudioSignIn(sessionStorage, destination, crypto.randomUUID()); }
    catch { /* Keep this page and its current configuration available. */ }
    if (short) {
      if (keepsake) rememberProductKeepsakeSignIn(product.id, destination);
      return accountSignInHref(short);
    }
    setPurchase({ text: "This tab could not keep the full configuration through sign-in. Keep this page open and allow browser storage to continue." });
  }

  function remember(next: Configuration) {
    cancelQuoteIntent();
    setConfiguration(next);
    const url = new URL(window.location.href);
    const chosen = catalog.variants.find(({ id }) => id === next.variantId);
    const code = catalog.materials.find(({ id }) => id === chosen?.materialId)?.materialCode;
    const requestedSize = studioSizeNumber(next.size);
    const parameters = presetSelectionParams({ variant: next.variantId, material: next.material ?? code,
      size: Number.isFinite(requestedSize) && requestedSize > 0 ? String(requestedSize) : undefined,
      stones: next.stones, package: next.package, memory: next.memoryEnabled && !next.packageUnverified &&
        isDigitalSignatureService(next.package) && catalog.packages.includes(next.package),
      review: { package: next.packageUnverified, stones: next.stonesUnverified, variant: next.variantUnverified,
        size: next.sizeUnverified, certificates: next.certificateReviews } });
    for (const name of configurationParams) {
      if (name === "handoff") continue;
      if ((name === "package" && next.packageUnverified && !next.package) || (name === "stones" && next.stonesUnverified && !next.stones.length)) continue;
      const value = parameters.get(name);
      if (value) url.searchParams.set(name, value); else url.searchParams.delete(name);
    }
    if (url.href !== location.href) {
      lastConfigurationSearch.current = configurationSearch(url.searchParams);
      history.replaceState(currentProductKeepsakeHistory(), "", url);
    }
  }

  function updateVariant(next: PresetVariant, nextSize: string, explanation = "", sizeUnverified = configuration.sizeUnverified) {
    const certificateReviews = configuration.stones.filter(({ certifiedGemstoneId }) => certifiedGemstoneId).map(({ slotNumber }) => slotNumber);
    const review = reviewPresetStones(liveCatalog.standardStones !== undefined, studioGemstonePositions(liveCatalog, next.id),
      configuration.stones, certificateReviews);
    const nextMaterial = catalog.materials.find(({ id }) => id === next.materialId)?.materialCode;
    remember({ ...configuration, variantId: next.id, material: nextMaterial, variantUnverified: false, size: nextSize, sizeUnverified, certificateReviews });
    setNotice(explanation || (review.issues.some(({ kind }) => kind !== "incomplete") ? "Review your selected gemstones for this metal." : ""));
    if (!purchase?.inspectCart && !purchase?.draftId) setPurchase(undefined);
  }

  function chooseMaterial(next: PresetMaterial) {
    if (next.id === material?.id && !materialBlocked) return;
    const available = catalog.variants.filter(({ materialId }) => materialId === next.id);
    const matched = presetVariant(available, configuration.size);
    const candidate = matched ?? presetVariant(available, "");
    if (candidate) updateVariant(candidate, configuration.size,
      !matched && configuration.size ? "Choose a size for this material." : "");
  }

  function chooseSize(value: string) {
    const reconfirming = configuration.sizeUnverified && studioSizeNumber(value) === studioSizeNumber(configuration.size)
      && !reviewPresetSize(value, variant);
    const next = reconfirming ? variant : presetVariant(variants, value, variant?.id);
    if (!next) return;
    if (next.id !== variant?.id) updateVariant(next, value, "", false);
    else { remember({ ...configuration, size: value, sizeUnverified: false }); setNotice(""); }
  }

  function prepareStudioHandoff() {
    if (demo) updateSignatureDemo(product.id, (current) => current === emptySignatureDemo ? initialDemo : current);
    else if (isDigitalSignatureService(pack)) {
      atelier.preparePublishedHandoff(engravingScope, publishedPreviewScope(priceActor, product.id, variant?.id), pack);
    }
    cancelQuoteIntent();
  }

  function discussCustomSize() {
    prepareStudioHandoff();
    const href = presetStudioHref({ ...preset, intent: "custom-size" });
    const destination = demo ? signatureDemoHref(href) : href;
    if (navigate) navigate(destination);
    else router.push(destination);
  }

  function chooseStone(slotNumber: number, stone?: GemstoneChoice) {
    const rest = configuration.stones.filter((value) => value.slotNumber !== slotNumber);
    const requested = stone ? [...rest, stone].sort((a, b) => a.slotNumber - b.slotNumber) : rest;
    if (!distinctGemstoneChoices(requested)) return;
    remember({ ...configuration, stones: requested,
      certificateReviews: configuration.certificateReviews?.filter((slot) => slot !== slotNumber) });
    setNotice("");
  }

  function checkout(draftId: string) {
    rememberPresetCheckout(draftId, presetSelectionParams(preset));
    const destination = cartCheckoutHref([draftId]);
    if (navigate) navigate(destination); else router.push(destination);
  }

  async function buy(mode: PurchaseMode) {
    if (!atelier.allowPurchase()) return;
    if (simulatedPurchase) return;
    if (actionsBlocked || purchaseLock.current || quoteCheck.current || (currentApproval && currentApproval.mode !== mode)) return;
    if (accountPending || accountUnavailable) return;
    if (blockedField) {
      setValidationRequest({ target: blockedField });
      return;
    }
    if (signInRequired) {
      const href = signInToPreset();
      if (!href) return;
      if (navigate) navigate(href); else router.push(href);
      return;
    }
    if (!variant || !pack || !canStartPurchase || details.loading) return;
    const isCurrent = () => mounted.current && currentPurchase.current === purchaseKey;
    let fresh: Awaited<ReturnType<typeof details.revalidate>>;
    {
      const controller = new AbortController();
      quoteCheck.current = controller;
      setChecking(mode);
      if (!saved) setPurchase(undefined);
      try {
        fresh = await details.revalidate(controller.signal);
        if (!isCurrent() || quoteCheck.current !== controller) return;
      } catch (cause) {
        if (isCurrent() && quoteCheck.current === controller) {
          setPurchase({ ...saved, text: cause instanceof Error ? cause.message : "Price could not be checked. Try again.", retry: mode });
        }
        return;
      } finally {
        if (quoteCheck.current === controller) {
          quoteCheck.current = undefined;
          setChecking(undefined);
        }
      }
      const money = catalogEstimateMoney(fresh);
      if (money !== (currentApproval?.money ?? exactPrevious?.money)) {
        setApproval({ key: purchaseKey, mode, total: fresh.quote.estimatedTotal, money });
        return;
      }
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
          if (isCurrent()) checkout(receipt.draftId);
        } catch (error) {
          if (!isCurrent()) return;
          if (error instanceof PresetCheckoutEditError && error.reopen) setEditMustReopen(true);
          if (error instanceof PresetCheckoutEditError && error.code === "price-changed") details.refresh();
          setPurchase({ text: error instanceof Error ? error.message : "The ring could not be saved." });
        }
        return;
      }
      await addStudioCartRings([{ id: product.id, selection }], (_, receipt) => {
        if (!isCurrent()) return;
        if (receipt.price !== selection.estimatedPrice) {
          setPurchase({ text: "Your ring is in the bag with an updated price. Review it before checking out.", draftId: receipt.draftId, key: purchaseKey });
          return;
        }
          setPurchase({ text: "", draftId: receipt.draftId, key: purchaseKey, canCheckout: true });
          if (mode === "bag") {
            toast.success("Added to your bag.", {
              id: `cart-added:${receipt.draftId}`,
              action: { label: "View bag", onClick: () => {
                const href = studioCartHref([receipt.draftId]);
                if (navigate) navigate(href); else router.push(href);
              } },
            });
          }
        if (mode === "checkout") checkout(receipt.draftId);
      }, (text, inspectCart, code) => {
        if (!isCurrent()) return;
        if (code === "sign-in-required") {
          const href = signInToPreset();
          if (!href) return;
          if (navigate) navigate(href); else router.push(href);
          return;
        }
        const reviewOptions = code === "out-of-stock" || code === "invalid-selection";
        const signIn = code === "account-session";
        setPurchase({ text, inspectCart, reviewOptions, signIn, retry: !inspectCart && !reviewOptions && !signIn ? mode : undefined });
        if (!inspectCart && (code === "price-changed" || code === "out-of-stock")) details.refresh();
      }, {
        owner: account === "signed-in" ? { key: "account", accountId: priceActor } : { key: "guest" },
        beforeSend: () => {
          if (!isCurrent()) throw new Error("The current ring selection changed.");
        },
      });
    } finally {
      purchaseLock.current = false;
      if (mounted.current) setPending(undefined);
    }
  }

  return <main className={styles.boutique} data-preset-product onFocusCapture={focusValidation}>
    <section className={`${styles.contentRail} ${styles.purchase}`} aria-labelledby={`${id}-title`}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/collection">Collections</Link><ChevronRight size={12} aria-hidden />
        <Link href={`/collection/${slide.id}#pieces`}>{slide.title}</Link>
        <span className="sr-only" aria-current="page">{product.name}</span>
      </nav>
      <div className={atelier.active ? "sr-only" : styles.identityColumn}>
        <header className={styles.identity}>
          <p className={styles.collectionName}>{collectionLabel}</p>
          <h1 id={`${id}-title`}>{productName}{edition && <> <span className={styles.edition}>{edition}</span></>}</h1>
          {product.description && <p className={styles.lead}>{product.description}</p>}
        </header>
      </div>
      <div ref={purchaseRail} className={styles.purchaseRail}>
        <div className={styles.mediaColumn} data-pdp-media-column data-signature-ring>
          <PresetProductMedia name={product.name} images={images} catalogRenderOnly={!product.gallery.length && Boolean(product.image)}
            model={model} pauseRotation={atelier.active || consultationOpen || keepsakeOpen || (memoryOpen && memoryEligible)}
            engraving={atelier.preview ?? signature.sample.preview} engravingFocus={atelier.active ? atelier.focus : undefined}
            engravingEditing={atelier.active}
            engravingContext={{ ringId: product.id, templateCode: catalog.templateCode }}
            color={previewColor} gemstones={gemstonePreviews} onHandTemplate={product.id}
            onHandConfigurationReady={Boolean(!materialBlocked && !configuration.stonesUnverified &&
              (!configuration.stones.length || stones.length === configuration.stones.length))} />
        </div>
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
          {simulatedPurchase ? <><p className="mb-3 text-sm text-shop-muted">
            {demoState.choices.length || demoState.noEngravingSelected
              ? "This selection is a design preview. Open Studio to continue with your choices, or choose a supported catalog option for a real quote."
              : "Choose a published engraving option or No engraving to get a real quote."}
          </p><SignatureDemoPurchase ringId={product.id} actionClassName={`${styles.actions} ${styles.ticketStub}`}
            beforePurchase={atelier.allowPurchase}
            buyClassName={styles.buy} bagClassName={styles.design}
            figures={demoLunarPrice ? <LunarPreviewFigures price={demoLunarPrice} showDeposit={sizeValid} simulated /> : undefined}
            configurationReady={!materialBlocked && sizeValid && !stoneIssue && liveCatalog.standardStones !== undefined}
            onReview={() => { if (blockedField && blockedField !== `${id}-package`) setValidationRequest({ target: blockedField }); }} /></> : <>
          {lunarTicket === "preview" ? <LunarPreviewFigures price={lunarPrice} showDeposit={deposit !== undefined}
            caption={!confirmed || !pack ? `Lunar preview · ${priceCaption}` : undefined}
            referenceSize={!sizeValid && quoteSize ? quoteSize : undefined} /> : <div className={styles.purchaseFigures}
            data-deposit-eligible={Boolean(sizeValid && pack === "NONE") || undefined}>
            <div className={styles.price}>
              <span>{updatingEstimate && <LoaderCircle size={13} className="motion-safe:animate-spin shrink-0" aria-hidden />}{priceCaption}</span>
              <strong data-previous={!confirmed || undefined}>
                <PriceAmount amount={visiblePrice ?? null} fallback="—" variant="display" compactCurrency={Boolean(lunarTicket)} className={styles.ticketAmount} />
              </strong>
            </div>
            {deposit !== undefined && <div className={styles.deposit}>
              <span>Estimated first deposit</span><strong><PriceAmount amount={deposit} variant="deposit" /></strong>
            </div>}
          </div>}
          {purchaseSelection && <p className={styles.purchaseSelection}>{purchaseSelection}</p>}
          {(noMaterial || !catalog.packages.length) && <CustomerNotice className={styles.feedback} tone="warning" appearance="panel">
            {catalog.variants.length && noMaterial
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
                : currentApproval?.mode === "checkout" ? "Confirm & buy" : "Buy Now"}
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
          <div className="sr-only" role="status" aria-atomic="true">{pricingMessage ||
            (confirmed && `${priceCaption} ${formatVND(confirmed.estimatedTotal)}`)}</div>
          {((!updatingEstimate && pricingMessage) || purchaseHint || checking || currentApproval || retryAccount) && <div className={styles.priceStatus}>
            <span>
              {checkingPrice && !updatingEstimate && <LoaderCircle size={13} className="motion-safe:animate-spin" aria-hidden />}
              {(!updatingEstimate && pricingMessage) || purchaseHint}
            </span>
            {(checking || currentApproval) && <button type="button" onClick={cancelQuoteIntent}>Cancel</button>}
            {failed && !checking && !currentApproval && <button type="button" onClick={details.refresh}>Retry estimate</button>}
            {retryAccount && <button type="button" onClick={() => { setAccount(undefined); retrySession((attempt) => attempt + 1); }}>Try again</button>}
          </div>}
          {purchase?.text && (!purchase.draftId || saved) && <CustomerNotice className={styles.feedback} appearance="panel"
            tone={purchase.retry ? "error" : saved?.canCheckout ? "success" : saved ? "warning" : "error"}>
            {purchase.text}
            {purchase.inspectCart && <> <Link className={styles.feedbackAction} href="/cart">Check your cart</Link></>}
            {purchase.reviewOptions && <> <button type="button" className={styles.feedbackAction}
              onClick={() => document.getElementById(`${id}-options`)?.focus()}>Review options</button></>}
            {purchase.signIn && <> <button type="button" className={styles.feedbackAction} onClick={() => {
              const href = signInToPreset();
              if (href) { if (navigate) navigate(href); else router.push(href); }
            }}>Sign in again</button></>}
            {purchase.retry && !failed && <> <button type="button" className={styles.feedbackAction}
              disabled={!canStartPurchase || actionsBlocked || Boolean(checking)} onClick={() => { if (purchase.retry) void buy(purchase.retry); }}>Try again</button></>}
          </CustomerNotice>}
          </>}
        </section>
      </div>
      <div className={styles.information}>
        {!atelier.active && !editingCheckout && <PresetStudioEntry id={`${id}-custom`} href={demo
            ? signatureDemoHref(presetStudioHref(preset))
            : presetStudioHref(preset)} artwork={customArtwork}
            pending={Boolean(pending)} onNavigate={prepareStudioHandoff} />}
        {editingCheckout && <div className={`${styles.checkoutEdit} mb-4 grid gap-2 text-sm`}>
          <Link href={returnToCheckout} className={styles.feedbackAction}>Back to checkout</Link>
          {editResult?.error || !checkoutDraftId ? <CustomerNotice tone="error" appearance="panel">{editResult?.error ?? "Open Edit ring from checkout to continue."}</CustomerNotice>
            : !checkoutEdit ? <p role="status">Opening your saved ring…</p> : <p>Your changes will update the ring in checkout.</p>}
        </div>}
        <fieldset className={atelier.active ? "hidden" : styles.options} hidden={atelier.active} id={`${id}-options`} tabIndex={-1}
          disabled={Boolean(pending || (editingCheckout && (!checkoutEdit || editMustReopen)))} aria-label="Ring configuration">
          <section className={styles.optionGroup} aria-labelledby={`${id}-ring`}>
            <h2 className={styles.groupTitle} id={`${id}-ring`}>Configure your ring</h2>
            {catalog.materials.length > 0 && <fieldset id={`${id}-material`} tabIndex={-1} className={styles.field}>
              <legend>Material</legend>
              <div className={styles.swatches}>
                {catalog.materials.filter(({ id }) => catalog.variants.some(({ materialId }) => materialId === id)).map((option) => {
                  const inStock = catalog.variants.some(({ materialId, inStock }) => materialId === option.id && inStock !== false);
                  return <button key={option.id} type="button" aria-pressed={option.id === material?.id && !configuration.variantUnverified}
                    disabled={!inStock} data-pdp-validation-control="" onClick={() => chooseMaterial(option)}>
                    <PresetMaterialSwatch name={option.name} code={option.materialCode} />
                    <span>{option.name}{!inStock && <small className="mt-0.5 block text-xs font-medium">Out of stock</small>}</span>
                  </button>;
                })}
              </div>
              {attemptedField === `${id}-material` && <p role="status" className={styles.fieldError}>
                {variant?.inStock === false ? "This metal is out of stock. Choose another available metal." : "Choose an available metal for this ring."}
              </p>}
            </fieldset>}
            {variant && <PresetSizeWheel id={`${id}-size`} variants={variants} variant={variant} value={configuration.size}
              issue={sizeIssue && attemptedField === `${id}-size` ? sizeIssue : undefined} resizeFee={confirmed?.breakdown.resizeFee}
              confirmSize={configuration.sizeUnverified} onOutsideRange={editingCheckout ? undefined : discussCustomSize}
              onChoose={chooseSize} onEdit={(editing) => { if (editing) cancelQuoteIntent(); setEditingSize(editing); }} />}
            {variant && <fieldset className={styles.field} id={`${id}-stones`} tabIndex={-1}
                aria-describedby={attemptedField === `${id}-stones` && globalStoneIssue ? `${id}-stones-issue` : undefined}>
              <legend>Gemstones</legend>
                {liveCatalog.standardStones === undefined && <p className={styles.muted} role="status">
                  {catalogRetry.loading ? "Loading compatible stones…" : <>Gemstone options could not be loaded. <button type="button"
                    className={styles.textAction} onClick={catalogRetry.refresh}>Try again</button></>}
                </p>}
                {liveCatalog.standardStones !== undefined && !positions.length && <p className={styles.muted}>
                  {catalog.slotTypes && !Object.keys(catalog.slotTypes).length ? "This design has no gemstone settings."
                    : catalog.slotTypes ? "No gemstones are available for the selected metal." : "No compatible gemstone options are listed for this configuration."}
                </p>}
                {positions.map((position) => <StoneChoice key={`${variant.id}:${position.slotNumber}`} position={position}
                  templateId={product.id} variantId={variant.id} stones={configuration.stones} onChoose={chooseStone}
                  issue={attemptedField === `${id}-stone-${position.slotNumber}-field` ? stoneIssues.get(position.slotNumber) : undefined}
                  slotType={catalog.slotTypes?.[position.slotNumber]} multiple={positions.length > 1}
                  quotedFee={confirmed ? quotedStones.find(({ slotNumber }) => slotNumber === position.slotNumber)?.price : undefined}
                  stone={configuration.stones.find((stone) => stone.slotNumber === position.slotNumber)} />)}
                {attemptedField === `${id}-stones` && globalStoneIssue && <div>
                  <p className={styles.fieldError} role="status" id={`${id}-stones-issue`}>
                    <CircleAlert size={14} aria-hidden />Some saved gemstones could not be verified for this ring.
                  </p>
                  {liveCatalog.standardStones !== undefined && <button type="button" data-pdp-validation-control="" className={styles.textAction}
                    aria-describedby={`${id}-stones-issue`}
                    onClick={() => {
                      const retained = configuration.stones.filter(({ slotNumber }) => positions.some((position) => position.slotNumber === slotNumber));
                      remember({ ...configuration, stones: retained, stonesUnverified: false,
                        certificateReviews: configuration.certificateReviews?.filter((slot) => retained.some(({ slotNumber }) => slotNumber === slot)) });
                      setNotice("");
                    }}>{configuration.stonesUnverified ? "Remove unreadable selections" : "Remove selections outside the available settings"}</button>}
                </div>}
            </fieldset>}
            {notice && <CustomerNotice tone="warning" appearance="panel">{notice}</CustomerNotice>}
          </section>
          {demo ? <section className={styles.personalization}>
            <PersonalizationSection ringId={product.id} exitHref={signatureDemoHref(presetProductHref(simulatedPurchase ? catalogPreset : preset), false)}
              supported={catalog.packages} fee={details.engravingFee} onMemoryOpen={setMemoryOpen} initial={initialDemo} atelier={atelier}
              onKeepsakeOpen={setKeepsakeOpen} onMemoryDraftStatus={reportMemoryDraftStatus}
              onOptionsChange={(previous, next) => {
                if (demoLivePackage(previous, catalog.packages) !== demoLivePackage(next, catalog.packages) || previous.memory !== next.memory) cancelQuoteIntent();
              }} />
          </section> : catalog.packages.length > 0 && <section className={styles.personalization} aria-labelledby={`${id}-personalize`}>
            <h2 className={styles.groupTitle} id={`${id}-personalize`}><span className="sr-only">Personalization</span><span aria-hidden="true">Make it personal.</span></h2>
            <fieldset className={styles.field} id={`${id}-package`} tabIndex={-1} data-invalid={attemptedField === `${id}-package` || undefined}
              aria-describedby={attemptedField === `${id}-package` ? `${id}-package-issue` : undefined}>
              <legend className="sr-only">Engraving</legend>
              <EngravingSelection single compact issue={attemptedField === `${id}-package` ? `${id}-package-issue` : undefined}
                options={packageOrder.filter((value) => catalog.packages.includes(value)).map((value) => {
                  const fee = details.engravingFee(value);
                  const preview = value === "NONE" ? undefined : atelier.publishedChoice(engravingScope, value);
                  const price = value === "NONE" ? "No added fee" : fee === undefined ? "Priced in estimate"
                    : fee === 0 ? "Included" : `+${formatVND(fee)}`;
                  return { service: value, selected: pack === value, disabled: checkoutEdit?.scope === "guest" && value !== "NONE",
                    description: preview?.prepared ? `${price} · ${demoSignatureStatus(preview)}` : price,
                    action: value !== "NONE" && pack === value && checkoutEdit?.scope !== "guest" ? {
                      label: preview?.prepared ? "Edit" : "Set up",
                      run: (trigger: HTMLButtonElement) => atelier.openPublished(engravingScope, value, signature.sample.code, trigger, signature.select),
                    } : undefined };
                })} onSelect={(value) => {
                  if (value === "TEXT") return;
                  remember({ ...configuration, package: value, packageUnverified: false, memoryEnabled: isDigitalSignatureService(value) && configuration.memoryEnabled });
                  setNotice("");
                }} />
              {checkoutEdit?.scope === "guest" && <p className={styles.muted}>Guest checkout is available for No engraving.</p>}
              {attemptedField === `${id}-package` && <p id={`${id}-package-issue`} className={styles.fieldError} role="status">
                <CircleAlert size={14} aria-hidden />Choose a personalization option.
              </p>}
            </fieldset>
            <Collapsible.Root open={memoryEligible} className="contents">
              <Collapsible.Content id={`${id}-memory-benefits`} className={styles.memoryReveal} inert={!memoryEligible}>
                <DigitalMemoryBenefit variant="compact" selected={memoryEnabled} editorial included={memoryEnabled} headingId={`${id}-memory-title`}
                  onChange={(value) => remember({ ...configuration, memoryEnabled: value })}
                  after={isDigitalSignatureService(pack) && (!editingCheckout || (checkoutEdit && !editMustReopen)) &&
                    <ProductKeepsakeEntry key={checkoutDraftId ?? product.id} template={product.id} selected={memoryEnabled} service={pack}
                      checkoutEdit={checkoutEdit} editingCheckout={editingCheckout} onOpenChange={setKeepsakeOpen}
                      onDraftStatus={reportMemoryDraftStatus}
                      onSignIn={() => {
                        const href = signInToPreset(true);
                        if (href) router.push(href);
                      }} onCheckout={() => router.push(returnToCheckout)} />}>
                  <MemoryDiscoveryDrawer onOpenChange={setMemoryOpen} />
                </DigitalMemoryBenefit>
              </Collapsible.Content>
            </Collapsible.Root>
            {offerSignatureDemo && !editingCheckout && !search.has("handoff") &&
              <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4" prefetch={false}
                href={signatureDemoHref(presetProductHref(preset))} onNavigate={() => {
                  if (pack) updateSignatureDemo(product.id, (current) => current !== emptySignatureDemo ? current
                    : pack === "NONE" ? { ...current, noEngravingSelected: true }
                      : { ...current, choices: [newDemoChoice(pack)], memory: configuration.memoryEnabled });
                }}>Try engraving demo</Link>}
          </section>}
        </fieldset>
        <SignatureAtelier atelier={atelier} />
      </div>
    </section>
    {!editingCheckout && <MobilePurchaseJump ticket={ticketRef} total={simulatedPurchase ? demoLunarPrice?.total ?? demoEstimate : lunarPrice?.total ?? visiblePrice}
      caption={simulatedPurchase ? "Simulated estimate" : lunarPrice ? `Lunar preview · ${priceCaption}` : priceCaption}
      paused={atelier.active || editingSize || consultationOpen || keepsakeOpen || (memoryOpen && memoryEligible)} />}
    <ProductDetailNotes catalogPhoto={images[1] ?? images[0] ?? customArtwork} model={model} color={previewColor}
      product={product} chapter={slide.id} collectionName={slide.title} siblings={siblings} lifetimeCarePublished={lifetimeCarePublished}
      material={!materialBlocked ? material?.name : undefined} size={sizeValid ? size : undefined} gemstones={gemstonePreviews}
      unresolved={{ metal: Boolean(configuration.variantId || configuration.variantUnverified) && materialBlocked,
        size: Boolean(configuration.size || configuration.sizeUnverified) && !sizeValid,
        gemstones: Boolean(configuration.stones.length || configuration.stonesUnverified) && Boolean(stoneIssue),
        personalization: !demo && Boolean(configuration.package || configuration.packageUnverified) && !packageValid }}
      engraving={engravingSummary} noEngraving={demo ? Boolean(demoState.noEngravingSelected) && !demoState.choices.length : pack === "NONE"}
      memoryStatus={!pack && (!demo || !demoState.choices.length && !demoState.noEngravingSelected) ? "Choose an engraving option to check eligibility"
        : !memoryEligible ? "Not available with this selection" : !memoryEnabled ? "Eligible · Optional"
        : memoryDraftStatus?.key === memoryStatusKey ? `Selected · ${memoryDraftStatus.label}` : "Selected"} />
    {!editingCheckout && <PresetConsultation contact={contact} onOpenChange={setConsultationOpen} />}
    <SiteFooter animate={false} />
  </main>;
}

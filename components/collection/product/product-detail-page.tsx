"use client";

import { ArrowUpRight, AudioLines, ChevronRight, Fingerprint, LoaderCircle, ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";
import Image from "next/image";
import { Collapsible } from "radix-ui";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { CollectionFooter } from "@/components/collection/collection-footer";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import type { CollectionProduct, CollectionSlide } from "@/components/collection/collection-data";
import { CertifiedStonePicker } from "@/components/collection/certified-stone-picker";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { addStudioCartRings } from "@/components/shop/designer/studio-cart-add";
import { accountSignInHref } from "@/lib/account-destination";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import { estimateFirstDeposit } from "@/lib/catalog/cart-checkout-quote";
import type { GemstoneChoice } from "@/lib/catalog/gemstone-selection";
import { publicRingPackageNames, publicRingPackageSchema, type PublicCatalogMaterial, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { presetMetalPreviewColor } from "@/lib/catalog/ring-model-options";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { compatiblePresetStone, decodePresetStones, encodePresetStones, presetStonesForVariant, presetVariant, type PresetCatalog, type PresetMaterial,
  type PresetVariant } from "@/lib/catalog/preset-configuration";
import { studioGemstonePositions, type StudioGemstonePosition } from "@/lib/catalog/studio-gemstones";
import { cartCheckoutHref, studioCartHref, studioRingSchema } from "@/lib/catalog/studio-retail";
import { rememberPresetCheckout } from "@/lib/catalog/preset-checkout-return";
import { isStudioSize, studioSizeNumber } from "@/lib/catalog/studio-size";
import { formatVND } from "@/lib/formatters";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { ProductDetailNotes, type RelatedPreset } from "./product-detail-notes";
import { memoryKitThumbnail } from "@/lib/memory-kit";
import { PresetProductMedia, type PresetModel } from "./preset-product-media";
import { PresetSizeWheel } from "./preset-size-wheel";
import { MemoryDiscoveryDrawer } from "./memory-discovery-drawer";
import { usePresetQuote } from "./use-preset-quote";
import styles from "./preset-product.module.css";

type Configuration = { variantId: string | undefined; size: string; stones: GemstoneChoice[]; package?: PublicRingPackage; memoryEnabled: boolean };
type PurchaseIssue = { text: string; draftId?: string; key?: string; inspectCart?: boolean; canCheckout?: boolean;
  retry?: PurchaseMode; reviewOptions?: boolean; signIn?: boolean };
type PurchaseMode = "checkout" | "bag";

const packageOrder = ["NONE", "FINGERPRINT", "SOUNDWAVE"] as const;
const engraving = {
  NONE: { icon: Sparkles, label: "No engraving", detail: "Keep the original finish." },
  FINGERPRINT: { icon: Fingerprint, label: publicRingPackageNames.FINGERPRINT, detail: "Capture a fingerprint in store." },
  SOUNDWAVE: { icon: AudioLines, label: publicRingPackageNames.SOUNDWAVE, detail: "Turn your recording into an engraving." },
};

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

function StoneChoice({ position, variantId, templateId, stone, stones, slotType, multiple, quotedFee, onChoose }: {
  position: StudioGemstonePosition; variantId: string; templateId: string; stone?: GemstoneChoice; stones: GemstoneChoice[];
  slotType?: string; multiple: boolean; quotedFee?: number;
  onChoose: (slot: number, stone?: GemstoneChoice) => void;
}) {
  const [certifiedOpen, setCertifiedOpen] = useState(false);
  const labelId = useId();
  const certTrigger = useRef<HTMLButtonElement>(null);
  const { slotNumber, standard, certified, required } = position;
  const cert = stone?.certifiedGemstoneId && stone.priceVersionId
    ? { id: stone.certifiedGemstoneId, priceVersionId: stone.priceVersionId, slotNumber } : undefined;
  const chosen = cert ? certified.find(({ optionId }) => optionId === stone?.optionId) : standard.find(({ optionId }) => optionId === stone?.optionId);
  const role = slotType === "CENTER_STONE" ? "Center stone" : slotType === "SIDE_STONE" ? "Side stone" : undefined;
  const setting = role && !multiple ? role : [`Setting ${slotNumber}`, role].filter(Boolean).join(" · ");
  return <div className={styles.stonePosition}>
    <span id={labelId} className={styles.stoneLabel}>{setting}{required ? " · Required" : ""}</span>
    <Select required={required} value={cert ? "certified" : stone?.optionId ?? (required ? "" : "none")}
      onValueChange={(value) => {
        if (value === "certified") return;
        const option = standard.find(({ optionId, inStock }) => optionId === value && inStock !== false);
        onChoose(slotNumber, option && { optionId: option.optionId, slotNumber });
      }}>
      <SelectTrigger className={styles.stoneTrigger} aria-labelledby={labelId}>
        <SelectValue placeholder="Select a gemstone">
          {stone && <StoneLabel name={chosen?.name ?? "Certified gemstone"} shape={chosen?.shape} fee={quotedFee} />}
        </SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" align="start" sideOffset={6} className={styles.stoneMenu} data-lenis-prevent>
        {!required && <SelectItem className={styles.stoneOption} value="none"><StoneLabel name="No gemstone" /></SelectItem>}
        {cert && <SelectItem className={styles.stoneOption} value="certified">
          <StoneLabel name={chosen?.name ?? "Certified gemstone"} shape={chosen?.shape} fee={quotedFee} />
        </SelectItem>}
        {standard.map(({ optionId, name, shape, inStock }) => <SelectItem className={styles.stoneOption}
          key={optionId} value={optionId} disabled={inStock === false} textValue={name}>
          <StoneLabel name={name} shape={shape} unavailable={inStock === false} fee={!cert && stone?.optionId === optionId ? quotedFee : undefined} />
        </SelectItem>)}
      </SelectContent>
    </Select>
    {certified.length > 0 && <div className={styles.certifiedAction}>
      <button type="button" ref={certTrigger} className={styles.textAction} aria-expanded={certifiedOpen}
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
  </div>;
}

function StoneLabel({ name, shape, unavailable, fee }: { name: string; shape?: string; unavailable?: boolean; fee?: number }) {
  return <span className={styles.stoneChoice}>
    <strong>{name}</strong>
    {(shape || unavailable || fee) && <small>{[shape?.toLowerCase().replaceAll("_", " "), unavailable && "Unavailable", fee && `+${formatVND(fee)}`].filter(Boolean).join(" · ")}</small>}
  </span>;
}

export function ProductDetailPage({ slide, product, siblings, model, catalog, preferredMaterial, lifetimeCarePublished }: {
  slide: CollectionSlide; product: CollectionProduct; siblings: RelatedPreset[]; model: Promise<PresetModel | undefined>;
  catalog: PresetCatalog; preferredMaterial?: PublicCatalogMaterial["materialCode"];
  lifetimeCarePublished: boolean;
}) {
  const router = useRouter();
  const search = useSearchParams();
  const navigate = useStorefrontNavigation();
  const purchaseLock = useRef(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const id = useId();
  const [configuration, setConfiguration] = useState(() => readConfiguration(catalog, search, preferredMaterial));
  useEffect(() => {
    const path = location.pathname;
    const restore = () => {
      if (location.pathname === path) setConfiguration(readConfiguration(catalog, new URLSearchParams(location.search), preferredMaterial));
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [catalog, preferredMaterial]);
  const [notice, setNotice] = useState("");
  const [purchase, setPurchase] = useState<PurchaseIssue>();
  const [pending, setPending] = useState<PurchaseMode>();
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [editingSize, setEditingSize] = useState(false);
  const [attempted, setAttempted] = useState(false);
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
  const sizeIssue = !sizeValid && (configuration.size ? "Choose a size available in this metal." : "Choose your ring size.");
  const stoneIssue = hasStaleStones ? "Review your gemstone choices."
    : missingRequired ? "Choose a gemstone for each required setting." : "";
  const unavailable = !variant || !catalog.packages.length || liveCatalog.standardStones === undefined;
  const blockedField = !sizeValid ? "size" : stoneIssue ? "stones" : !packageValid ? "package" : undefined;
  const quoteSize = sizeValid ? size : variant?.standardSize;
  const canQuote = !unavailable && !stoneIssue && variant && quoteSize && pack && packageValid && (!configuration.size || sizeValid);
  const details = usePresetQuote(canQuote ? {
    templateCode: catalog.templateCode, templateId: product.id, variantId: variant.id,
    targetSize: quoteSize, personalizationPackage: pack, ...(stones.length && { gemstones: [...stones].sort((a, b) => a.slotNumber - b.slotNumber) }),
  } : undefined, catalog.packages);
  const confirmed = details.verified?.quote;
  const quotedStones = details.verified?.priced ?? [];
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
  const priceCaption = details.loading ? (provisional !== undefined ? "Provisional estimate · Verifying…"
    : visiblePrice === undefined ? "Updating estimate…" : "Previous estimate · Updating…")
    : confirmed ? (sizeValid ? "Estimated total" : `Reference estimate · Size ${quoteSize}`)
      : failed ? (visiblePrice === undefined ? "Estimate unavailable" : "Previous estimate · Update failed")
        : details.expired ? "Previous estimate · Refresh needed"
        : visiblePrice === undefined ? "Configure your ring for an estimate" : "Previous estimate";
  const amountRef = useRef<HTMLElement>(null);
  const lastShown = useRef<number | undefined>(undefined);
  useEffect(() => {
    const prior = lastShown.current;
    lastShown.current = visiblePrice;
    if (!amountRef.current || prior === undefined || visiblePrice === undefined || prior === visiblePrice || prefersReducedMotion()) return;
    const animation = amountRef.current.animate([{ opacity: .68 }, { opacity: 1 }], { duration: 190, easing: "ease-out" });
    return () => animation.cancel();
  }, [visiblePrice]);
  const memoryEligible = packageValid && pack !== "NONE";
  const memoryEnabled = memoryEligible && configuration.memoryEnabled;
  const purchaseKey = JSON.stringify([details.key, memoryEnabled]);
  const saved = sizeValid && purchase?.key === purchaseKey && purchase.draftId ? purchase : undefined;
  const actionsBlocked = Boolean(pending || editingSize || unavailable || purchase?.inspectCart || (saved && !saved.canCheckout));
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
    if (actionsBlocked || purchaseLock.current) return;
    if (blockedField) {
      setAttempted(true);
      document.getElementById(`${id}-${blockedField}`)?.focus();
      return;
    }
    if (!variant || !pack || !confirmed || details.loading) return;
    if (!details.expiry || details.expiry <= Date.now()) { details.refresh(); return; }
    if (saved?.draftId) {
      if (mode === "checkout") checkout(saved.draftId);
      return;
    }
    purchaseLock.current = true;
    setPending(mode);
    setPurchase(undefined);
    const selection: AccountCartAddSelection = { templateCode: catalog.templateCode, templateId: product.id, variantId: variant.id,
      targetSize: size, personalizationPackage: pack, memoryEnabled, estimatedPrice: confirmed.estimatedTotal,
      ...(quotedStones.length ? { gemstones: quotedStones.map(({ optionId, slotNumber, price, certifiedGemstoneId, priceVersionId }) =>
        ({ optionId, slotNumber, price, certifiedGemstoneId, priceVersionId })) } : {}) };
    try {
      await addStudioCartRings([{ id: product.id, selection }], (_, receipt) => {
        if (!mounted.current) return;
        if (receipt.price !== selection.estimatedPrice) {
          setPurchase({ text: "Your ring is in the bag with an updated price. Review it before checking out.", draftId: receipt.draftId, key: purchaseKey });
          return;
        }
        setPurchase({ text: "Added to your bag.", draftId: receipt.draftId, key: purchaseKey, canCheckout: true });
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

  return <main className={styles.boutique} data-preset-product>
    <section className={styles.purchase} aria-labelledby={`${id}-title`}>
      <header className={styles.identity}>
        <p className={styles.collectionName}>{collectionLabel}</p>
        <h1 id={`${id}-title`}>{productName}{edition && <> <span className={styles.edition}>{edition}</span></>}</h1>
        {product.description && <p className={styles.lead}>{product.description}</p>}
      </header>
      <div className={styles.mediaColumn}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href="/collection">Collections</Link><ChevronRight size={12} aria-hidden />
          <Link href={`/collection/${slide.id}#pieces`}>{slide.title}</Link>
        </nav>
        <PresetProductMedia name={product.name} images={images} model={model} pauseRotation={memoryOpen && memoryEligible}
          color={previewColor} gemstones={gemstonePreviews} />
        <section className={styles.customPanel} aria-labelledby={`${id}-custom`}>
          <div className={styles.customCopy}>
            <h2 id={`${id}-custom`}>Make it truly yours.</h2>
            <p>New shape or stone placement in mind? Use this ring as your design reference.</p>
            <Link className={`${styles.customLink} ${styles.customAction}`} aria-disabled={Boolean(pending) || undefined} tabIndex={pending ? -1 : undefined}
              href={`/design/custom/${product.id}?${custom}`} onClick={(event) => { if (pending) event.preventDefault(); }}>
              Design yours <ArrowUpRight size={15} aria-hidden />
            </Link>
          </div>
          {customArtwork && <div className={styles.customArt}>
            <Image src={customArtwork} alt="" fill sizes="(min-width: 960px) 180px, 140px" />
          </div>}
        </section>
      </div>
      <div className={styles.information}>
        <fieldset className={styles.options} id={`${id}-options`} tabIndex={-1} disabled={Boolean(pending)} aria-label="Ring configuration">
          <section className={styles.optionGroup} aria-labelledby={`${id}-ring`}>
            <h2 className={styles.groupTitle} id={`${id}-ring`}>Your ring</h2>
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
              issue={sizeIssue && (attempted || configuration.size) ? sizeIssue : undefined} resizeFee={confirmed?.breakdown.resizeFee}
              onChoose={chooseSize} onEdit={setEditingSize} />}
            {variant && (positions.length > 0 || liveCatalog.standardStones === undefined) && <fieldset className={styles.field}>
              <legend>Gemstone</legend>
              <div id={`${id}-stones`} tabIndex={-1}>
                {liveCatalog.standardStones === undefined && <p className={styles.muted} role="status">
                  {catalogRetry.loading ? "Loading compatible stones…" : <>Gemstone options are unavailable. <button type="button"
                    className={styles.textAction} onClick={catalogRetry.refresh}>Try again</button></>}
                </p>}
                {positions.map((position) => <StoneChoice key={`${variant.id}:${position.slotNumber}`} position={position}
                  templateId={product.id} variantId={variant.id} stones={stones} onChoose={chooseStone}
                  slotType={catalog.slotTypes?.[position.slotNumber]} multiple={positions.length > 1}
                  quotedFee={confirmed ? quotedStones.find(({ slotNumber }) => slotNumber === position.slotNumber)?.price : undefined}
                  stone={stones.find((stone) => stone.slotNumber === position.slotNumber)} />)}
                {stoneIssue && <p className={styles.fieldError}>{stoneIssue}</p>}
              </div>
            </fieldset>}
            {notice && <CustomerNotice tone="warning" appearance="panel">{notice}</CustomerNotice>}
          </section>
          {catalog.packages.length > 0 && <section className={styles.personalization} aria-labelledby={`${id}-personalize`}>
            <h2 className={styles.groupTitle} id={`${id}-personalize`}>Make it personal</h2>
            <fieldset className={styles.field} id={`${id}-package`} tabIndex={-1}>
              <legend className="sr-only">Engraving</legend>
              <div className={styles.packageOptions}>
                {packageOrder.filter((value) => catalog.packages.includes(value)).map((value) => {
                  const { icon: Icon, label } = engraving[value];
                  const fee = details.engravingFee(value);
                  return <label key={value}>
                    <input type="radio" name={`${id}-personalization`} value={value} checked={pack === value} aria-label={label}
                      onChange={() => { remember({ ...configuration, package: value, memoryEnabled: value !== "NONE" && memoryEnabled }); setNotice(""); }} />
                    <Icon size={19} strokeWidth={1.5} aria-hidden />
                    <strong>{label}</strong>
                    {fee !== undefined && <span className={styles.packageFee}>{fee === 0 ? "Included" : `+${formatVND(fee)}`}</span>}
                  </label>;
                })}
              </div>
              {pack && pack !== "NONE" && <p className={styles.muted}>{engraving[pack].detail} Sign in to order. Engraving begins after your first deposit and consent.</p>}
              {attempted && !packageValid && <p className={styles.fieldError}>Choose a personalization option.</p>}
            </fieldset>
            <Collapsible.Root open={memoryEligible} className="contents">
              <Collapsible.Content className={styles.memoryReveal} inert={!memoryEligible}>
                <section className={styles.memoryOffer} aria-labelledby={`${id}-memory`}>
                  <Image src={memoryKitThumbnail({ id: "sweet-ribbon", version: 1 })} width={64} height={84} alt="" unoptimized />
                  <div>
                    <h2 id={`${id}-memory`}>Digital Memory</h2>
                    <p>A scan of your engraved ring can reveal a keepsake with a photo and a message.</p>
                    <MemoryDiscoveryDrawer onOpenChange={setMemoryOpen} />
                  </div>
                  <label><input type="checkbox" checked={memoryEnabled} onChange={({ currentTarget }) =>
                    remember({ ...configuration, memoryEnabled: currentTarget.checked })} /> Add Digital Memory to this ring</label>
                </section>
              </Collapsible.Content>
            </Collapsible.Root>
          </section>}
        </fieldset>
        <section className={styles.purchaseSummary} aria-label="Purchase your ring">
          <div className={styles.purchaseFigures}>
            <div className={styles.price} aria-live="polite" aria-atomic="true">
              <span>{details.loading && <LoaderCircle size={14} className="motion-safe:animate-spin" aria-hidden />}{priceCaption}</span>
              <strong ref={amountRef} data-previous={!confirmed || undefined}>{visiblePrice !== undefined ? formatVND(visiblePrice) : "—"}</strong>
            </div>
            <div className={styles.deposit} aria-hidden={deposit === undefined} data-empty={deposit === undefined || undefined}>
              <span>Estimated first deposit</span><strong>{deposit === undefined ? "—" : formatVND(deposit)}</strong>
            </div>
          </div>
          <p id={`${id}-purchase-scope`} className={styles.purchaseScope}>Buy this preset with the options you selected.</p>
          {(!variant || !catalog.packages.length) && <CustomerNotice className={styles.feedback} tone="warning" appearance="panel">
            This ring configuration is currently unavailable. <Link className={styles.feedbackAction} href={`/collection/${slide.id}#pieces`}>Browse the collection</Link>
          </CustomerNotice>}
          <div className={`${styles.actions} ${styles.ticketStub}`}>
            <Button type="button" variant="customer-primary" size="customer" className={styles.buy} aria-describedby={`${id}-purchase-scope`}
              pending={pending === "checkout"} pendingLabel="Preparing checkout…"
              disabled={actionsBlocked || (!blockedField && !confirmed)} onClick={() => void buy("checkout")}>
              Buy Now <ArrowUpRight size={17} aria-hidden />
            </Button>
            {saved?.draftId ? <Link className={styles.design} href={studioCartHref([saved.draftId])}>
              <ShoppingBag size={16} aria-hidden />{saved.canCheckout ? "View bag" : "Review bag"}
            </Link> : <Button type="button" variant="customer-secondary" size="customer" className={styles.design}
              pending={pending === "bag"} pendingLabel="Adding…" disabled={actionsBlocked || (!blockedField && !confirmed)} onClick={() => void buy("bag")}>
              <ShoppingBag size={16} aria-hidden /> Add to bag
            </Button>}
          </div>
          {failed && <CustomerNotice className={styles.feedback} tone="error" appearance="panel">
            {failed} <button type="button" className={styles.feedbackAction} onClick={details.refresh}>Retry estimate</button>
          </CustomerNotice>}
          {details.expired && !details.loading && !failed && <button type="button" className={styles.feedbackAction} onClick={details.refresh}>Refresh estimate</button>}
          {!attempted && blockedField && !unavailable && <p className={styles.readiness}>
            {blockedField === "size" ? "Choose your ring size to continue." : blockedField === "stones" ? stoneIssue : "Choose a personalization option."}
          </p>}
          {purchase && (!purchase.draftId || saved) && <CustomerNotice className={styles.feedback} appearance="panel"
            tone={saved?.canCheckout ? "success" : saved ? "warning" : "error"}>
            {purchase.text}
            {purchase.inspectCart && <> <Link className={styles.feedbackAction} href="/cart">Check your cart</Link></>}
            {purchase.reviewOptions && <> <button type="button" className={styles.feedbackAction}
              onClick={() => document.getElementById(`${id}-options`)?.focus()}>Review options</button></>}
            {purchase.signIn && <> <Link href={signInToPreset()} className={styles.feedbackAction}>Sign in again</Link></>}
            {purchase.retry && !failed && <> <button type="button" className={styles.feedbackAction}
              disabled={!confirmed || actionsBlocked} onClick={() => { if (purchase.retry) void buy(purchase.retry); }}>Try again</button></>}
          </CustomerNotice>}
        </section>
        <a href="#warranty-aftercare" className={styles.aftercareLink}><ShieldCheck size={17} strokeWidth={1.5} aria-hidden /> Warranty and care for your ring <ChevronRight size={14} aria-hidden /></a>
      </div>
    </section>
    <ProductDetailNotes catalogPhoto={images[1] ?? images[0]} model={model} color={previewColor}
      product={product} chapter={slide.id} collectionName={slide.title} siblings={siblings} lifetimeCarePublished={lifetimeCarePublished}
      material={material?.name} size={sizeValid ? size : undefined} gemstones={gemstonePreviews}
      personalization={pack} memoryEnabled={memoryEnabled} />
    <CollectionFooter />
  </main>;
}

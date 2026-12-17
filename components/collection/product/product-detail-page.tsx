"use client";

import { ArrowUpRight, AudioLines, ChevronRight, Fingerprint, LoaderCircle, ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";
import Image from "next/image";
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
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import { gemstoneSwatchColor, type GemstonePreview } from "@/lib/catalog/gemstone-preview";
import { gemstoneChoices, sameGemstoneChoice, type GemstoneChoice } from "@/lib/catalog/gemstone-selection";
import { publicRingPackageNames, publicRingPackageSchema, type PublicCatalogMaterial, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { compatiblePresetStone, decodePresetStones, encodePresetStones, presetStonesForVariant, presetVariant, type PresetCatalog, type PresetMaterial,
  type PresetVariant } from "@/lib/catalog/preset-configuration";
import { studioGemstonePositions, type StudioGemstonePosition } from "@/lib/catalog/studio-gemstones";
import { cartCheckoutHref, studioCartHref, studioEstimateSchema, studioRingSchema } from "@/lib/catalog/studio-retail";
import { rememberPresetCheckout } from "@/lib/catalog/preset-checkout-return";
import { isStudioSize, studioSizeNumber } from "@/lib/catalog/studio-size";
import { formatVND } from "@/lib/formatters";
import { ProductDetailNotes, type RelatedPreset } from "./product-detail-notes";
import { memoryKitThumbnail } from "@/lib/memory-kit";
import { PresetProductMedia, type PresetModel } from "./preset-product-media";
import { PresetSizeWheel } from "./preset-size-wheel";
import { MemoryDiscoveryDrawer } from "./memory-discovery-drawer";
import styles from "./preset-product.module.css";

type Configuration = { variantId: string | undefined; size: string; stones: GemstoneChoice[]; package?: PublicRingPackage; memoryEnabled: boolean };
type PurchaseIssue = { text: string; draftId?: string; key?: string; inspectCart?: boolean; canCheckout?: boolean;
  retry?: PurchaseMode; reviewOptions?: boolean };
type PurchaseMode = "checkout" | "bag";

const packageOrder = ["NONE", "FINGERPRINT", "SOUNDWAVE"] as const;
const engraving = {
  NONE: { icon: Sparkles, label: "No engraving", detail: "Keep the original finish." },
  FINGERPRINT: { icon: Fingerprint, label: publicRingPackageNames.FINGERPRINT, detail: "Capture a fingerprint in store." },
  SOUNDWAVE: { icon: AudioLines, label: publicRingPackageNames.SOUNDWAVE, detail: "Turn your recording into an engraving." },
};

function useAlternateEngravingFee(body: Record<string, unknown>, pack: PublicRingPackage, enabled: boolean) {
  const request = useCatalogRequest(enabled ? "/api/catalog/estimate" : undefined,
    JSON.stringify({ ...body, personalizationPackage: pack }), 220, 30_000);
  return studioEstimateSchema.safeParse(request.data).data?.breakdown.personalizationFee;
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

function StoneChoice({ position, variantId, templateId, stone, stones, slotType, quotedFee, onChoose }: {
  position: StudioGemstonePosition; variantId: string; templateId: string; stone?: GemstoneChoice; stones: GemstoneChoice[];
  slotType?: string; quotedFee?: number;
  onChoose: (slot: number, stone?: GemstoneChoice) => void;
}) {
  const [certifiedOpen, setCertifiedOpen] = useState(false);
  const labelId = useId();
  const certTrigger = useRef<HTMLButtonElement>(null);
  const { slotNumber, standard, certified, required } = position;
  const cert = stone?.certifiedGemstoneId && stone.priceVersionId
    ? { id: stone.certifiedGemstoneId, priceVersionId: stone.priceVersionId, slotNumber } : undefined;
  const chosen = cert ? certified.find(({ optionId }) => optionId === stone?.optionId) : standard.find(({ optionId }) => optionId === stone?.optionId);
  const setting = slotType === "CENTER_STONE" ? "Center stone" : slotType === "SIDE_STONE" ? `Side stone · Setting ${slotNumber}` : `Setting ${slotNumber}`;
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
          {stone && <StoneLabel name={chosen?.name ?? "Certified gemstone"} shape={chosen?.shape} color={chosen?.color} fee={quotedFee} />}
        </SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" align="start" sideOffset={6} className={styles.stoneMenu} data-lenis-prevent>
        {!required && <SelectItem className={styles.stoneOption} value="none"><StoneLabel name="No gemstone" /></SelectItem>}
        {cert && <SelectItem className={styles.stoneOption} value="certified">
          <StoneLabel name={chosen?.name ?? "Certified gemstone"} shape={chosen?.shape} color={chosen?.color} />
        </SelectItem>}
        {standard.map(({ optionId, name, shape, color, inStock }) => <SelectItem className={styles.stoneOption}
          key={optionId} value={optionId} disabled={inStock === false} textValue={name}>
          <StoneLabel name={name} shape={shape} color={color} unavailable={inStock === false} />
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

function StoneLabel({ name, shape, color, unavailable, fee }: { name: string; shape?: string; color?: string; unavailable?: boolean; fee?: number }) {
  const swatch = gemstoneSwatchColor(color);
  return <span className={styles.stoneChoice}>
    {swatch && <i aria-hidden style={{ backgroundColor: swatch }} />}
    <span><strong>{name}</strong>{(shape || unavailable || fee) && <small>{[shape?.toLowerCase().replaceAll("_", " "), unavailable && "Unavailable", fee && `+${formatVND(fee)}`].filter(Boolean).join(" · ")}</small>}</span>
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
  const estimateInput = {
    templateCode: catalog.templateCode, templateId: product.id, variantId: variant?.id,
    targetSize: quoteSize, personalizationPackage: pack, ...(stones.length && { gemstones: [...stones].sort((a, b) => a.slotNumber - b.slotNumber) }),
  };
  const estimateKey = JSON.stringify(estimateInput);
  const canPriceOptions = !unavailable && !stoneIssue && Boolean(quoteSize) && (!configuration.size || sizeValid);
  const fingerprintFee = useAlternateEngravingFee(estimateInput, "FINGERPRINT", canPriceOptions && pack !== "FINGERPRINT" && catalog.packages.includes("FINGERPRINT"));
  const soundwaveFee = useAlternateEngravingFee(estimateInput, "SOUNDWAVE", canPriceOptions && pack !== "SOUNDWAVE" && catalog.packages.includes("SOUNDWAVE"));
  const details = useCatalogRequest(!unavailable && !stoneIssue && packageValid && quoteSize && (!configuration.size || sizeValid)
    ? "/api/catalog/estimate" : undefined, estimateKey, 130, 30_000);
  const quote = studioEstimateSchema.safeParse(details.data).data;
  const quotedStones = quote ? gemstoneChoices(quote) : [];
  const confirmed = quote && (pack !== "NONE" || quote.breakdown.personalizationFee === 0) && !quote.carePlan &&
    stones.length === quotedStones.length && stones.every((stone) => quotedStones.some((other) => sameGemstoneChoice(stone, other))) &&
    quote.estimatedTotal === quote.breakdown.baseBlankPrice + quote.breakdown.resizeFee + quote.breakdown.personalizationFee +
      quotedStones.reduce((total, stone) => total + stone.price, 0)
    ? quote : undefined;
  const failed = details.error || (details.data !== undefined && !confirmed ? "The estimate could not be verified." : "");
  const [lastPrice, setLastPrice] = useState<number>();
  if (confirmed && confirmed.estimatedTotal !== lastPrice) setLastPrice(confirmed.estimatedTotal);
  const visiblePrice = confirmed?.estimatedTotal ?? lastPrice;
  const priceCaption = details.loading ? (visiblePrice === undefined ? "Updating estimate…" : "Previous estimate · Updating…")
    : confirmed ? (sizeValid ? "Estimated price" : `Reference estimate · Size ${quoteSize}`)
      : failed ? (visiblePrice === undefined ? "Estimate unavailable" : "Previous estimate · Update failed")
        : visiblePrice === undefined ? "Configure your ring for an estimate" : "Previous estimate";
  const engravingFees: Record<PublicRingPackage, number | undefined> = { NONE: 0, FINGERPRINT: fingerprintFee, SOUNDWAVE: soundwaveFee };
  if (pack && confirmed) engravingFees[pack] = confirmed.breakdown.personalizationFee;
  const memoryEligible = packageValid && pack !== "NONE";
  const memoryEnabled = memoryEligible && configuration.memoryEnabled;
  const purchaseKey = JSON.stringify([estimateKey, memoryEnabled]);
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
  const previewColor = metalPreviewColor(material?.name ?? product.metal, material?.materialCode);
  const customArtwork = (variant && orderRingThumbnailPath({ templateCode: catalog.templateCode, variantId: variant.id, stones: [] },
    material?.materialCode ?? material?.name ?? product.metal)) ?? images[0];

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
        const reviewOptions = code === "out-of-stock" || code === "invalid-selection";
        setPurchase({ text, inspectCart, reviewOptions, retry: !inspectCart && !reviewOptions ? mode : undefined });
        if (!inspectCart && (code === "price-changed" || code === "out-of-stock")) details.refresh();
      });
    } finally {
      purchaseLock.current = false;
      if (mounted.current) setPending(undefined);
    }
  }

  return <main className={styles.boutique} data-preset-product>
    <section className={styles.purchase} aria-labelledby={`${id}-title`}>
      <div className={styles.mediaColumn}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href="/collection">Collections</Link><ChevronRight size={12} aria-hidden />
          <Link href={`/collection/${slide.id}#pieces`}>{slide.title}</Link>
        </nav>
        <PresetProductMedia name={product.name} images={images} model={model} pauseRotation={memoryOpen && memoryEligible}
          color={previewColor} gemstones={gemstonePreviews} />
      </div>
      <div className={styles.information}>
        <p className={styles.collectionName}>{slide.title}</p>
        <h1 id={`${id}-title`}>{product.name}</h1>
        {product.description && <p className={styles.lead}>{product.description}</p>}
        <div className={styles.price} aria-live="polite" aria-atomic="true">
          <strong data-previous={!confirmed || undefined}>{visiblePrice !== undefined ? formatVND(visiblePrice) : "—"}</strong>
          <span>{details.loading && <LoaderCircle size={14} className="motion-safe:animate-spin" aria-hidden />}{priceCaption}</span>
        </div>
        <fieldset className={styles.options} id={`${id}-options`} tabIndex={-1} disabled={Boolean(pending)} aria-label="Ring configuration">
          {catalog.materials.length > 0 && <fieldset className={styles.field}>
            <legend>Material <span>{material?.name}</span></legend>
            <div className={styles.swatches}>
              {catalog.materials.filter(({ id }) => catalog.variants.some(({ materialId }) => materialId === id)).map((option) => <button key={option.id} type="button" aria-pressed={option.id === material?.id}
                disabled={!catalog.variants.some(({ materialId, inStock }) => materialId === option.id && inStock !== false)}
                onClick={() => chooseMaterial(option)}>
                <i aria-hidden style={{ backgroundColor: metalPreviewColor(option.name, option.materialCode) }} />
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
              slotType={catalog.slotTypes?.[position.slotNumber]}
              quotedFee={confirmed ? quotedStones.find(({ slotNumber }) => slotNumber === position.slotNumber)?.price : undefined}
              stone={stones.find((stone) => stone.slotNumber === position.slotNumber)} />)}
            {stoneIssue && <p className={styles.fieldError}>{stoneIssue}</p>}
            </div>
          </fieldset>}
          {catalog.packages.some((value) => value !== "NONE") && <fieldset className={styles.field} id={`${id}-package`} tabIndex={-1}>
            <legend>Personalization</legend>
            <div className={styles.packageOptions}>
              {packageOrder.filter((value) => catalog.packages.includes(value)).map((value) => {
                const { icon: Icon, label, detail } = engraving[value];
                const fee = engravingFees[value];
                return <label key={value}>
                  <input type="radio" name={`${id}-personalization`} value={value} checked={pack === value} aria-label={label}
                    onChange={() => { remember({ ...configuration, package: value, memoryEnabled: value !== "NONE" && memoryEnabled }); setNotice(""); }} />
                  <Icon size={19} strokeWidth={1.5} aria-hidden />
                  <span><strong>{label}</strong><small>{detail}</small></span>
                  {fee !== undefined && <span className={styles.packageFee}>{fee === 0 ? "Included" : `+${formatVND(fee)}`}</span>}
                </label>;
              })}
            </div>
            {pack && pack !== "NONE" && <p className={styles.muted}>Engraving begins after your first deposit and consent. Timing depends on source collection and approval.</p>}
            {attempted && !packageValid && <p className={styles.fieldError}>Choose a personalization option.</p>}
          </fieldset>}
          {memoryEligible && <section className={styles.memoryOffer} aria-labelledby={`${id}-memory`}>
            <Image src={memoryKitThumbnail({ id: "sweet-ribbon", version: 1 })} width={64} height={84} alt="" unoptimized />
            <div>
              <h2 id={`${id}-memory`}>Digital Memory</h2>
              <label><input type="checkbox" checked={memoryEnabled} onChange={({ currentTarget }) =>
                remember({ ...configuration, memoryEnabled: currentTarget.checked })} /> Add Digital Memory and WebAR <span>Included</span></label>
              <p>Create a digital keepsake after your first deposit is confirmed.</p>
              <MemoryDiscoveryDrawer onOpenChange={setMemoryOpen} />
            </div>
          </section>}
        </fieldset>
        {notice && <CustomerNotice className={styles.feedback} tone="warning" appearance="panel">{notice}</CustomerNotice>}
        {(!variant || !catalog.packages.length) && <CustomerNotice className={styles.feedback} tone="warning" appearance="panel">
          This ring configuration is currently unavailable. <Link className={styles.feedbackAction} href={`/collection/${slide.id}#pieces`}>Browse the collection</Link>
        </CustomerNotice>}
        {failed && <CustomerNotice className={styles.feedback} tone="error" appearance="panel">
          {failed} <button type="button" className={styles.feedbackAction} onClick={details.refresh}>Retry estimate</button>
        </CustomerNotice>}
        {sizeValid && <div className={styles.total}>
          <span>Configuration total</span><strong>{confirmed ? formatVND(confirmed.estimatedTotal) : details.loading ? "Updating…" : "—"}</strong>
        </div>}
        {!attempted && blockedField && !unavailable && <p className={styles.readiness}>
          {blockedField === "size" ? "Choose your ring size to continue." : blockedField === "stones" ? stoneIssue : "Choose a personalization option."}
        </p>}
        <div className={styles.actions}>
          <Button type="button" variant="customer-primary" size="customer" className={styles.buy}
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
        {purchase && (!purchase.draftId || saved) && <CustomerNotice className={styles.feedback} appearance="panel"
          tone={saved?.canCheckout ? "success" : saved ? "warning" : "error"}>
          {purchase.text}
          {purchase.inspectCart && <> <Link className={styles.feedbackAction} href="/cart">Check your cart</Link></>}
          {purchase.reviewOptions && <> <button type="button" className={styles.feedbackAction}
            onClick={() => document.getElementById(`${id}-options`)?.focus()}>Review options</button></>}
          {purchase.retry && !failed && <> <button type="button" className={styles.feedbackAction}
            disabled={!confirmed || actionsBlocked} onClick={() => { if (purchase.retry) void buy(purchase.retry); }}>Try again</button></>}
        </CustomerNotice>}
        <section className={styles.customPanel} aria-labelledby={`${id}-custom`}>
          <div className={styles.customCopy}>
            <h2 id={`${id}-custom`}>Make it truly yours.</h2>
            <p>Imagine a new design starting with this ring.</p>
            <Link className={`${styles.customLink} ${styles.customAction}`} aria-disabled={Boolean(pending) || undefined} tabIndex={pending ? -1 : undefined}
              href={`/design/custom/${product.id}?${custom}`} onClick={(event) => { if (pending) event.preventDefault(); }}>
              Explore design reference <ArrowUpRight size={15} aria-hidden />
            </Link>
          </div>
          {customArtwork && <div className={styles.customArt}>
            <Image src={customArtwork} alt="" fill sizes="(min-width: 960px) 180px, 140px" />
          </div>}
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

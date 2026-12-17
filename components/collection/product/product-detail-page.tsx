"use client";

import { ArrowUpRight, AudioLines, ChevronRight, Fingerprint, Gem, LoaderCircle, ShieldCheck, ShoppingBag } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { CollectionFooter } from "@/components/collection/collection-footer";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import type { CollectionProduct, CollectionSlide } from "@/components/collection/collection-data";
import { CertifiedStonePicker } from "@/components/collection/certified-stone-picker";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { addStudioCartRings } from "@/components/shop/designer/studio-cart-add";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import { gemstoneChoices, sameGemstoneChoice, type GemstoneChoice } from "@/lib/catalog/gemstone-selection";
import { publicRingPackageNames, publicRingPackageSchema, type PublicCatalogMaterial, type PublicRingPackage } from "@/lib/catalog/public-catalog";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { compatiblePresetStone, decodePresetStones, encodePresetStones, presetStonesForVariant, presetVariant, type PresetCatalog, type PresetMaterial,
  type PresetVariant } from "@/lib/catalog/preset-configuration";
import { studioGemstonePositions, type StudioGemstonePosition } from "@/lib/catalog/studio-gemstones";
import { cartCheckoutHref, studioCartHref, studioEstimateSchema, studioRingSchema } from "@/lib/catalog/studio-retail";
import { isStudioSize, studioSizeInputPattern, studioSizeNumber, studioSizeShortcuts } from "@/lib/catalog/studio-size";
import { formatVND } from "@/lib/formatters";
import { ProductDetailNotes } from "./product-detail-notes";
import { StudioBenefitPreview } from "@/components/shop/designer/studio-benefit-preview";
import { memoryKitThumbnail } from "@/lib/memory-kit";
import { PresetProductMedia, type PresetModel } from "./preset-product-media";
import styles from "./preset-product.module.css";

type Configuration = { variantId: string | undefined; size: string; stones: GemstoneChoice[]; package?: PublicRingPackage; memoryEnabled: boolean };
type PurchaseIssue = { text: string; draftId?: string; key?: string; inspectCart?: boolean; canCheckout?: boolean };
type PurchaseMode = "checkout" | "bag";

const packageOrder = ["NONE", "FINGERPRINT", "SOUNDWAVE"] as const;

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

function StoneChoice({ position, variantId, templateId, stone, stones, onChoose }: {
  position: StudioGemstonePosition; variantId: string; templateId: string; stone?: GemstoneChoice; stones: GemstoneChoice[];
  onChoose: (slot: number, stone?: GemstoneChoice) => void;
}) {
  const [certifiedOpen, setCertifiedOpen] = useState(false);
  const { slotNumber, standard, certified, required } = position;
  const cert = stone?.certifiedGemstoneId && stone.priceVersionId
    ? { id: stone.certifiedGemstoneId, priceVersionId: stone.priceVersionId, slotNumber } : undefined;
  return <div className={styles.stonePosition}>
    <label className={styles.stoneSelect}>
      <span>Setting {slotNumber}{required ? " · Required" : ""}</span>
      <select required={required} value={cert ? "certified" : stone?.optionId ?? ""} onChange={({ currentTarget }) => {
        if (currentTarget.value === "certified") return;
        const option = standard.find(({ optionId, inStock }) => optionId === currentTarget.value && inStock !== false);
        onChoose(slotNumber, option && { optionId: option.optionId, slotNumber });
      }}>
        <option value="">{required ? "Select a gemstone" : "No gemstone"}</option>
        {cert && <option value="certified">{certified.find(({ optionId }) => optionId === stone?.optionId)?.name ?? "Certified gemstone"}</option>}
        {standard.filter(({ inStock }) => inStock !== false).map(({ optionId, name, shape }) => <option key={optionId} value={optionId}>
          {name}{shape ? ` · ${shape.toLowerCase().replaceAll("_", " ")}` : ""}
        </option>)}
      </select>
    </label>
    {certified.length > 0 && <details open={certifiedOpen} onToggle={({ currentTarget }) => setCertifiedOpen(currentTarget.open)}>
      <summary>{cert ? "Change certified gemstone" : "Choose a certified gemstone"}</summary>
      {certifiedOpen && <CertifiedStonePicker templateId={templateId} variantId={variantId} slotNumber={slotNumber}
        options={certified} selected={cert} usedCertificates={stones.flatMap((value) =>
          value.slotNumber !== slotNumber && value.certifiedGemstoneId ? [value.certifiedGemstoneId] : [])}
        onSelect={({ id, optionId, priceVersionId }) => {
          onChoose(slotNumber, { slotNumber, optionId, certifiedGemstoneId: id, priceVersionId });
          setCertifiedOpen(false);
        }} />}
    </details>}
  </div>;
}

export function ProductDetailPage({ slide, product, siblings, model, catalog, preferredMaterial, lifetimeCarePublished }: {
  slide: CollectionSlide; product: CollectionProduct; siblings: CollectionProduct[]; model: Promise<PresetModel | undefined>;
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
  const [manualSize, setManualSize] = useState<boolean>();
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
  const sizes = [...new Set(variants.flatMap(studioSizeShortcuts))].sort((a, b) => a - b);
  const hasVariableSize = variants.some(({ minSize, maxSize }) => minSize !== maxSize);
  const showManualSize = hasVariableSize && (manualSize ?? Boolean(configuration.size && !sizes.includes(size)));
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
    targetSize: quoteSize, personalizationPackage: pack, ...(stones.length && { gemstones: stones }),
  };
  const estimateKey = JSON.stringify(estimateInput);
  const canPriceOptions = !unavailable && !stoneIssue && Boolean(quoteSize) && (!configuration.size || sizeValid);
  const fingerprintFee = useAlternateEngravingFee(estimateInput, "FINGERPRINT", canPriceOptions && pack !== "FINGERPRINT" && catalog.packages.includes("FINGERPRINT"));
  const soundwaveFee = useAlternateEngravingFee(estimateInput, "SOUNDWAVE", canPriceOptions && pack !== "SOUNDWAVE" && catalog.packages.includes("SOUNDWAVE"));
  const details = useCatalogRequest(!unavailable && !stoneIssue && packageValid && quoteSize && (!configuration.size || sizeValid)
    ? "/api/catalog/estimate" : undefined, estimateKey, 220, 30_000);
  const quote = studioEstimateSchema.safeParse(details.data).data;
  const quotedStones = quote ? gemstoneChoices(quote) : [];
  const confirmed = quote && (pack !== "NONE" || quote.breakdown.personalizationFee === 0) && !quote.carePlan &&
    stones.length === quotedStones.length && stones.every((stone) => quotedStones.some((other) => sameGemstoneChoice(stone, other))) &&
    quote.estimatedTotal === quote.breakdown.baseBlankPrice + quote.breakdown.resizeFee + quote.breakdown.personalizationFee +
      quotedStones.reduce((total, stone) => total + stone.price, 0)
    ? quote : undefined;
  const failed = details.error || (details.data !== undefined && !confirmed ? "The estimate could not be verified." : "");
  const engravingFees = { NONE: 0, FINGERPRINT: fingerprintFee, SOUNDWAVE: soundwaveFee };
  if (pack && confirmed) engravingFees[pack] = confirmed.breakdown.personalizationFee;
  const memoryEligible = packageValid && pack !== "NONE";
  const memoryEnabled = memoryEligible && configuration.memoryEnabled;
  const purchaseKey = JSON.stringify([estimateKey, memoryEnabled]);
  const saved = sizeValid && purchase?.key === purchaseKey && purchase.draftId ? purchase : undefined;
  const actionsBlocked = Boolean(pending || unavailable || purchase?.inspectCart || (saved && !saved.canCheckout));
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
    if (!studioSizeInputPattern.test(value)) return;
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
    if (saved?.draftId) {
      if (mode === "checkout") checkout(saved.draftId);
      return;
    }
    if (!variant || !pack || !confirmed || details.loading) return;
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
        setPurchase({ text, inspectCart });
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
        <PresetProductMedia name={product.name} images={images} model={model}
          color={previewColor} gemstones={gemstonePreviews} />
      </div>
      <div className={styles.information}>
        <h1 id={`${id}-title`}>{product.name}</h1>
        {product.description && <p className={styles.lead}>{product.description}</p>}
        <div className={styles.price} aria-live="polite" aria-atomic="true">
          {details.loading ? <span>Updating estimate…</span> : confirmed ? <>
            <strong key={confirmed.estimatedTotal}>{formatVND(confirmed.estimatedTotal)}</strong>
            <span>{sizeValid ? "Current estimate" : `Reference estimate · Size ${quoteSize}`}</span>
          </> : <span>{failed ? "Price unavailable" : "Configure your ring for a price"}</span>}
        </div>
        <fieldset className={styles.options} disabled={Boolean(pending)} aria-label="Ring configuration">
          {catalog.materials.length > 0 && <fieldset className={styles.field}>
            <legend>Material <span>{material?.name}</span></legend>
            <div className={styles.swatches}>
              {catalog.materials.filter(({ id }) => catalog.variants.some(({ materialId }) => materialId === id)).map((option) => <button key={option.id} type="button" aria-pressed={option.id === material?.id}
                disabled={!catalog.variants.some(({ materialId, inStock }) => materialId === option.id && inStock !== false)}
                onClick={() => chooseMaterial(option)}>
                <i aria-hidden style={{ backgroundColor: metalPreviewColor(option.name, option.materialCode) }} />{option.name}
              </button>)}
            </div>
          </fieldset>}
          {variant && <fieldset id={`${id}-size`} tabIndex={-1} className={`${styles.field} ${styles.sizeField}`} aria-describedby={`${id}-range`}>
            <legend>Ring size <span>{sizeValid ? size : "Required"}</span></legend>
            <Link href="/sizing#how-to-measure" className={styles.sizeGuide} target="_blank" rel="noopener noreferrer">Size guide <ArrowUpRight size={13} aria-hidden /></Link>
            <div className={styles.sizeOptions}>
              {sizes.map((candidate) => <button type="button" key={candidate} aria-pressed={size === candidate}
                aria-label={`Size ${candidate}`} onClick={() => { setManualSize(false); chooseSize(String(candidate)); }}>{candidate}</button>)}
              {hasVariableSize && <button type="button" className={styles.otherSize} aria-expanded={showManualSize} aria-controls={`${id}-manual-size`}
                onClick={() => setManualSize(!showManualSize)}>Other size</button>}
            </div>
            {hasVariableSize && <div id={`${id}-manual-size`} hidden={!showManualSize} className={styles.manualSize}>
              <label htmlFor={`${id}-size-input`}>Memora ring size</label>
              <input id={`${id}-size-input`} inputMode="decimal" placeholder="Enter your size" maxLength={12}
                aria-invalid={Boolean(configuration.size && !sizeValid)} aria-describedby={`${id}-range`}
                value={configuration.size} onChange={({ currentTarget }) => chooseSize(currentTarget.value)} />
            </div>}
            <p className={Boolean(sizeIssue && (attempted || configuration.size)) ? styles.fieldError : styles.muted} id={`${id}-range`}>
              {sizeIssue && (attempted || configuration.size) ? sizeIssue : variant.minSize === variant.maxSize
                ? `Standard size ${variant.standardSize}` : `Sizes ${variant.minSize}–${variant.maxSize} for this blank`}
            </p>
          </fieldset>}
          {variant && (positions.length > 0 || liveCatalog.standardStones === undefined) && <fieldset className={styles.field}>
            <legend>Gemstone</legend>
            <div id={`${id}-stones`} tabIndex={-1}>
            {liveCatalog.standardStones === undefined && <p className={styles.muted} role="status">
              {catalogRetry.loading ? "Loading compatible stones…" : <>Gemstone options are unavailable. <button type="button"
                className={styles.textAction} onClick={catalogRetry.refresh}>Try again</button></>}
            </p>}
            {positions.map((position) => <StoneChoice key={`${variant.id}:${position.slotNumber}`} position={position}
              templateId={product.id} variantId={variant.id} stones={stones} onChoose={chooseStone}
              stone={stones.find((stone) => stone.slotNumber === position.slotNumber)} />)}
            {stoneIssue && <p className={styles.fieldError}>{stoneIssue}</p>}
            </div>
          </fieldset>}
          {catalog.packages.some((value) => value !== "NONE") && <fieldset className={styles.field} id={`${id}-package`} tabIndex={-1}>
            <legend>Personalization</legend>
            <div className={styles.packageOptions}>
              {packageOrder.filter((value) => catalog.packages.includes(value)).map((value) => <label key={value}>
                <input type="radio" name={`${id}-personalization`} value={value} checked={pack === value}
                  onChange={() => { remember({ ...configuration, package: value, memoryEnabled: value !== "NONE" && memoryEnabled }); setNotice(""); }} />
                {value === "FINGERPRINT" && <Fingerprint size={16} aria-hidden />}
                {value === "SOUNDWAVE" && <AudioLines size={16} aria-hidden />}
                <span>{value === "NONE" ? "No engraving" : publicRingPackageNames[value]}</span>
                {engravingFees[value] !== undefined && <span className={styles.packageFee}>{formatVND(engravingFees[value])}</span>}
              </label>)}
            </div>
            {pack && pack !== "NONE" && <p className={styles.muted}>
              {pack === "FINGERPRINT" ? "We capture your fingerprint in store after your first deposit and consent."
                : "After your first deposit and consent, you can submit your recording from your order."} A Memora account is required at checkout.
            </p>}
            {attempted && !packageValid && <p className={styles.fieldError}>Choose a personalization option.</p>}
          </fieldset>}
          {memoryEligible && <section className={styles.memoryOffer} aria-labelledby={`${id}-memory`}>
            <Image src={memoryKitThumbnail({ id: "sweet-ribbon", version: 1 })} width={64} height={84} alt="" unoptimized />
            <div>
              <h2 id={`${id}-memory`}>Digital Memory</h2>
              <label><input type="checkbox" checked={memoryEnabled} onChange={({ currentTarget }) =>
                remember({ ...configuration, memoryEnabled: currentTarget.checked })} /> Add Digital Memory and WebAR <span>Included</span></label>
              <p>Create a digital keepsake after your first deposit is confirmed.</p>
              <StudioBenefitPreview kind="explore" />
            </div>
          </section>}
        </fieldset>
        {notice && <p className={styles.feedback} role="status">{notice}</p>}
        {(!variant || !catalog.packages.length) && <p className={styles.feedback} role="status">This ring configuration is currently unavailable.</p>}
        {failed && <p className={styles.purchaseError} role="alert">{failed} <button type="button" className={styles.textAction} onClick={details.refresh}>Retry estimate</button></p>}
        {sizeValid && <div className={styles.total}>
          <span>Estimated total</span><strong>{confirmed ? formatVND(confirmed.estimatedTotal) : "—"}</strong>
        </div>}
        <p className={styles.muted}>{memoryEligible ? "Production timing depends on engraving approval." : "Available receiving dates are shown in Order Detail."}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.buy} disabled={actionsBlocked || (!blockedField && !confirmed && !saved)} onClick={() => void buy("checkout")}>
            {pending === "checkout" ? <><LoaderCircle size={17} className="motion-safe:animate-spin" aria-hidden />Preparing checkout…</> : <>Buy Now<ArrowUpRight size={17} aria-hidden /></>}
          </button>
          {saved?.draftId ? <Link className={styles.design} href={studioCartHref([saved.draftId])}>
            <ShoppingBag size={16} aria-hidden />{saved.canCheckout ? "View bag" : "Review bag"}
          </Link> : <button type="button" className={styles.design} disabled={actionsBlocked || (!blockedField && !confirmed)} onClick={() => void buy("bag")}>
            <ShoppingBag size={16} aria-hidden />{pending === "bag" ? "Adding…" : "Add to bag"}
          </button>}
        </div>
        {purchase && (!purchase.draftId || saved) && <p role={saved?.canCheckout ? "status" : "alert"}
          className={saved?.canCheckout ? styles.feedback : styles.purchaseError}>
          {purchase.text}{purchase.inspectCart && <> <Link href="/cart">Check your cart</Link></>}
        </p>}
        <section className={styles.customPanel} aria-labelledby={`${id}-custom`}>
          <Gem size={21} strokeWidth={1.45} aria-hidden />
          <div><h2 id={`${id}-custom`}>More than a preset?</h2><p>Explore this ring as a starting point for a custom design. Custom requests are currently unavailable.</p></div>
          <Link className={styles.customLink} aria-disabled={Boolean(pending) || undefined} tabIndex={pending ? -1 : undefined}
            href={`/design/custom/${product.id}?${custom}`} onClick={(event) => { if (pending) event.preventDefault(); }}>
            Design yours <ArrowUpRight size={16} aria-hidden />
          </Link>
        </section>
        <a href="#warranty-aftercare" className={styles.aftercareLink}><ShieldCheck size={17} strokeWidth={1.5} aria-hidden /> Warranty and care for your ring <ChevronRight size={14} aria-hidden /></a>
      </div>
    </section>
    <ProductDetailNotes catalogPhoto={images[1] ?? images[0]} model={model} color={previewColor}
      product={product} chapter={slide.id} siblings={siblings} lifetimeCarePublished={lifetimeCarePublished}
      material={material?.name} size={sizeValid ? size : undefined} gemstones={gemstonePreviews}
      personalization={pack} memoryEnabled={memoryEnabled} />
    <CollectionFooter />
  </main>;
}

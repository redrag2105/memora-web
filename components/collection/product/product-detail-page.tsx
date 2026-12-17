"use client";

import { ArrowUpRight, ChevronRight } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { SiteFooter } from "@/components/ui/site-footer";
import { useStorefrontNavigation } from "@/components/page-transition-layer";
import type { CollectionProduct, CollectionSlide } from "@/components/collection/collection-data";
import { CertifiedStonePicker } from "@/components/collection/certified-stone-picker";
import { useCatalogRequest } from "@/components/collection/use-catalog-request";
import { addStudioCartRings } from "@/components/shop/designer/studio-cart-add";
import type { AccountCartAddSelection } from "@/lib/catalog/account-cart";
import type { GemstonePreview } from "@/lib/catalog/gemstone-preview";
import { gemstoneChoices, sameGemstoneChoice, type GemstoneChoice } from "@/lib/catalog/gemstone-selection";
import type { PublicCatalogMaterial } from "@/lib/catalog/public-catalog";
import { metalPreviewColor } from "@/lib/catalog/ring-model-options";
import { compatiblePresetStone, decodePresetStones, encodePresetStones, presetStonesForVariant, presetVariant, type PresetCatalog, type PresetMaterial,
  type PresetVariant } from "@/lib/catalog/preset-configuration";
import { studioGemstonePositions, type StudioGemstonePosition } from "@/lib/catalog/studio-gemstones";
import { cartCheckoutHref, studioCartHref, studioEstimateSchema, studioRingSchema } from "@/lib/catalog/studio-retail";
import { isStudioSize, studioSizeInputPattern, studioSizeNumber, studioSizeShortcuts } from "@/lib/catalog/studio-size";
import { formatVND } from "@/lib/formatters";
import { ProductDetailNotes } from "./product-detail-notes";
import { PresetProductMedia, type PresetModel } from "./preset-product-media";
import styles from "./preset-product.module.css";

type Configuration = { variantId: string | undefined; size: string; stones: GemstoneChoice[] };
type PurchaseIssue = { text: string; draftId?: string; inspectCart?: boolean; canCheckout?: boolean };

function readConfiguration(catalog: PresetCatalog, search: Pick<URLSearchParams, "get">,
  preferredMaterial?: PublicCatalogMaterial["materialCode"]): Configuration {
  const selectedId = search.get("variant");
  const variant = catalog.variants.find(({ id, inStock }) => id === selectedId && inStock !== false);
  if (!variant) {
    const code = search.get("material") ?? preferredMaterial;
    const preferred = catalog.materials.find(({ materialCode }) => materialCode === code);
    const first = presetVariant(catalog.variants.filter(({ materialId }) => materialId === preferred?.id), "")
      ?? presetVariant(catalog.variants, "");
    return { variantId: first?.id, size: "", stones: [] };
  }
  const size = search.get("size") ?? "";
  const stones = decodePresetStones(search.get("stones")) ?? [];
  return {
    variantId: variant.id,
    size: size.length <= 12 && isStudioSize(size, variant) ? size : "",
    stones: catalog.standardStones === undefined ? stones : presetStonesForVariant(catalog, variant, stones, false),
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
      <select value={cert ? "certified" : stone?.optionId ?? ""} onChange={({ currentTarget }) => {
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

export function ProductDetailPage({ slide, product, siblings, model, catalog, preferredMaterial }: {
  slide: CollectionSlide; product: CollectionProduct; siblings: CollectionProduct[]; model: Promise<PresetModel | undefined>;
  catalog: PresetCatalog; preferredMaterial?: PublicCatalogMaterial["materialCode"];
}) {
  const router = useRouter();
  const search = useSearchParams();
  const navigate = useStorefrontNavigation();
  const purchaseLock = useRef(false);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const id = useId();
  const query = search.toString();
  const [locationSelection, setLocationSelection] = useState(query);
  const [writtenSelection, setWrittenSelection] = useState(query);
  const [configuration, setConfiguration] = useState(() => readConfiguration(catalog, search, preferredMaterial));
  if (locationSelection !== query) {
    setLocationSelection(query);
    // Local edits retain partial size input while the router reflects the updated URL.
    if (query !== writtenSelection) {
      setConfiguration(readConfiguration(catalog, search, preferredMaterial));
    }
  }
  const [notice, setNotice] = useState("");
  const [purchase, setPurchase] = useState<PurchaseIssue>();
  const [pending, setPending] = useState(false);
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
  const canBuyUnengraved = catalog.packages.includes("NONE");
  const missingRequired = positions.some(({ required, slotNumber }) => required && !stones.some((stone) => stone.slotNumber === slotNumber));
  const hasStaleStones = stones.length !== configuration.stones.length;
  const issue = !variant ? "This configuration is currently unavailable."
    : !canBuyUnengraved ? "This piece is available through Creative Studio."
    : liveCatalog.standardStones === undefined ? "Checking gemstone availability."
    : missingRequired ? "Choose a gemstone for each required setting."
    : hasStaleStones ? "Review your gemstone choices."
    : configuration.size && !sizeValid ? "Choose a size within the available range."
    : "";
  const quoteSize = sizeValid ? size : variant?.standardSize;
  const details = useCatalogRequest(!issue && variant && quoteSize ? "/api/catalog/estimate" : undefined, JSON.stringify({
    templateCode: catalog.templateCode, templateId: product.id, variantId: variant?.id,
    targetSize: quoteSize, personalizationPackage: "NONE", ...(stones.length && { gemstones: stones }),
  }), 220, 30_000);
  const quote = studioEstimateSchema.safeParse(details.data).data;
  const quotedStones = quote ? gemstoneChoices(quote) : [];
  const confirmed = quote && quote.breakdown.personalizationFee === 0 && !quote.carePlan &&
    stones.length === quotedStones.length && stones.every((stone) => quotedStones.some((other) => sameGemstoneChoice(stone, other)))
    ? quote : undefined;
  const failed = details.error || (details.data !== undefined && !confirmed ? "The estimate could not be verified." : "");
  const canBuy = Boolean(!issue && sizeValid && confirmed && !details.loading && !purchase?.inspectCart && !purchase?.draftId);
  const studio = new URLSearchParams({ collection: slide.id });
  if (variant) {
    studio.set("preset", "1");
    studio.set("variant", variant.id);
    if (canBuyUnengraved) studio.set("package", "NONE");
    if (stones.length) studio.set("stones", encodePresetStones(stones));
    if (sizeValid) studio.set("size", String(size));
  }
  const images = [...new Set(product.gallery.length ? product.gallery : product.image ? [product.image] : [])];

  function remember(next: Configuration) {
    setConfiguration(next);
    const url = new URL(window.location.href);
    const chosen = catalog.variants.find(({ id }) => id === next.variantId);
    const code = catalog.materials.find(({ id }) => id === chosen?.materialId)?.materialCode;
    const parameters = { variant: chosen?.id, material: code,
      size: isStudioSize(next.size, chosen) ? String(studioSizeNumber(next.size)) : undefined,
      stones: next.stones.length ? encodePresetStones(next.stones) : undefined };
    for (const [name, value] of Object.entries(parameters)) {
      if (value) url.searchParams.set(name, value); else url.searchParams.delete(name);
    }
    if (url.href !== location.href) {
      setWrittenSelection(url.searchParams.toString());
      history.replaceState(null, "", url);
    }
  }

  function updateVariant(next: PresetVariant, nextSize: string, explanation = "") {
    const kept = presetStonesForVariant(liveCatalog, next, stones, next.id !== variant?.id);
    remember({ variantId: next.id, size: nextSize, stones: kept });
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

  async function buyNow() {
    if (!canBuy || !variant || !confirmed || purchaseLock.current) return;
    purchaseLock.current = true;
    setPending(true);
    setPurchase(undefined);
    const selection: AccountCartAddSelection = { templateCode: catalog.templateCode, templateId: product.id, variantId: variant.id,
      targetSize: size, personalizationPackage: "NONE", memoryEnabled: false, estimatedPrice: confirmed.estimatedTotal,
      ...(quotedStones.length ? { gemstones: quotedStones.map(({ optionId, slotNumber, price, certifiedGemstoneId, priceVersionId }) =>
        ({ optionId, slotNumber, price, certifiedGemstoneId, priceVersionId })) } : {}) };
    try {
      await addStudioCartRings([{ id: product.id, selection }], (_, receipt) => {
        if (!mounted.current) return;
        if (receipt.price !== selection.estimatedPrice) {
          setPurchase({ text: "Your ring is in the cart with an updated price. Review it before checking out.", draftId: receipt.draftId });
          return;
        }
        setPurchase({ text: "Your ring is ready for checkout.", draftId: receipt.draftId, canCheckout: true });
        const destination = cartCheckoutHref([receipt.draftId]);
        if (navigate) navigate(destination); else router.push(destination);
      }, (text, inspectCart, code) => {
        if (!mounted.current) return;
        setPurchase({ text, inspectCart });
        if (!inspectCart && (code === "price-changed" || code === "out-of-stock")) details.refresh();
      });
    } finally {
      purchaseLock.current = false;
      if (mounted.current) setPending(false);
    }
  }

  return <main className={styles.boutique}>
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      <Link href="/collection">Collections</Link><ChevronRight size={12} aria-hidden />
      <Link href={`/collection/${slide.id}#pieces`}>{slide.title}</Link>
    </nav>
    <section className={styles.purchase} aria-labelledby={`${id}-title`}>
      <PresetProductMedia name={product.name} images={images} model={model}
        color={metalPreviewColor(material?.name ?? product.metal, material?.materialCode)} gemstones={gemstonePreviews} />
      <div className={styles.information}>
        <h1 id={`${id}-title`}>{product.name}</h1>
        {product.description && <p className={styles.lead}>{product.description}</p>}
        <div className={styles.price} aria-live="polite" aria-atomic="true">
          {details.loading ? <span>Updating estimate…</span> : confirmed ? <>
            <strong>{formatVND(confirmed.estimatedTotal)}</strong>
            <span>{sizeValid ? "Estimated price" : `Estimate for size ${quoteSize}`}</span>
          </> : <span>{failed ? "Price unavailable" : "Configure your ring for a price"}</span>}
        </div>
        <fieldset className={styles.options} disabled={pending}>
          {catalog.materials.length > 0 && <fieldset className={styles.field}>
            <legend>Material <span>{material?.name}</span></legend>
            <div className={styles.swatches}>
              {catalog.materials.map((option) => <button key={option.id} type="button" aria-pressed={option.id === material?.id}
                disabled={!catalog.variants.some(({ materialId, inStock }) => materialId === option.id && inStock !== false)}
                onClick={() => chooseMaterial(option)}>
                <i aria-hidden style={{ backgroundColor: metalPreviewColor(option.name, option.materialCode) }} />{option.name}
              </button>)}
            </div>
          </fieldset>}
          {variant && (positions.length > 0 || liveCatalog.standardStones === undefined) && <fieldset className={styles.field}>
            <legend>Gemstone</legend>
            {liveCatalog.standardStones === undefined && <p className={styles.muted} role="status">
              {catalogRetry.loading ? "Loading compatible stones…" : <>Gemstone options are unavailable. <button type="button"
                className={styles.textAction} onClick={catalogRetry.refresh}>Try again</button></>}
            </p>}
            {positions.map((position) => <StoneChoice key={`${variant.id}:${position.slotNumber}`} position={position}
              templateId={product.id} variantId={variant.id} stones={stones} onChoose={chooseStone}
              stone={stones.find((stone) => stone.slotNumber === position.slotNumber)} />)}
          </fieldset>}
          {variant && <div className={styles.sizeField}>
            <label htmlFor={`${id}-size`}>Ring size</label>
            <Link href="/sizing#how-to-measure" className={styles.sizeGuide} target="_blank" rel="noopener noreferrer">Size guide <ArrowUpRight size={13} aria-hidden /></Link>
            <input id={`${id}-size`} inputMode="decimal" placeholder="Enter your Memora size" maxLength={12}
              aria-invalid={Boolean(configuration.size && !sizeValid)} aria-describedby={`${id}-range`}
              list={`${id}-sizes`} value={configuration.size} onChange={({ currentTarget }) => chooseSize(currentTarget.value)} />
            <datalist id={`${id}-sizes`}>{[...new Set(variants.flatMap(studioSizeShortcuts))].sort((a, b) => a - b)
              .map((candidate) => <option key={candidate} value={candidate} />)}</datalist>
            <p id={`${id}-range`}>{variant.minSize === variant.maxSize ? `Available size ${variant.standardSize}`
              : `Sizes ${variant.minSize}–${variant.maxSize} for this blank`}</p>
          </div>}
        </fieldset>
        <p className={styles.feedback} role="status">{notice || issue || (sizeValid ? "" : "Choose your ring size to continue.")}</p>
        {failed && <p className={styles.purchaseError} role="alert">{failed} <button type="button" className={styles.textAction} onClick={details.refresh}>Retry estimate</button></p>}
        <div className={styles.actions}>
          {purchase?.draftId ? <Link className={styles.buy} href={purchase.canCheckout
            ? cartCheckoutHref([purchase.draftId]) : studioCartHref([purchase.draftId])}>
            {purchase.canCheckout ? "Continue to checkout" : "Review cart"}<ArrowUpRight size={17} aria-hidden />
          </Link> : <button type="button" className={styles.buy} disabled={!canBuy || pending} onClick={buyNow}>
            {pending ? "Preparing checkout…" : "Buy Now"}<ArrowUpRight size={17} aria-hidden />
          </button>}
          <Link className={styles.design} aria-disabled={pending || undefined} tabIndex={pending ? -1 : undefined}
            href={`/design/${product.id}?${studio}`} onClick={(event) => { if (pending) event.preventDefault(); }}>
            Design Yours <ArrowUpRight size={16} aria-hidden />
          </Link>
        </div>
        {purchase && <p role={purchase.draftId ? "status" : "alert"} className={styles.purchaseError}>
          {purchase.text}{purchase.inspectCart && <> <Link href="/cart">Check your cart</Link></>}
        </p>}
      </div>
    </section>
    <ProductDetailNotes images={images} product={product} chapter={slide.id} siblings={siblings}
      material={material?.name} variant={variant} packages={catalog.packages} />
    <SiteFooter curveFill="var(--luminous-porcelain)" ambientGlow={false} />
  </main>;
}

"use client";

import Image from "next/image";
import { ArrowUpRight, ChevronLeft, ChevronRight, CircleAlert, Clock3, Gem, Heart, ShieldCheck } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type Ref } from "react";
import { OrderTurntable, useWarmOrderModels } from "@/components/account/orders/order-turntable";
import { publishedAtelierPortrait } from "@/components/showcase/atelier-materials";
import { Button } from "@/components/ui/button";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { useStorefrontSupport } from "@/components/ui/storefront-support";
import { claimPageHref } from "@/lib/account-claims";
import { orderRingThumbnailPath } from "@/lib/catalog/order-ring-thumbnail";
import { jewelryReelPage, jewelryReelPageSize, jewelryService, selectOwnedRing, warrantyLabel, type OwnedRing, type OwnedRingCollection } from "@/lib/my-jewelry";
import { myJewelryHref, physicalRingHref, physicalRingId } from "@/lib/my-jewelry-location";
import { galleryOrderDate } from "@/lib/orders/order-gallery-query";
import { storeContactLink } from "@/lib/ui/storefront-links";
import styles from "./my-jewelry-theatre.module.css";

const serviceActions = {
  "provide-information": "Provide information",
  "view-store-instructions": "View store instructions",
  "review-quote": "Review quote",
  "pickup-details": "Pickup details",
} as const;

const memoryActions = { available: "View memory", pending: "Check memory", locked: "Open memory" } as const;

function JewelryTide() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const color = ctx.createLinearGradient(0, 0, width, 0);
      color.addColorStop(0, "#b8c5c8");
      color.addColorStop(.55, "#6e9db6");
      color.addColorStop(1, "#7ea7bf");
      ctx.strokeStyle = color;
      ctx.lineWidth = .65;
      for (let strand = 0; strand < 42; strand++) {
        const depth = strand / 41;
        ctx.globalAlpha = .09 + .09 * depth;
        ctx.beginPath();
        for (let step = 0; step <= 100; step++) {
          const x = step / 100;
          const shift = x - .69;
          const swell = .48 + Math.sin(shift * 8 + depth * 2.8) * (.06 + depth * .135)
            + Math.sin(shift * 4.6 - depth * 2 - .7) * .082 - .20 * shift - .14 * depth;
          if (step === 0) ctx.moveTo(width * x, height * swell);
          else ctx.lineTo(width * x, height * swell);
        }
        ctx.stroke();
      }
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  return <canvas ref={ref} className={styles.tide} aria-hidden="true" />;
}

function artworkPath(ring: OwnedRing) {
  const { preview, material } = ring;
  if (!preview || !material || preview.stones.length > 0) return;
  return publishedAtelierPortrait(preview.templateCode, material) ?? orderRingThumbnailPath(preview, material);
}

function JewelryPoster({ src, hero = false, unavailable = true }: { src?: string; hero?: boolean; unavailable?: boolean }) {
  const [failed, setFailed] = useState<string>();
  if (src && failed !== src) return <Image alt="" src={src} width={hero ? 585 : 96} height={hero ? 585 : 96}
    unoptimized loading={hero ? "eager" : "lazy"} onError={() => setFailed(src)} className={styles.poster} />;
  return <span className={styles.placeholder} data-jewelry-placeholder>
    <Gem aria-hidden strokeWidth={1.2} />
    {hero && unavailable && <span>Preview unavailable</span>}
  </span>;
}

function JewelryArtwork({ ring, previous, next, position }: { ring: OwnedRing; previous?: OwnedRing; next?: OwnedRing; position: number }) {
  useWarmOrderModels([previous?.preview, next?.preview]);
  const src = artworkPath(ring);
  return <figure className={styles.artwork}>
    {ring.preview ? <OrderTurntable number={position} ring={{ templateName: ring.name, materialName: ring.material, preview: ring.preview }}
      fallbackArtwork={unavailable => <JewelryPoster hero src={src} unavailable={unavailable} />} />
      : <JewelryPoster hero />}
    {ring.preview && <figcaption className={styles.artCaption}>Design preview</figcaption>}
  </figure>;
}

function RingAction({ href, label, primary = false, compact = false }: { href: string; label: string; primary?: boolean; compact?: boolean }) {
  return <Button asChild variant={primary ? "sculptural-creative" : "sculptural-porcelain"} size="sculptural" className={styles.action}>
    <StorefrontLink href={href} prefetch={false} data-primary={primary} data-compact={compact}>
      <span>{label}</span><span className={styles.disc} aria-hidden="true"><ArrowUpRight strokeWidth={1.7} /></span>
    </StorefrontLink>
  </Button>;
}

function ServiceRow({ service }: { service: NonNullable<ReturnType<typeof jewelryService>> }) {
  const { summary, urgent, href } = service;
  const action = summary?.state === "action-required" && summary.action ? serviceActions[summary.action] : "View request";
  const Icon = urgent ? CircleAlert : Clock3;
  return <div className={styles.service} data-urgent={urgent}>
    <div className={styles.serviceCopy}>
      <span><Icon aria-hidden strokeWidth={1.7} />{summary?.label ?? "Open service request"}</span>
      {summary?.service && <strong>{summary.service}</strong>}
    </div>
    {urgent ? <RingAction href={href} label={action} primary compact />
      : <StorefrontLink href={href} prefetch={false} className={styles.tertiary}>View request</StorefrontLink>}
  </div>;
}

function RingIdentity({ ring, heading }: { ring: OwnedRing; heading: Ref<HTMLHeadingElement> }) {
  const spec = [ring.material, ring.size && `Size ${ring.size}`].filter(Boolean).join(" · ");
  const coverage = ring.care.access === "granted" ? ring.care.warranty : undefined;
  const service = jewelryService(ring);
  const active = coverage?.status === "active";
  const WarrantyIcon = active ? ShieldCheck : coverage?.status === "expired" ? Clock3 : CircleAlert;
  return <div className={styles.identity}>
    <p className={styles.serial}><strong>{ring.displaySerial}</strong>
      {ring.provenance === "gift" ? <span>Verified gift</span> : ring.receivedAt &&
        <span>Received <time dateTime={ring.receivedAt}>{galleryOrderDate.format(new Date(ring.receivedAt))}</time></span>}
    </p>
    <h2 className={styles.name} ref={heading} tabIndex={-1} data-length={ring.name.length > 30 ? "long" : ring.name.length > 19 ? "medium" : "short"}>
      {ring.name}
    </h2>
    {spec && <p className={styles.spec}>{spec}</p>}
    <div className={styles.coverage}>
      <span data-active={active} className={styles.warranty}>
        <WarrantyIcon aria-hidden strokeWidth={1.7} />
        {ring.care.access === "suspended" ? "Care access suspended" : warrantyLabel(coverage)}
      </span>
      {coverage && "until" in coverage && <span>{active ? "Until" : "Expired"}{" "}
        <time dateTime={coverage.until}>{galleryOrderDate.format(new Date(coverage.until))}</time>
      </span>}
    </div>
    {service?.urgent && <ServiceRow service={service} />}
    <div className={styles.peers} aria-label="Ring details and care" role="group">
      <RingAction href={physicalRingHref(ring.physicalId)} label="View ring details" primary={!service?.urgent} />
      <RingAction href={physicalRingHref(ring.physicalId, true)} label="Warranty & care" />
    </div>
    {service && !service.urgent && <ServiceRow service={service} />}
    {ring.memory && <StorefrontLink href={ring.memory.href} prefetch={false} className={styles.memory}>
      <Heart aria-hidden strokeWidth={1.7} /><span>Digital Memory</span>
      <span className={styles.tertiary}>{memoryActions[ring.memory.state]}</span><ChevronRight aria-hidden />
    </StorefrontLink>}
  </div>;
}

export function MyJewelryTheatre({ collection: { rings, actionableRequestCount }, heading }: {
  collection: OwnedRingCollection; heading?: Ref<HTMLHeadingElement>;
}) {
  const selections = useSearchParams().getAll("selected");
  const selectedId = selections.length === 1 ? physicalRingId.safeParse(selections[0]).data : undefined;
  const ring = selectOwnedRing(rings, selectedId);
  const support = useStorefrontSupport();
  const contact = storeContactLink(support);
  const ringHeading = useRef<HTMLHeadingElement>(null);
  const focusAfterSelection = useRef<"ring" | "reel" | null>(null);
  const activeTile = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const next = focusAfterSelection.current;
    focusAfterSelection.current = null;
    if (next === "ring") {
      ringHeading.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
      ringHeading.current?.focus({ preventScroll: true });
    }
    if (next === "reel") activeTile.current?.focus();
  }, [ring]);

  if (!ring) return null;
  const index = rings.indexOf(ring);
  const { items, page, pages, offset } = jewelryReelPage(rings, ring);
  const select = (next: OwnedRing, focus: "ring" | "reel" | null) => {
    if (next === ring) return;
    focusAfterSelection.current = focus;
    window.history.replaceState(null, "", myJewelryHref(next.physicalId));
  };
  const move = (delta: number) => {
    const next = rings[(page + delta) * jewelryReelPageSize];
    if (next) select(next, "reel");
  };

  return <main className={styles.theatre} aria-labelledby="my-jewelry-title">
    <JewelryTide />
    <header className={styles.top}>
      <h1 id="my-jewelry-title" ref={heading} tabIndex={heading ? -1 : undefined}>My jewelry
        <sup aria-hidden="true">{rings.length}</sup>
        <span className="sr-only">, {rings.length} {rings.length === 1 ? "ring" : "rings"}</span>
      </h1>
      <Button asChild variant="customer-secondary" size="customer" className={styles.serviceNav}>
        <StorefrontLink href={claimPageHref("account")}>Service requests
          {!!actionableRequestCount && <span className={styles.counter}>
            <span className="sr-only">, </span>{actionableRequestCount}<span className="sr-only"> need attention</span>
          </span>}
        </StorefrontLink>
      </Button>
    </header>
    <p className="sr-only" role="status">Selected ring {ring.name}, {ring.displaySerial}</p>
    <div className={styles.stage} key={`${ring.physicalId}:${ring.currentVersionId}`}>
      <RingIdentity ring={ring} heading={ringHeading} />
      <JewelryArtwork ring={ring} previous={rings[index - 1]} next={rings[index + 1]} position={index + 1} />
    </div>
    <div className={styles.bottom}>
      {rings.length > 1 && <div className={styles.reel} data-count={items.length} role="group" aria-label="Select a ring">
        {items.map(item => {
          const current = item === ring;
          const urgent = jewelryService(item)?.urgent;
          return <button key={item.physicalId} ref={current ? activeTile : undefined} type="button" className={styles.tile}
            aria-pressed={current} aria-label={`${item.name}, ${item.displaySerial}${urgent ? ", action needed" : ""}`}
            onClick={() => select(item, window.matchMedia("(max-width: 800px)").matches ? "ring" : null)}>
            <span className={styles.miniature} aria-hidden="true"><JewelryPoster src={artworkPath(item)} /></span>
            <span className={styles.tileText}><strong>{item.name}</strong><span>{item.displaySerial}</span>
              {urgent && <span className={styles.attention}>Action needed</span>}
            </span>
          </button>;
        })}
      </div>}
      {pages > 1 && <nav className={styles.pager} aria-label="Ring reel pages">
        <span>{offset + 1}–{offset + items.length} of {rings.length}</span>
        <div className={styles.pageControls}>
          <Button variant="customer-icon" size="customer-icon" className={styles.round} aria-label="Previous page" disabled={page === 0} onClick={() => move(-1)}>
            <ChevronLeft aria-hidden />
          </Button>
          <span>Page {page + 1} of {pages}</span>
          <Button variant="customer-icon" size="customer-icon" className={styles.round} aria-label="Next page" disabled={page + 1 === pages} onClick={() => move(1)}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </nav>}
      {contact && <p className={styles.help}><a className={styles.tertiary} href={contact.href}>Can’t find your ring?</a></p>}
    </div>
  </main>;
}

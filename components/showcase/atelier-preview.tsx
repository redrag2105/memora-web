"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { ArrowUpRight, RotateCcw, RotateCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { publicRingAssetKey } from "@/lib/catalog/public-catalog";
import { studioRingSchema, type StudioRing } from "@/lib/catalog/studio-retail";
import { reducedMotionQuery } from "@/lib/motion";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { RingCanvasErrorBoundary } from "./ring-canvas-error-boundary";
import { atelierFinishes, atelierOptions, atelierPoster, atelierRing, type AtelierFinish } from "./atelier-materials";
import styles from "./atelier-preview.module.css";

const Sculpture = dynamic(() => import("./atelier-sculpture"), { ssr: false });
const defaultFinish = atelierFinishes[0];
const clampAngle = (angle: number) => Math.min(.45, Math.max(-.45, angle));

function trustedAsset(ring: StudioRing | undefined) {
  if (!ring?.modelUrl || ring.mappingVersion !== atelierRing.mappingVersion) return;
  const url = new URL(ring.modelUrl);
  const key = publicRingAssetKey(url.pathname, atelierRing.templateId);
  if (url.origin === "https://cdn.memora.style" && !url.username && !url.password && !url.search && !url.hash &&
      key === atelierRing.assetKey) return url.href;
}

export function AtelierPreview() {
  const section = useRef<HTMLElement>(null);
  const drag = useRef<{ id: number; x: number; angle: number } | undefined>(undefined);
  const [near, setNear] = useState(false);
  const [canRender, setCanRender] = useState(false);
  const [catalog, setCatalog] = useState<StudioRing>();
  const [selection, setSelection] = useState<AtelierFinish["key"]>(defaultFinish.key);
  const [angle, setAngle] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [posterError, setPosterError] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => { setFailed(true); setReady(false); }, []);
  const options = catalog ? atelierOptions(catalog) : [];
  const chosen = options.find(({ key }) => key === selection) ?? options[0];
  const finish: AtelierFinish = atelierFinishes.find(({ key }) => key === chosen?.key) ?? defaultFinish;
  const url = trustedAsset(catalog);

  useEffect(() => {
    const node = section.current;
    if (!node) return;
    const preference = matchMedia(reducedMotionQuery);
    const sync = () => setCanRender(Boolean(window.WebGL2RenderingContext) && !preference.matches && !document.hidden);
    sync();
    preference.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: "340px 0px" });
    observer.observe(node);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    if (!near || catalog) return;
    const abort = new AbortController();
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(9000)]);
    void fetch(`/api/catalog/studio?ring=${atelierRing.templateId}`, { signal }).then(async (response) => {
      if (!response.ok) return;
      const result = studioRingSchema.safeParse(await response.json());
      if (result.success && !signal.aborted && atelierOptions(result.data).length) setCatalog(result.data);
    }).catch(() => undefined);
    return () => abort.abort();
  }, [near, catalog]);

  const mount = near && canRender && Boolean(url) && !failed;
  const [liveModel, setLiveModel] = useState(false);
  if (mount !== liveModel) {
    setLiveModel(mount);
    if (!mount) setReady(false);
  }
  useEffect(() => {
    if (!mount || ready) return;
    const deadline = window.setTimeout(onError, 12000);
    return () => window.clearTimeout(deadline);
  }, [mount, ready, onError]);

  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      if (!section.current) return;
      gsap.fromTo("[data-atelier-reveal]", { y: 19, opacity: .62 }, { y: 0, opacity: 1, duration: .72,
        ease: "power2.out", scrollTrigger: { id: "memora-atelier-entrance", trigger: section.current, start: "top 76%", once: true } });
    });
    return () => media.revert();
  }, { scope: section });

  const studioHref = chosen ? `/design/${atelierRing.templateId}?variant=${chosen.variantId}` : "/collection";
  const changeFinish = (key: AtelierFinish["key"]) => {
    if (key !== selection) { setSelection(key); setPosterError(false); }
  };
  function beginDrag(event: PointerEvent<HTMLDivElement>) {
    if (!ready || event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, angle };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return;
    setAngle(clampAngle(drag.current.angle + (event.clientX - drag.current.x) * .006));
  }

  return <section className={styles.atelier} id="atelier" tabIndex={-1} ref={section}
    aria-labelledby="atelier-title" data-atelier data-atelier-live={mount && ready || undefined} data-atelier-finish={finish.key}>
    <div className={styles.room}>
      <div className={styles.copy} data-atelier-reveal>
        <p className={styles.eyebrow}>The Digital Atelier</p>
        <h2 id="atelier-title" className={styles.title}>Designed <em>around you.</em></h2>
        <p className={styles.description}>Choose a metal, refine the details, and make something entirely yours.</p>
        <StorefrontLink href={studioHref} className={styles.cta} data-atelier-cta prefetch={false}>
          {chosen ? "Enter Ring Studio" : "Find a design for Studio"} <ArrowUpRight size={19} aria-hidden />
        </StorefrontLink>
      </div>
      <div className={styles.stage} data-atelier-stage data-atelier-reveal>
        <div className={styles.sculpture} data-atelier-sculpture onPointerDown={beginDrag} onPointerMove={moveDrag}
          onLostPointerCapture={() => { drag.current = undefined; }}>
          <Image key={posterError ? "aurelia" : finish.key} src={posterError ? "/showcase/gallery/aurelia-view.webp" : atelierPoster(finish)}
            alt={ready && mount ? "" : posterError ? "Memora Signet in Yellow Gold 18K" : `Memora Signet in ${finish.name}`}
            fill sizes="(max-width: 760px) 95vw, 60vw" className={styles.poster} onError={() => setPosterError(true)} />
          {mount && url && <RingCanvasErrorBoundary fallback={null} onError={onError}>
            <div className={styles.live} role="img" aria-label={`3D Memora Signet in ${finish.name}`} aria-hidden={!ready}>
              <Sculpture url={url} finish={finish} angle={angle} onReady={onReady} onError={onError} />
            </div>
          </RingCanvasErrorBoundary>}
        </div>
        <div className={styles.rotation} data-atelier-rotation hidden={!mount || !ready} role="group" aria-label="Rotate the ring">
          <button type="button" aria-label="Rotate left" onClick={() => setAngle((previous) => clampAngle(previous - .2))}><RotateCcw size={16} aria-hidden /></button>
          <button type="button" aria-label="Rotate right" onClick={() => setAngle((previous) => clampAngle(previous + .2))}><RotateCw size={16} aria-hidden /></button>
        </div>
      </div>
      {options.length > 0 && <fieldset className={styles.rail}>
        <legend className="sr-only">Explore the material</legend>
        <div className={styles.railCopy} aria-hidden="true">Explore the material</div>
        <div className={styles.samples}>
          {options.map(({ key, name }) => <label key={key} data-metal={key}>
            <input type="radio" name="atelier-finish" checked={chosen?.key === key} onChange={() => changeFinish(key)} />
            <span className={styles.sample}><i aria-hidden />{name}</span>
          </label>)}
        </div>
      </fieldset>}
    </div>
  </section>;
}

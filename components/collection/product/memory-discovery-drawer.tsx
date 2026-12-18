"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, MailOpen, RotateCcw, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { reducedMotionQuery } from "@/lib/motion";
import { createDrawerMemoryOpening } from "@/components/showcase/digital-memory/digital-memory-motion";
import { EnvelopeScene } from "@/components/showcase/digital-memory/envelope-scene";
import { envelopeArtboard, envelopeFor, prepareEnvelope } from "@/components/showcase/digital-memory/envelope-registry";
import { memoryArchiveEntries, type MemoryArchiveEntry } from "@/components/showcase/memory-archive-data";
import { memoryKitThumbnail } from "@/lib/memory-kit";
import styles from "./memory-discovery-drawer.module.css";
import productStyles from "./preset-product.module.css";

const views = ["Experience", "Templates", "WebAR"] as const;
type DiscoveryView = typeof views[number];
const entries = memoryArchiveEntries;

function watchReducedMotion(update: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

function SamplePoster({ entry }: { entry: MemoryArchiveEntry }) {
  const [fallback, setFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = fallback ? entry.kitThumbnail : entry.image;
  return failed ? <p className={styles.posterError} role="status">This sample artwork is temporarily unavailable.</p>
    : <Image src={src} alt={`${entry.name} sample poster`} lang={entry.lang} fill unoptimized loading="eager"
      className={styles.posterImage} onError={() => src === entry.kitThumbnail ? setFailed(true) : setFallback(true)} />;
}

function EnvelopeOpening({ entry, revealed, onReveal }: {
  entry: MemoryArchiveEntry; revealed: boolean; onReveal: () => void;
}) {
  const envelope = envelopeFor(entry.id);
  const stageId = useId();
  const stage = useRef<HTMLDivElement>(null);
  const opening = useRef<ReturnType<typeof createDrawerMemoryOpening>>(undefined);
  const playback = useRef<gsap.core.Tween>(undefined);
  const [assets, setAssets] = useState<"loading" | "ready" | "failed">("loading");
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let current = true;
    const timeout = window.setTimeout(() => { current = false; setAssets("failed"); }, 8000);
    const prepare = async () => {
      try {
        const poster = new window.Image();
        poster.src = entry.image;
        await Promise.all([prepareEnvelope(envelope), poster.decode().catch(() => undefined)]);
        if (current) setAssets("ready");
      } catch {
        if (current) setAssets("failed");
      } finally {
        window.clearTimeout(timeout);
      }
    };
    void prepare();
    return () => { current = false; window.clearTimeout(timeout); };
  }, [entry.image, envelope]);

  const { contextSafe } = useGSAP(() => {
    const root = stage.current;
    const scene = root?.querySelector<HTMLElement>("[data-memory-scene]");
    if (assets !== "ready" || !root || !scene) return;
    const motion = createDrawerMemoryOpening(root, scene);
    if (!motion) return;
    opening.current = motion;
    motion.renderAt(revealed ? motion.to : motion.from);
    return () => {
      playback.current?.kill();
      motion.dispose();
      opening.current = undefined;
    };
  }, { scope: stage, dependencies: [assets], revertOnUpdate: true });

  const openEnvelope = contextSafe(() => {
    const motion = opening.current;
    if (!motion || playback.current?.isActive()) return;
    if (revealed) motion.renderAt(motion.from);
    setPlaying(true);
    playback.current = gsap.to(motion.score, {
      progress: motion.to, duration: 1.8, ease: "none",
      onComplete: () => { setPlaying(false); onReveal(); },
    });
  });

  return <>
    <div ref={stage} id={stageId} className={styles.stage} data-discovery-stage data-assets={assets} aria-busy={assets === "loading"}>
      {assets === "ready" && <EnvelopeScene initial={false} envelope={envelope} onUnavailable={() => { setPlaying(false); setAssets("failed"); }}>
        <div className={styles.pocket} aria-hidden={!revealed || playing}>
          <div className={styles.print}><SamplePoster entry={entry} /></div>
        </div>
      </EnvelopeScene>}
      {assets === "loading" && <p className={styles.stageStatus} role="status">Preparing the sample…</p>}
      {assets === "failed" && <div className={styles.flatPoster}><SamplePoster entry={entry} /></div>}
    </div>
    <div className={styles.experienceAction}>
      {assets === "failed" ? <p role="status">The envelope is unavailable. You can still view the sample artwork.</p>
        : <Button type="button" variant={revealed ? "customer-secondary" : "customer-primary"} size="customer"
          className={styles.openButton} aria-controls={stageId} aria-disabled={playing || assets !== "ready"}
          onClick={openEnvelope}>
          {revealed ? <RotateCcw size={16} aria-hidden /> : <MailOpen size={16} aria-hidden />}
          {playing ? "Opening the envelope…" : revealed ? "Replay opening" : "Open the envelope"}
        </Button>}
    </div>
  </>;
}

function WebARDemonstration({ open }: { open: boolean }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (!open) video.current?.pause(); }, [open]);
  useEffect(() => {
    if (state !== "loading") return;
    const timeout = window.setTimeout(() => setState("failed"), 12000);
    return () => window.clearTimeout(timeout);
  }, [state, attempt]);
  return <div className={styles.webAR}>
    <div>
      <h3>See a memory appear.</h3>
      <p>In this demo, a phone camera scans an eligible MEMORA ring to reveal its Digital Memory.</p>
    </div>
    <div className={styles.videoFrame} data-load={state}>
      {state === "loading" && <p className={styles.mediaStatus} role="status">Loading the WebAR demo…</p>}
      {state === "failed" ? <div className={styles.mediaStatus}>
        <p role="status">The WebAR video couldn’t load.</p>
        <button type="button" className={styles.videoRetry} onClick={() => { setState("loading"); setAttempt((previous) => previous + 1); }}>Try again</button>
      </div> : <video key={attempt} ref={video} controls playsInline muted preload="metadata" aria-label="MEMORA WebAR demonstration"
        inert={state !== "ready"}
        src="/video/webar-demo.mp4" width={480} height={974}
        onLoadedMetadata={() => setState("ready")} onError={() => setState("failed")} />}
    </div>
  </div>;
}

export function MemoryDiscoveryDrawer({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<string>(views[0]);
  const [index, setIndex] = useState(0);
  const [openedSample, setOpenedSample] = useState<string>();
  const [galleryKind, setGalleryKind] = useState<"Posters" | "Envelopes">("Posters");
  const reduced = useSyncExternalStore(watchReducedMotion, () => window.matchMedia(reducedMotionQuery).matches, () => false);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const entry = entries[index];
  const envelope = envelopeFor(entry.id);
  const envelopeSamples = entries.filter((sample, sampleIndex) =>
    entries.findIndex((candidate) => envelopeFor(candidate.id).id === envelopeFor(sample.id).id) === sampleIndex);

  function openFrom(next: DiscoveryView, from: HTMLButtonElement) {
    trigger.current = from;
    changeView(next);
    setOpen(true);
    onOpenChange(true);
  }

  function changeView(next: string) {
    setView(next);
    scroller.current?.scrollTo({ top: 0 });
  }

  function changeTemplate(next: number) {
    const target = (next + entries.length) % entries.length;
    if (target !== index) setIndex(target);
  }

  return <Dialog open={open} onOpenChange={(next) => { setOpen(next); onOpenChange(next); }}>
    <div className={productStyles.memoryCards}>
      <article>
        <Image src={memoryKitThumbnail({ id: "sweet-ribbon", version: 1 })} width={64} height={84} alt="" unoptimized />
        <div><h4>Digital Memory</h4><p>A photo and message, kept with your ring.</p>
          <button type="button" className={productStyles.textAction} aria-haspopup="dialog"
            onClick={(event) => openFrom("Templates", event.currentTarget)}>Explore templates</button></div>
      </article>
      <article>
        <Image src="/showcase/memory-lens/promo-poster.webp" width={64} height={84} alt="" unoptimized />
        <div><h4>Web AR</h4><p>Scan an eligible ring to reveal its keepsake.</p>
          <button type="button" className={productStyles.textAction} aria-haspopup="dialog"
            onClick={(event) => openFrom("WebAR", event.currentTarget)}>See how it works</button></div>
      </article>
    </div>
    <DialogContent appearance="customer" className={styles.drawer} overlayClassName={styles.overlay} showCloseButton={false}
      onOpenAutoFocus={(event) => { event.preventDefault(); close.current?.focus({ preventScroll: true }); }}
      onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus({ preventScroll: true }); }}>
      <Tabs value={view} onValueChange={changeView} className={styles.tabs}>
        <header className={styles.header}>
          <DialogClose asChild><Button ref={close} type="button" variant="customer-icon" size="customer-icon" className={styles.close}
            aria-label="Close Digital Memory discovery"><X size={19} aria-hidden /></Button></DialogClose>
          <DialogTitle className={styles.title}>A little piece of forever.</DialogTitle>
          <DialogDescription className={styles.description}>Open a sample letter, browse the artwork or see a ring reveal its memory.</DialogDescription>
          <TabsList className={styles.tabList} data-view={view} aria-label="Digital Memory discovery">
            {views.map((value) => <TabsTrigger key={value} className={styles.tab} value={value}>{value}</TabsTrigger>)}
          </TabsList>
        </header>
        <div ref={scroller} className={styles.body} data-lenis-prevent>
          <TabsContent value="Experience" className={styles.panel}>
            {view === "Experience" && (reduced ?
              <div className={styles.stage} key={entry.id}><div className={styles.flatPoster}><SamplePoster entry={entry} /></div></div> :
              <EnvelopeOpening key={entry.id} entry={entry} revealed={openedSample === entry.id} onReveal={() => setOpenedSample(entry.id)} />)}
            <div className={styles.browse}>
              <Button size="customer-icon" variant="customer-icon" aria-label="Previous memory design" onClick={() => changeTemplate(index - 1)}><ArrowLeft size={17} aria-hidden /></Button>
              <div aria-live="polite"><strong lang={entry.lang}>{entry.name}</strong><small>Sample {index + 1} of {entries.length}</small></div>
              <Button size="customer-icon" variant="customer-icon" aria-label="Next memory design" onClick={() => changeTemplate(index + 1)}><ArrowRight size={17} aria-hidden /></Button>
            </div>
          </TabsContent>
          <TabsContent value="Templates" className={styles.panel}>
            {view === "Templates" && <>
              <div className={styles.templateKinds} role="group" aria-label="Template category">
                {(["Posters", "Envelopes"] as const).map((kind) => <button key={kind} type="button"
                  aria-pressed={galleryKind === kind} onClick={() => setGalleryKind(kind)}>{kind}</button>)}
              </div>
              <figure className={styles.templatePreview} data-envelope-preview={galleryKind === "Envelopes" || undefined}>
                {galleryKind === "Envelopes" ? <div className={styles.envelopePreview}><EnvelopeThumbnail entry={entry} eager /></div>
                  : <div className={styles.templatePaper} key={entry.id}
                  style={entry.image !== entry.kitThumbnail ? { backgroundImage: `url("${entry.kitThumbnail}")` } : undefined}>
                  <SamplePoster entry={entry} />
                </div>}
                <figcaption aria-live="polite"><strong lang={galleryKind === "Posters" ? entry.lang : undefined}>
                  {galleryKind === "Envelopes" ? envelope.name : entry.name}</strong>
                  {galleryKind === "Envelopes" ? <button type="button" className={styles.openSample} onClick={() => changeView("Experience")}>
                    Open this envelope <ArrowRight size={14} aria-hidden /></button> : <small>Sample artwork</small>}
                </figcaption>
              </figure>
              {galleryKind === "Envelopes" ? <ul className={styles.gallery} aria-label="Envelope styles">
                {envelopeSamples.map((sample) => <li key={sample.id}>
                  <button type="button" aria-pressed={envelopeFor(sample.id).id === envelope.id}
                    onClick={() => changeTemplate(entries.indexOf(sample))}>
                    <EnvelopeThumbnail entry={sample} /><span>{envelopeFor(sample.id).name}</span>
                  </button>
                </li>)}
              </ul> : <ul className={styles.gallery} aria-label="Memory Kit sample designs">
                {entries.map((sample, sampleIndex) => <li key={sample.id}>
                  <button type="button" aria-pressed={sampleIndex === index} onClick={() => changeTemplate(sampleIndex)}>
                    <Image src={sample.kitThumbnail} alt="" width={72} height={96} unoptimized
                      loading={sampleIndex < 6 || sampleIndex === index ? "eager" : "lazy"} />
                    <span lang={sample.lang}>{sample.name}</span>
                  </button>
                </li>)}
              </ul>}
            </>}
          </TabsContent>
          <TabsContent value="WebAR" className={styles.panel}>
            {view === "WebAR" && <WebARDemonstration open={open} />}
          </TabsContent>
        </div>
        <footer className={styles.footer}>
          <p>For eligible orders, create your own Memory from your order after your first deposit.</p>
          <DialogClose asChild><Button type="button" size="customer" variant="customer-secondary">Back to ring</Button></DialogClose>
        </footer>
      </Tabs>
    </DialogContent>
  </Dialog>;
}

function EnvelopeThumbnail({ entry, eager }: { entry: MemoryArchiveEntry; eager?: boolean }) {
  const envelope = envelopeFor(entry.id);
  const { x, y, width, height } = envelope.body;
  const margin = 58;
  const cropWidth = width + margin * 2;
  const cropHeight = height + margin * 2;
  return <span className={styles.envelopeThumbnail} aria-hidden>
    <span className={styles.envelopeCrop} style={{ aspectRatio: cropWidth / cropHeight }}>
      <span className={styles.envelopeLayers} style={{
        width: `${envelopeArtboard.width / cropWidth * 100}%`,
        height: `${envelopeArtboard.height / cropHeight * 100}%`,
        left: `${(margin - x) / cropWidth * 100}%`,
        top: `${(margin - y) / cropHeight * 100}%`,
      }}>
    {[envelope.front, envelope.flapOuter, envelope.seal].map((src) =>
      <Image key={src} src={src} alt="" fill unoptimized loading={eager ? "eager" : "lazy"} sizes="(max-width: 640px) 80vw, 440px" />)}
      </span>
    </span>
  </span>;
}

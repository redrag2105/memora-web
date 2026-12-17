"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight, Images, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { reducedMotionQuery } from "@/lib/motion";
import { createDrawerMemoryOpening } from "@/components/showcase/digital-memory/digital-memory-motion";
import { EnvelopeScene } from "@/components/showcase/digital-memory/envelope-scene";
import { envelopeFor, prepareEnvelope } from "@/components/showcase/digital-memory/envelope-registry";
import { memoryArchiveEntries, type MemoryArchiveEntry } from "@/components/showcase/memory-archive-data";
import styles from "./memory-discovery-drawer.module.css";

const views = ["Experience", "Templates", "WebAR"] as const;
const entries = memoryArchiveEntries;

function watchReducedMotion(update: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

function SamplePoster({ entry, className }: { entry: MemoryArchiveEntry; className: string }) {
  const [fallback, setFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = fallback ? entry.kitThumbnail : entry.image;
  return failed ? <p className={styles.posterError} role="status">This sample artwork is temporarily unavailable.</p>
    : <Image src={src} alt={`${entry.name} sample poster`} lang={entry.lang} fill unoptimized sizes="(min-width: 640px) 280px, 70vw"
      className={className} onError={() => src === entry.kitThumbnail ? setFailed(true) : setFallback(true)} />;
}

function MemoryExperience({ entry, revealed, reduced, onReveal }: {
  entry: MemoryArchiveEntry; revealed: boolean; reduced: boolean; onReveal: () => void;
}) {
  const envelope = envelopeFor(entry.id);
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
    motion.renderAt(revealed || reduced ? motion.to : motion.from);
    return () => {
      playback.current?.kill();
      motion.dispose();
      opening.current = undefined;
    };
  }, { scope: stage, dependencies: [assets, reduced], revertOnUpdate: true });

  const openEnvelope = contextSafe(() => {
    const motion = opening.current;
    if (!motion || reduced || playback.current?.isActive()) return;
    if (revealed) motion.renderAt(motion.from);
    setPlaying(true);
    playback.current = gsap.to(motion.score, {
      progress: motion.to, duration: .92, ease: "none",
      onComplete: () => { setPlaying(false); onReveal(); },
    });
  });

  return <>
    <div ref={stage} className={styles.stage} data-discovery-stage data-assets={assets} aria-busy={assets === "loading"}>
      {assets === "ready" && <EnvelopeScene initial={false} envelope={envelope} onUnavailable={() => { setPlaying(false); setAssets("failed"); }}>
        <div className={styles.pocket} aria-hidden={(!revealed || playing) && !reduced}>
          <div className={styles.print}><SamplePoster entry={entry} className={styles.posterImage} /></div>
        </div>
      </EnvelopeScene>}
      {assets === "loading" && <p className={styles.stageStatus} role="status">Preparing the sample…</p>}
      {assets === "failed" && <div className={styles.flatPoster}><SamplePoster entry={entry} className={styles.posterImage} /></div>}
    </div>
    <div className={styles.experienceAction}>
      {assets === "failed" ? <p role="status">The envelope is unavailable. You can still view the sample artwork.</p>
        : reduced ? <p>Sample artwork</p> : <Button type="button" variant={revealed ? "customer-secondary" : "customer-primary"} size="customer"
          className={styles.openButton} aria-disabled={playing || assets !== "ready"}
          onClick={openEnvelope}>
          {revealed && <RotateCcw size={15} aria-hidden />}
          {playing ? "Opening the envelope…" : revealed ? "Replay opening" : "Open the envelope"}
        </Button>}
    </div>
  </>;
}

function WebARDemonstration() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  useEffect(() => {
    if (state !== "loading") return;
    const timeout = window.setTimeout(() => setState("failed"), 12000);
    return () => window.clearTimeout(timeout);
  }, [state, attempt]);
  return <div className={styles.webAR}>
    <div>
      <h3>See a memory appear.</h3>
      <p>Watch how scanning a MEMORA ring brings its Digital Memory into view through a phone camera.</p>
    </div>
    <div className={styles.videoFrame}>
      {state === "loading" && <p role="status">Loading the WebAR demo…</p>}
      {state === "failed" ? <div role="status">
        <p>The WebAR video couldn’t load.</p>
        <button type="button" className={styles.videoRetry} onClick={() => { setState("loading"); setAttempt((previous) => previous + 1); }}>Try again</button>
      </div> : <video key={attempt} controls playsInline muted preload="metadata" aria-label="MEMORA WebAR demonstration"
        src="/video/webar-demo.mp4" width={480} height={974}
        onLoadedMetadata={() => setState("ready")} onError={() => setState("failed")} />}
    </div>
  </div>;
}

export function MemoryDiscoveryDrawer({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<string>(views[0]);
  const [index, setIndex] = useState(0);
  const [openedSample, setOpenedSample] = useState(false);
  const reduced = useSyncExternalStore(watchReducedMotion, () => window.matchMedia(reducedMotionQuery).matches, () => false);
  const close = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const entry = entries[index];

  function changeView(next: string) {
    setView(next);
    scroller.current?.scrollTo({ top: 0 });
  }

  function changeTemplate(next: number) {
    const target = (next + entries.length) % entries.length;
    if (target !== index) setIndex(target);
  }

  return <Dialog open={open} onOpenChange={(next) => { setOpen(next); onOpenChange(next); }}>
    <DialogTrigger asChild>
      <button type="button" className={styles.launch}><Images size={16} aria-hidden /> Explore Memory Designs</button>
    </DialogTrigger>
    <DialogContent appearance="customer" className={styles.drawer} overlayClassName={styles.overlay} showCloseButton={false}
      onOpenAutoFocus={(event) => { event.preventDefault(); close.current?.focus({ preventScroll: true }); }}>
      <Tabs value={view} onValueChange={changeView} className={styles.tabs}>
        <header className={styles.header}>
          <DialogClose asChild><Button ref={close} type="button" variant="customer-icon" size="customer-icon" className={styles.close}
            aria-label="Close Digital Memory discovery"><X size={19} aria-hidden /></Button></DialogClose>
          <DialogTitle className={styles.title}>A little piece of forever.</DialogTitle>
          <DialogDescription className={styles.description}>Explore Digital Memory through sample artwork and a WebAR demo.</DialogDescription>
          <TabsList className={styles.tabList} aria-label="Digital Memory discovery">
            {views.map((value) => <TabsTrigger key={value} className={styles.tab} value={value}>{value}</TabsTrigger>)}
          </TabsList>
        </header>
        <div ref={scroller} className={styles.body} data-lenis-prevent>
          <TabsContent value="Experience" className={styles.panel}>
            {open && view === "Experience" && <MemoryExperience key={`${entry.id}:${reduced}`} entry={entry} revealed={openedSample} reduced={reduced}
              onReveal={() => setOpenedSample(true)} />}
            <div className={styles.browse}>
              <Button size="customer-icon" variant="customer-icon" aria-label="Previous memory design" onClick={() => changeTemplate(index - 1)}><ArrowLeft size={17} aria-hidden /></Button>
              <div aria-live="polite"><strong lang={entry.lang}>{entry.name}</strong><small>Sample {index + 1} of {entries.length}</small></div>
              <Button size="customer-icon" variant="customer-icon" aria-label="Next memory design" onClick={() => changeTemplate(index + 1)}><ArrowRight size={17} aria-hidden /></Button>
            </div>
          </TabsContent>
          <TabsContent value="Templates" className={styles.panel}>
            {open && view === "Templates" && <>
              <figure className={styles.templatePreview}>
                <div className={styles.templatePaper} key={entry.id}><SamplePoster entry={entry} className={styles.posterImage} /></div>
                <figcaption><strong lang={entry.lang}>{entry.name}</strong><small>Sample artwork</small></figcaption>
              </figure>
              <ul className={styles.gallery} aria-label="Memory Kit sample designs">
                {entries.map((sample, sampleIndex) => <li key={sample.id}>
                  <button type="button" aria-pressed={sampleIndex === index} onClick={() => changeTemplate(sampleIndex)}>
                    <Image src={sample.kitThumbnail} alt="" width={72} height={96} unoptimized loading="lazy" />
                    <span lang={sample.lang}>{sample.name}</span>
                  </button>
                </li>)}
              </ul>
            </>}
          </TabsContent>
          <TabsContent value="WebAR" className={styles.panel}>
            {open && view === "WebAR" && <WebARDemonstration />}
          </TabsContent>
        </div>
        <footer className={styles.footer}>
          <p>Personalize your own Memory from Order Detail after your deposit, when eligible.</p>
          <DialogClose asChild><Button type="button" size="customer" variant="customer-secondary">Back to ring</Button></DialogClose>
        </footer>
      </Tabs>
    </DialogContent>
  </Dialog>;
}

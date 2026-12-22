"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Minus, Plus, RotateCcw, Undo2 } from "lucide-react";
import { Ray, Vector3 } from "three";
import { Button } from "@/components/ui/button";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { CustomGemstoneLayer } from "@/components/3d/custom-gemstone-layer";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import { fixtureBodyName, geometryFixtures, type GeometryFixture } from "@/lib/design-geometry/fixture-models";
import { placementLimit, readPlacements, serializePlacements, type CustomPlacement, type PlacementBlock, type PlacementWarning, type StoneAppearance } from "@/lib/design-geometry/custom-placement";
import { planPlacement, revalidatePlacements, type PlacementPlan } from "@/lib/design-geometry/placement-operations";
import { reanchorPlacement, type RingSurface } from "@/lib/design-geometry/ring-surface";

const StudioRingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const bodyNodes = [fixtureBodyName] as const;
const revisionFor = (shape: GeometryFixture) => ({
  designId: "memora-dev-geometry", revisionId: geometryFixtures[shape].revisionId, assetId: geometryFixtures[shape].assetId,
});
const revisions = { band: revisionFor("band"), sculptural: revisionFor("sculptural") };
const stones = [
  { label: "Round ruby", color: "#aa194d", cut: "round", dimensions: { unit: "normalized", width: .084, length: .084, depth: .05 }, provenance: { kind: "fixture" } },
  { label: "Oval sapphire", color: "#2364bc", cut: "oval", dimensions: { unit: "normalized", width: .068, length: .10, depth: .045 }, provenance: { kind: "fixture" } },
  { label: "Square champagne", color: "#d6ac6a", cut: "square", dimensions: { unit: "normalized", width: .085, length: .085, depth: .055 }, provenance: { kind: "fixture" } },
] as const satisfies readonly StoneAppearance[];
const metals = [{ name: "Yellow gold", color: "#d9ae5e" }, { name: "White gold", color: "#d5dde0" }, { name: "Rose gold", color: "#e0a18c" }] as const;
const warnings: Record<PlacementWarning, string> = {
  UNCERTAIN_SCALE: "Physical scale unavailable", UNCERTAIN_FIT: "Fit needs review", CURVED_SURFACE: "Curved surface",
  THIN_ESTIMATED_WALL: "Estimated thin wall", LIMITED_FOOTPRINT: "Limited setting footprint",
};
const blocks: Record<PlacementBlock, string> = {
  RAY_MISS: "Choose a visible part of the ring.",
  BODY_UNAVAILABLE: "The ring surface is unavailable. Try another fixture.",
  INVALID_INPUT: "This preview configuration is invalid.",
  REVISION_MISMATCH: "This placement belongs to another revision.",
  SCALE_UNAVAILABLE: "A calibrated model is required for millimetre dimensions.",
  OVERLAP: "This preview overlaps another stone.",
  PROTECTED_ENGRAVING: "This placement intersects a protected engraving area.",
  PROHIBITED_SURFACE: "The surface or preview dimensions are outside this fixture’s limits.",
  PLACEMENT_LIMIT: `This revision can contain up to ${placementLimit} stones.`,
  SETTING_UNAVAILABLE: "This setting is unavailable for preview.",
  SYMMETRY_UNAVAILABLE: "The opposite surface could not be validated. Try a placement away from the center line.",
};
const controls = [
  ["left", "Rotate left", ArrowLeft], ["right", "Rotate right", ArrowRight],
  ["up", "Rotate up", ArrowUp], ["down", "Rotate down", ArrowDown],
  ["in", "Zoom in", Plus], ["out", "Zoom out", Minus], ["reset", "Reset view", RotateCcw],
] as const;
const choice = "min-h-11 rounded-lg border border-ring-primary/15 px-3 text-sm font-semibold hover:border-ring-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary aria-pressed:border-ring-primary aria-pressed:bg-ring-primary aria-pressed:text-white";
const initialNotice = "Hover to preview. Click or tap to place. Drag to rotate.";

export function GeometryFixtureWorkspace() {
  const [shape, setShape] = useState<GeometryFixture>("band");
  return <main className="min-h-dvh bg-(--luminous-porcelain) text-(--luminous-ocean)">
    <div className="mx-auto max-w-7xl px-4 pt-7 pb-10 sm:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold text-(--luminous-muted)">Development only</p>
          <h1 className="font-serif text-4xl font-medium sm:text-5xl">Gemstone placement</h1>
          <p className="mt-2 text-sm text-(--luminous-muted)">Illustrative geometry fixture. Each placement requires technical review.</p>
        </div>
        <div role="group" aria-label="Model revision" className="flex flex-wrap gap-2">
          {(Object.keys(geometryFixtures) as GeometryFixture[]).map((key) => <button key={key} type="button" className={choice}
            aria-pressed={key === shape} onClick={() => setShape(key)}>{geometryFixtures[key].label}</button>)}
        </div>
      </header>
      <FixtureEditor key={shape} shape={shape} />
    </div>
  </main>;
}

function FixtureEditor({ shape }: { shape: GeometryFixture }) {
  const revision = revisions[shape];
  const storageKey = `memora:geometry-fixture:v1:${revision.assetId}`;
  const surfaceRef = useRef<RingSurface>(undefined);
  const [placements, setPlacements] = useState<CustomPlacement[]>([]);
  const [history, setHistory] = useState<CustomPlacement[][]>([]);
  const [stone, setStone] = useState<StoneAppearance>(stones[0]);
  const [setting, setSetting] = useState<CustomPlacement["setting"]>("rim");
  const [metal, setMetal] = useState<(typeof metals)[number]>(metals[0]);
  const [snap, setSnap] = useState(true);
  const [symmetric, setSymmetric] = useState(false);
  const [moving, setMoving] = useState<string>();
  const [command, setCommand] = useState<StudioViewCommand>();
  const [sample, setSample] = useState<{ ray: Ray }>();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState("Preparing the ring surface…");
  const modelUrl = `/qa/geometry/model/${shape}`;

  function load(surface: RingSurface) {
    const first = !surfaceRef.current;
    surfaceRef.current = surface;
    setReady(surface.status === "ready");
    if (surface.status !== "ready") { setNotice(blocks.BODY_UNAVAILABLE); return; }
    if (!first) return;
    try {
      const raw = localStorage.getItem(storageKey);
      const stored = raw && readPlacements(raw, revision);
      if (!raw) { setNotice(initialNotice); return; }
      if (!stored) { setNotice("The saved fixture did not match this revision."); return; }
      const restored = revalidatePlacements(surface, stored);
      setPlacements(restored);
      setNotice(restored.length !== stored.length ? "Only anchors verified on this revision were restored." : `Restored ${restored.length} placements.`);
    } catch { setNotice("This browser did not allow local storage. You can still explore the fixture."); }
  }

  function persist(next: CustomPlacement[], message: string) {
    setPlacements(next);
    try { localStorage.setItem(storageKey, serializePlacements(revision, next)); setNotice(message); }
    catch { setNotice(`${message} Changes are available in this tab only.`); }
  }

  function change(next: CustomPlacement[], message: string) {
    setHistory((current) => [...current.slice(-19), placements]);
    setMoving(undefined);
    persist(next, message);
  }

  function commit(plan: PlacementPlan) {
    if (plan.status === "blocked") { setNotice(blocks[plan.reason]); return; }
    change([...placements.filter(({ id }) => !plan.replaced.includes(id)), ...plan.additions],
      moving ? "Placement moved." : plan.additions.length > 1 ? "Symmetric pair placed." : "Stone placed.");
  }

  function undo() {
    const last = history.at(-1);
    if (!last) return;
    setHistory(history.slice(0, -1));
    setMoving(undefined);
    persist(last, "Last change undone.");
  }

  const active = placements.find(({ id }) => id === moving);
  return <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(19rem,1fr)]">
    <section aria-label="Ring preview" className="min-w-0">
      <div data-geometry-viewer className="relative aspect-[5/4] min-h-56 overflow-hidden rounded-2xl border border-ring-primary/12 bg-[radial-gradient(ellipse_at_52%_35%,#fffef9,#f2ede2_68%,#e7dfd0)] sm:max-h-[35rem]">
        <RingCanvasErrorBoundary resetKey={modelUrl} onError={() => setFailed(true)}
          fallback={<div role="status" className="grid h-full place-items-center px-3 text-center">The fixture could not be loaded. Try the other revision.</div>}>
          <StudioRingCanvas modelUrl={modelUrl} metalColor={metal.color} autoRotate={false} pageScroll atelierLighting command={command}
            onReady={() => {}} onUnavailable={() => setFailed(true)} renderSurfaceLayer={(model) =>
              <CustomGemstoneLayer model={model} intent={{ revision, stone, setting, moving, snap, symmetric }} placements={placements} bodyNodes={bodyNodes}
                sample={sample} onSurface={load} onCommit={commit} />} />
        </RingCanvasErrorBoundary>
      </div>
      <div role="group" aria-label="3D view controls" className="mt-2 flex flex-wrap gap-1.5">
        {controls.map(([action, label, Icon]) => <button key={action} type="button" aria-label={label} title={label} className={`${choice} grid min-w-11 place-items-center px-0`}
          onClick={() => setCommand({ action })}><Icon size={16} aria-hidden /></button>)}
      </div>
      <p role="status" className="mt-3 min-h-10 text-sm text-(--luminous-muted)">{failed ? "The 3D viewer is unavailable." : notice}</p>
    </section>
    <section aria-label="Placement controls" className="grid min-w-0 content-start gap-4">
      <fieldset><legend className="mb-2 text-sm font-semibold">Fixture gemstone</legend>
        <div className="flex flex-wrap gap-2">{stones.map((item) => <button key={item.label} type="button" className={choice} aria-pressed={stone.label === item.label}
          onClick={() => setStone(item)}>{item.label}</button>)}</div>
      </fieldset>
      <fieldset><legend className="mb-2 text-sm font-semibold">Metal preview</legend>
        <div className="flex flex-wrap gap-2">{metals.map((item) => <button key={item.name} type="button" className={choice} aria-pressed={metal === item}
          onClick={() => setMetal(item)}>{item.name}</button>)}</div>
      </fieldset>
      <fieldset><legend className="mb-2 text-sm font-semibold">Illustrative setting</legend>
        <div className="flex flex-wrap gap-2">{(["rim", "prongs"] as const).map((item) => <button key={item} type="button" className={choice}
          aria-pressed={item === setting} onClick={() => setSetting(item)}>{item === "rim" ? "Rim" : "Prongs"}</button>)}</div>
      </fieldset>
      <div className="grid gap-0.5 border-y border-ring-primary/12 py-2">
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={snap} onChange={(event) => setSnap(event.target.checked)} /> Snap near center line</label>
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={symmetric} onChange={(event) => setSymmetric(event.target.checked)} /> Place symmetric pair</label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="sculptural-studio" size="customer" disabled={!ready || failed} onClick={() =>
          setSample({ ray: new Ray(new Vector3(0, 1, symmetric || active?.pairedWith ? .065 : 0), new Vector3(0, -1, 0)) })}>{active ? "Move to crown" : "Place on crown"}</Button>
        <Button type="button" variant="customer-secondary" size="customer" disabled={!history.length} onClick={undo}><Undo2 size={15} aria-hidden />Undo</Button>
        <Button type="button" variant="customer-secondary" size="customer" disabled={!placements.length} onClick={() => change([], "All placements cleared.")}>Clear</Button>
        {active && <Button type="button" variant="customer-secondary" size="customer" onClick={() => {
          const surface = surfaceRef.current;
          if (!surface) return;
          commit(planPlacement(surface, reanchorPlacement(surface, active), {
            revision, stone, setting, moving: active.id, snap: false, symmetric,
          }, placements, true));
        }}>Apply changes in place</Button>}
      </div>
      <div>
        <h2 className="text-base font-semibold">Placements <span className="text-(--luminous-muted)">({placements.length})</span></h2>
        {active && <p className="mt-1 text-sm text-(--luminous-muted)">Choose a new spot for {active.stone.label.toLowerCase()}{active.pairedWith ? " and its paired stone" : ""}.</p>}
        <ul className="mt-2 divide-y divide-ring-primary/12">
          {placements.map((placement, index) => <li key={placement.id} className="grid gap-1 py-2">
            <p className="text-sm font-semibold">{placement.stone.label} {index + 1}{placement.pairedWith ? " · Paired" : ""}</p>
            <p className="text-xs text-(--luminous-muted)">{placement.warnings.length ? placement.warnings.map((warning) => warnings[warning]).join(" · ") : "Geometric preview ready"}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={choice} aria-pressed={placement.id === moving} onClick={() => {
                const next = placement.id === moving ? undefined : placement.id;
                setMoving(next);
                if (next) { setStone(placement.stone); setSetting(placement.setting); }
              }}>{placement.id === moving ? "Cancel move" : "Move"}</button>
              <button type="button" className={choice} onClick={() => change(placements.filter(({ id }) =>
                id !== placement.id && id !== placement.pairedWith), placement.pairedWith ? "Pair removed." : "Stone removed.")}>{placement.pairedWith ? "Remove pair" : "Remove"}</button>
            </div>
          </li>)}
        </ul>
      </div>
    </section>
  </div>;
}

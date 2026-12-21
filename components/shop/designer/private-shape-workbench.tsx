"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useMemo, useState } from "react";
import { Ray, Vector3 } from "three";
import { ArrowLeft, ArrowRight, Minus, Plus, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { CustomGemstoneLayer } from "@/components/3d/custom-gemstone-layer";
import type { StudioViewCommand } from "@/components/collection/public-ring-canvas";
import { memoraSizeMeasurements } from "@/lib/catalog/memora-size-measurements";
import { shapeGeometry, type ShapeArtifact, type ShapeAttempt, type ShapeConfiguration } from "@/lib/catalog/original-shape-session";
import { fixtureBodyName, geometryFixtures } from "@/lib/design-geometry/fixture-models";
import { revalidatePlacements, type PlacementPlan } from "@/lib/design-geometry/placement-operations";
import type { RingSurface } from "@/lib/design-geometry/ring-surface";
import type { StoneAppearance } from "@/lib/design-geometry/custom-placement";
import styles from "./ivory-creation.module.css";

const StudioRingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const bodyNodes = [fixtureBodyName];
const noOp = () => {};
const metals = {
  yellow: { name: "Yellow gold", color: "#d9ae5e" },
  white: { name: "White gold", color: "#d5dde0" },
  rose: { name: "Rose gold", color: "#e0a18c" },
} as const;
const stones = [
  ["Emerald green", "#12896b", "square"],
  ["Ruby red", "#aa194d", "round"],
  ["Sapphire blue", "#2364bc", "oval"],
] as const;
const engraving = { NONE: "No engraving", TEXT: "Text", FINGERPRINT: "Fingerprint", SOUNDWAVE: "SoundWave" } as const;
const toolNames = ["Material", "Gemstones", "Size", "Engraving"] as const;
type Tool = typeof toolNames[number];
const controls = [
  ["left", "Rotate left", ArrowLeft], ["right", "Rotate right", ArrowRight],
  ["in", "Zoom in", Plus], ["out", "Zoom out", Minus], ["reset", "Reset view", RotateCcw],
] as const;
const sizes = Object.keys(memoraSizeMeasurements);
const choice = "min-h-11 rounded-lg border border-ring-primary/16 px-3 text-sm font-semibold hover:border-ring-primary/50 aria-pressed:border-ring-primary aria-pressed:bg-ring-primary aria-pressed:text-white";
const input = "min-h-11 rounded-lg border border-ring-primary/20 bg-white px-3 text-base";

export function AtelierArtifactImage({ artifact, label }: { artifact: ShapeArtifact; label: string }) {
  if (artifact.kind !== "reference-image" && artifact.kind !== "concept-image") return null;
  return <figure className={styles.artifact}>
    <Image src={artifact.src} width={840} height={840} alt={label} unoptimized />
    <figcaption>{artifact.kind === "reference-image" ? "Private reference image" : "Illustrative concept image"} · {label}</figcaption>
  </figure>;
}

export function SculpturalWorkbench({ entry, mode, configuration, update, footer, initialSize, initialMetal }: {
  entry: ShapeAttempt; mode: "choose" | "configure" | "review" | "compare";
  configuration: ShapeConfiguration; update: (configuration: ShapeConfiguration) => void;
  footer?: React.ReactNode; initialSize?: string; initialMetal?: string;
}) {
  const [tool, setTool] = useState<Tool | undefined>("Material");
  const [placementMode, setPlacementMode] = useState(false);
  const [stoneIndex, setStoneIndex] = useState(0);
  const [symmetry, setSymmetry] = useState(false);
  const [setting, setSetting] = useState<"rim" | "prongs">("rim");
  const [moving, setMoving] = useState<string>();
  const [surface, setSurface] = useState<RingSurface>();
  const [failedFor, setFailedFor] = useState<string>();
  const [notice, setNotice] = useState("");
  const [command, setCommand] = useState<StudioViewCommand>();
  const [sample, setSample] = useState<{ ray: Ray }>();
  const revision = useMemo(() => shapeGeometry(entry), [entry]);
  const fixture = entry.artifact?.fixture;
  const preferredMetal = (Object.keys(metals) as (keyof typeof metals)[]).find((key) => metals[key].name.toLowerCase() === initialMetal?.toLowerCase());
  const metal = configuration.metal ?? (mode === "configure" || mode === "review" ? preferredMetal : undefined);
  const size = configuration.size ?? initialSize ?? "";
  const metalColor = metal ? metals[metal].color : "#d5dde0";
  const [label, color, cut] = stones[stoneIndex];
  const stone: StoneAppearance = { label, color, cut, provenance: { kind: "fixture" },
    dimensions: { unit: "normalized", length: .092, width: .077, depth: .048 } };
  const activePlacement = mode === "configure" && tool === "Gemstones" && placementMode;
  const movingPlacement = configuration.placements.find(({ id }) => id === moving);
  // Keep raw placements. A failed revalidation changes the visible set only.
  const validated = useMemo(() => {
    void size;
    return surface?.status === "ready" && surface.revision.revisionId === revision.revisionId
      ? revalidatePlacements(surface, configuration.placements) : [];
  }, [configuration.placements, revision.revisionId, size, surface]);
  const unresolved = configuration.placements.length - validated.length;
  const usable = surface?.status === "ready" && surface.revision.revisionId === entry.id;

  function commit(plan: PlacementPlan) {
    if (plan.status === "blocked") {
      setNotice(plan.reason === "RAY_MISS" ? "Tap a visible part of the ring." :
        plan.reason === "OVERLAP" ? "The stones would overlap." :
          plan.reason === "SYMMETRY_UNAVAILABLE" ? "The corresponding surface could not be verified." : "Placement needs a different surface or configuration.");
      return;
    }
    update({ ...configuration, placements: [
      ...configuration.placements.filter(({ id }) => !plan.replaced.includes(id)), ...plan.additions,
    ] });
    setMoving(undefined);
    setNotice(plan.additions.length === 2 ? "Pair saved for this revision." : "Placement saved for this revision.");
  }
  if (process.env.NODE_ENV !== "development" || !fixture) return <p role="status">Shape preview unavailable.</p>;
  return <section className={styles.bench} aria-label="Sculptural Workbench">
    <div className="min-w-0">
      <div className={styles.stage} data-private-atelier-canvas>
        <RingCanvasErrorBoundary resetKey={entry.id} onError={() => setFailedFor(entry.id)} fallback={<p className="grid h-full place-items-center">This shape could not be displayed.</p>}>
          <StudioRingCanvas modelUrl={`/qa/geometry/model/${fixture}`} metalColor={metalColor} command={command}
            autoRotate={false} onReady={noOp} onUnavailable={() => setFailedFor(entry.id)} pageScroll atelierLighting
            renderSurfaceLayer={(model) => <CustomGemstoneLayer key={entry.id} model={model} intent={{
              revision, stone, setting, moving, snap: !symmetry, symmetric: symmetry,
            }} bodyNodes={bodyNodes} enabled={activePlacement} metalColor={metalColor} sample={sample}
              placements={validated} placementRecords={configuration.placements} onSurface={setSurface} onCommit={commit} />} />
        </RingCanvasErrorBoundary>
      </div>
      <div role="group" aria-label="Shape camera controls" className="mt-2 flex flex-wrap gap-1.5">
        {controls.map(([action, name, Icon]) => <button key={action} type="button" aria-label={name} title={name}
          className={`${choice} grid min-w-11 place-items-center px-0`} onClick={() => setCommand({ action })}><Icon size={16} aria-hidden /></button>)}
      </div>
      <p className="mt-3 text-xs text-(--luminous-muted)">Development GLB fixture · {geometryFixtures[fixture].label} · {entry.id.slice(0, 8)}</p>
      <p className="mt-1 text-xs text-(--luminous-muted)">On Hand and On Model require compatible fitting calibration.</p>
      {failedFor === entry.id && <p role="status" className="mt-2 text-sm">The 3D preview is unavailable on this device.</p>}
    </div>
    <aside className={styles.toolPanel}>
      {mode === "configure" && <>
        <nav aria-label="Configuration tools" className="flex flex-wrap gap-1.5">
          {toolNames.map((name) => <button key={name} type="button" className={choice} aria-pressed={name === tool} onClick={() => {
            setTool(tool === name ? undefined : name); setPlacementMode(false); setMoving(undefined); setSample(undefined); setNotice("");
          }}>{name}</button>)}
        </nav>
        {tool && <section key={tool} aria-label={`${tool} settings`} className={styles.toolBody}>
          <h2 data-atelier-editorial>{tool === "Size" ? "Ring size" : tool}</h2>
          {tool === "Material" && <>
            <p>Choose a metal appearance for the preview. Catalog compatibility for this shape needs review.</p>
            <div className="flex flex-wrap gap-2">{(Object.keys(metals) as (keyof typeof metals)[]).map((key) =>
              <button key={key} type="button" className={choice} aria-pressed={key === metal} onClick={() => update({ ...configuration, metal: key })}>{metals[key].name}</button>)}</div>
          </>}
          {tool === "Gemstones" && <>
            <p>Stones and settings are illustrative. Choose a stone, then use placement mode to tap a surface.</p>
            <div className="flex flex-wrap gap-2">{stones.map(([name], index) => <button key={name} type="button" className={choice}
              aria-pressed={index === stoneIndex} onClick={() => { setStoneIndex(index); setSample(undefined); }}>{name}</button>)}</div>
            <label className="flex min-h-11 items-center gap-2">Setting <select className={input} value={setting} onChange={(event) => setSetting(event.target.value === "prongs" ? "prongs" : "rim")}>
              <option value="rim">Rim</option><option value="prongs">Prongs</option>
            </select></label>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={symmetry} onChange={(event) => setSymmetry(event.target.checked)} /> Symmetric pair</label>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant={activePlacement ? "customer-secondary" : "sculptural-studio"} size="customer" disabled={!usable}
                onClick={() => { setPlacementMode(!placementMode); setSample(undefined); setMoving(undefined); }}>{activePlacement ? "Exit placement" : "Place a stone"}</Button>
              {activePlacement && <Button type="button" variant="customer-secondary" size="customer" onClick={() =>
                setSample({ ray: new Ray(new Vector3(0, 1, symmetry || movingPlacement?.pairedWith ? .065 : .025), new Vector3(0, -1, 0)) })}>Place on crown</Button>}
            </div>
            <p role="status">{notice || (activePlacement ? "Placement active. Drag to orbit. Tap to place." : `${validated.length} visible placements`)}</p>
            {configuration.placements.length > 0 && <ul className="grid gap-2">{configuration.placements.map((entry, index) => {
              const restored = validated.some(({ id }) => id === entry.id);
              return <li key={entry.id} className="flex flex-wrap items-center gap-x-2 border-t border-ring-primary/12 pt-1">
                <span className="mr-auto">{entry.stone.label} {index + 1}{!restored && " · Needs review"}</span>
                <button type="button" className={styles.link} disabled={!usable} onClick={() => {
                  const index = stones.findIndex(([label]) => label === entry.stone.label);
                  if (index >= 0) setStoneIndex(index);
                  setSetting(entry.setting); setSymmetry(Boolean(entry.pairedWith)); setSample(undefined);
                  setMoving(entry.id); setPlacementMode(true); setNotice("Tap a new surface for this placement.");
                }}>Move</button>
                <button type="button" className={styles.link} onClick={() => {
                  setMoving(undefined);
                  update({ ...configuration, placements: configuration.placements.filter(({ id }) => id !== entry.id && id !== entry.pairedWith) });
                }}>{entry.pairedWith ? "Remove pair" : "Remove"}</button>
              </li>;
            })}</ul>}
          </>}
          {tool === "Size" && <>
            <label className="grid gap-2">MEMORA size guide
              <select className={input} value={sizes.includes(size) ? size : ""} onChange={(event) => update({ ...configuration, size: event.target.value })}>
                <option value="">Choose later</option>{sizes.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <p>Size is a saved preference. Availability, model scale and physical fit require verification.</p>
          </>}
          {tool === "Engraving" && <>
            <p>Save your intention. Artwork placement and protected inputs require compatible geometry and existing approved workflows.</p>
            <div className="flex flex-wrap gap-2">{(Object.keys(engraving) as (keyof typeof engraving)[]).map((key) =>
              <button key={key} type="button" className={choice} aria-pressed={key === configuration.engraving}
                onClick={() => update({ ...configuration, engraving: key })}>{engraving[key]}</button>)}</div>
          </>}
        </section>}
        {unresolved > 0 && <p role="status" className="text-sm">{unresolved} saved placements need review. Their records are kept for this revision.</p>}
      </>}
      {mode === "review" && <section aria-label="Design summary" className={styles.toolBody}>
        <h2 data-atelier-editorial>Design summary</h2>
        <dl className="grid gap-3">
          <div><dt>Shape</dt><dd>{geometryFixtures[fixture].label}</dd></div>
          <div><dt>Metal</dt><dd>{configuration.metal ? metals[configuration.metal].name : initialMetal || "Open decision"}</dd></div>
          <div><dt>Gemstones</dt><dd>{configuration.placements.length ? configuration.placements.map((item) => item.stone.label).join(", ") : "No placements saved"}</dd></div>
          <div><dt>Ring size</dt><dd>{size || "Open decision"}</dd></div>
          <div><dt>Engraving</dt><dd>{configuration.engraving ? engraving[configuration.engraving] : "Open decision"}</dd></div>
        </dl>
        {unresolved > 0 && <p>{unresolved} placements need review.</p>}
        <p>Physical scale, gemstone fit and manufacturing details require Jeweler assessment.</p>
      </section>}
      {footer}
    </aside>
  </section>;
}

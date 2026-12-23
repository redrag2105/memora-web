"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect, useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import { BoxHelper, Group, Mesh, MeshNormalMaterial, MeshStandardMaterial, Vector3 } from "three";
import { PreviewZoomControls } from "@/components/ui/preview-tools";
import { fixtureBodyName, geometryFixtures, type GeometryFixture } from "@/lib/design-geometry/fixture-models";
import { buildRingSurface } from "@/lib/design-geometry/ring-surface";
import { artisanMaterialLook } from "@/lib/catalog/artisan-options";
import type { StudioLightPreset, StudioViewCommand } from "@/components/collection/public-ring-canvas";
import { RingCanvasErrorBoundary } from "@/components/showcase/ring-canvas-error-boundary";
import { studioSelection } from "./editorial/studio-controls";

const RingCanvas = dynamic(() => import("@/components/collection/public-ring-canvas").then(({ StudioRingCanvas }) => StudioRingCanvas), { ssr: false });
const looks = [
  { id: "design", label: "Design" }, { id: "original", label: "Original" }, { id: "clay", label: "Clay" },
  { id: "YG18K", label: "Gold" }, { id: "RG18K", label: "Rose gold" }, { id: "SILVER_SAMPLE", label: "Silver" },
  { id: "wireframe", label: "Wireframe" }, { id: "normals", label: "Normals" },
] as const;
const lights = [{ id: "studio", label: "Studio" }, { id: "jewelry", label: "Jewelry" }, { id: "daylight", label: "Soft daylight" }] as const;
const orientations = [{ id: "front", label: "Front" }, { id: "side", label: "Side" }, { id: "perspective", label: "Perspective" }] as const;
const bodyNodes = [fixtureBodyName];
const noAction = () => {};
type Look = (typeof looks)[number]["id"];
type SceneObject = { id: string; name: string; role: "BODY" | "OTHER"; faces: number };
type Inspection = { objects: SceneObject[]; extent?: number[]; diameter?: number; axis?: number[]; center?: number[] };
type SceneControls = { grid: boolean; axes: boolean; exposure: number; metalness: number; look: Look };

function FixtureInspection({ model, shape, selected, visible, solo, controls, onInspect }: {
  model: Group; shape: GeometryFixture; selected?: string; visible: Readonly<Record<string, boolean>>; solo?: string;
  controls: SceneControls; onInspect: (result: Inspection) => void;
}) {
  const { invalidate, get } = useThree();
  const nodes = useMemo(() => {
    const result: { object: SceneObject; mesh: Mesh }[] = [];
    model.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const count = node.geometry.index?.count ?? node.geometry.getAttribute("position")?.count ?? 0;
      result.push({ mesh: node, object: { id: `mesh-${result.length + 1}`, name: node.name || "Unnamed mesh",
        role: node.name === fixtureBodyName ? "BODY" : "OTHER", faces: count / 3 } });
    });
    return result;
  }, [model]);

  useLayoutEffect(() => {
    const frame = model.parent;
    if (!frame) return;
    const { revisionId, assetId } = geometryFixtures[shape];
    const surface = buildRingSurface(model, frame, { revision: { designId: "memora-dev-geometry", revisionId, assetId }, bodyNodes });
    const objects = nodes.map(({ object }) => object);
    onInspect(surface.status === "ready" ? {
      objects, extent: surface.bounds.getSize(new Vector3()).toArray(), diameter: surface.hole?.diameter,
      center: surface.hole?.center.toArray(), axis: surface.hole?.axis.toArray(),
    } : { objects });
    if (surface.status === "ready") return () => surface.dispose();
  }, [model, nodes, onInspect, shape]);

  useLayoutEffect(() => {
    const { gl } = get();
    const before = gl.toneMappingExposure;
    gl.toneMappingExposure = controls.exposure;
    invalidate();
    return () => { gl.toneMappingExposure = before; };
  }, [controls.exposure, get, invalidate]);

  useLayoutEffect(() => {
    const diagnostic = controls.look === "normals" ? new MeshNormalMaterial() : undefined;
    const selectedMesh = nodes.find(({ object, mesh }) => object.id === selected && visible[object.id] !== false &&
      (!solo || solo === object.id) && mesh.visible)?.mesh;
    const highlight = selectedMesh && new BoxHelper(selectedMesh, "#bd9051");
    if (highlight) model.parent?.add(highlight);
    const restore = nodes.map(({ mesh, object }) => {
      const materials = mesh.material;
      const shown = mesh.visible;
      mesh.visible = visible[object.id] !== false && (!solo || solo === object.id);
      if (diagnostic) mesh.material = diagnostic;
      const restoreMaterials = [materials].flat().flatMap((material) => {
        if (!(material instanceof MeshStandardMaterial)) return [];
        material.wireframe = controls.look === "wireframe";
        // The shared viewer paints authored material synchronously. Restore only this local override on cleanup.
        const baseline = material.metalness;
        if (controls.look !== "original" && controls.look !== "clay") material.metalness = controls.metalness;
        return [() => { material.wireframe = false; material.metalness = baseline; }];
      });
      return () => { mesh.visible = shown; mesh.material = materials; restoreMaterials.forEach((restore) => restore()); };
    });
    invalidate();
    return () => {
      restore.forEach((reset) => reset());
      highlight?.removeFromParent();
      highlight?.dispose();
      diagnostic?.dispose();
    };
  }, [controls.look, controls.metalness, invalidate, model, nodes, selected, solo, visible]);

  return <>
    {controls.grid && <gridHelper args={[2, 20, "#927249", "#b4aaa0"]} position-y={-.58} />}
    {controls.axes && <axesHelper args={[.75]} />}
  </>;
}

const values = (numbers: number[]) => numbers.map((value) => value.toFixed(3)).join(" · ");
const inputClass = "block w-full accent-ring-primary";

export function TechnicalGeometryFixture({ operationsAvailable }: { operationsAvailable: boolean }) {
  const [shape, setShape] = useState<GeometryFixture>("band");
  const [look, setLook] = useState<Look>("design");
  const [light, setLight] = useState<StudioLightPreset>("studio");
  const [command, setCommand] = useState<StudioViewCommand>();
  const [scene, setScene] = useState<Inspection>();
  const [grid, setGrid] = useState(true);
  const [axes, setAxes] = useState(true);
  const [selected, setSelected] = useState<string>();
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [solo, setSolo] = useState<string>();
  const [exposure, setExposure] = useState(1);
  const [roughness, setRoughness] = useState(.24);
  const [metalness, setMetalness] = useState(.96);
  const url = `/qa/geometry/model/${shape}`;
  const displayMode = look === "original" || look === "clay" ? look : undefined;
  const metal = look === "YG18K" || look === "RG18K" || look === "SILVER_SAMPLE" ? artisanMaterialLook(look)?.[1] : "#c3a57b";
  const restoreAll = () => { setVisible({}); setSolo(undefined); };
  return <main className="min-h-dvh bg-(--luminous-porcelain) p-4 text-(--luminous-ocean) sm:p-8">
    <div className="mx-auto grid max-w-7xl gap-5">
      <header>
        <p className="text-sm font-semibold">Development fixture</p>
        <h1 className="font-serif text-4xl">Technical geometry inspection</h1>
        <p className="mt-1 text-sm">Procedural fixture models · normalized dimensions · no authorized calibration</p>
      </header>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
        <section aria-label="Fixture viewer" className="grid content-start gap-3">
          <div className="aspect-[4/3] max-h-[36rem] rounded-2xl bg-stone-200 sm:aspect-[16/10]">
            <RingCanvasErrorBoundary resetKey={url} fallback={<p role="status">Fixture preview unavailable.</p>}>
              <RingCanvas modelUrl={url} metalColor={metal ?? "#c3a57b"} displayMode={displayMode} lightPreset={light}
                previewRoughness={roughness} command={command} pageScroll autoRotate={false} onReady={noAction} onUnavailable={noAction}
                renderSurfaceLayer={(model) => <FixtureInspection key={shape} model={model} shape={shape} selected={selected} visible={visible} solo={solo}
                  controls={{ look, grid, axes, exposure, metalness }} onInspect={setScene} />} />
            </RingCanvasErrorBoundary>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PreviewZoomControls onAction={(action) => setCommand({ action })} />
            {orientations.map(({ id, label }) => <button key={id} type="button" className={studioSelection} onClick={() => setCommand({ action: id })}>{label}</button>)}
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={grid} onChange={(event) => setGrid(event.target.checked)} />Grid</label>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={axes} onChange={(event) => setAxes(event.target.checked)} />Axes</label>
          </div>
        </section>
        <div className="grid content-start gap-4">
          <fieldset className="grid gap-2"><legend className="font-semibold">Source fixture</legend>
            <div className="flex flex-wrap gap-2">{(Object.keys(geometryFixtures) as GeometryFixture[]).map((fixture) => <button key={fixture}
              type="button" className={studioSelection} aria-pressed={fixture === shape} onClick={() => {
                if (fixture === shape) return;
                setScene(undefined); setShape(fixture); setSelected(undefined); restoreAll();
              }}>{geometryFixtures[fixture].label}</button>)}</div>
            <p className="text-sm">Revision {geometryFixtures[shape].revisionId}</p>
          </fieldset>
          <section aria-label="Scene objects">
            <h2 className="font-semibold">Scene objects</h2>
            <ul className="grid gap-2">{scene?.objects.map(({ id, name, role, faces }) => <li key={id} className="grid gap-1 border-b border-ring-primary/15 pb-2">
              <button type="button" className={studioSelection} aria-pressed={selected === id} onClick={() => setSelected(id)}>{name}</button>
              <span className="text-sm">{id} · {role} fixture tag · {faces.toLocaleString("en-US")} faces</span>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={studioSelection} aria-pressed={visible[id] !== false}
                  onClick={() => setVisible((current) => ({ ...current, [id]: current[id] === false }))}>Visible</button>
                <button type="button" className={studioSelection} aria-pressed={solo === id}
                  onClick={() => { setVisible((current) => ({ ...current, [id]: true })); setSolo(solo === id ? undefined : id); }}>Solo</button>
              </div>
            </li>)}</ul>
            <button type="button" className={studioSelection} onClick={restoreAll}>Restore all</button>
          </section>
          <section aria-label="Measurements">
            <h2 className="font-semibold">Inferred geometry</h2>
            <dl className="grid grid-cols-2 gap-1 text-sm">
              <dt>Inner diameter</dt><dd>{scene?.diameter?.toFixed(3) ?? "Unavailable"}{scene?.diameter && " model units"}</dd>
              <dt>Bounds X / Y / Z</dt><dd>{scene?.extent ? values(scene.extent) : "Unavailable"}</dd>
              <dt>Ring axis</dt><dd>{scene?.axis ? values(scene.axis) : "Unavailable"}</dd>
              <dt>Hole center</dt><dd>{scene?.center ? values(scene.center) : "Unavailable"}</dd>
              <dt>Verified mm</dt><dd>Calibration required</dd>
            </dl>
          </section>
          <fieldset><legend className="font-semibold">Display mode</legend><div className="flex flex-wrap gap-1">
            {looks.map(({ id, label }) => <button key={id} type="button" className={studioSelection} aria-pressed={look === id} onClick={() => setLook(id)}>{label}</button>)}
          </div></fieldset>
          <fieldset><legend className="font-semibold">Lighting</legend><div className="flex flex-wrap gap-1">
            {lights.map(({ id, label }) => <button key={id} type="button" className={studioSelection} aria-pressed={light === id} onClick={() => setLight(id)}>{label}</button>)}
          </div></fieldset>
          <div className="grid gap-2 text-sm">
            <label>Exposure <input type="range" min=".5" max="1.5" step=".05" value={exposure} className={inputClass} onChange={(event) => setExposure(event.target.valueAsNumber)} /></label>
            <label>Preview roughness <input type="range" min="0" max="1" step=".05" value={roughness} className={inputClass} onChange={(event) => setRoughness(event.target.valueAsNumber)} /></label>
            <label>Preview metalness <input type="range" min="0" max="1" step=".05" value={metalness} className={inputClass} onChange={(event) => setMetalness(event.target.valueAsNumber)} /></label>
          </div>
          {!operationsAvailable && <p role="status" className="text-sm">Blender jobs and export require the authorized backend adapters.</p>}
        </div>
      </div>
    </div>
  </main>;
}

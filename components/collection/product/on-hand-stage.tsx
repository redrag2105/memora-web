"use client";

import { Maximize2, Minimize2, Minus, Plus, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { onHandPhoto, type OnHandCalibration } from "./on-hand-calibration";
import { loadOnHandPlate, paintSkinTone } from "./on-hand-skin";
import styles from "./on-hand-stage.module.css";

type Props = {
  name: string;
  calibration: OnHandCalibration;
  shown: boolean;
  ringUrl?: string;
  ringReady: boolean;
  updating: boolean;
  fullscreen: boolean;
  onFullscreen?: () => void;
  onRingReady: (url: string) => void;
  onRingError: () => void;
  onPlateReady: () => void;
  onPlateError: () => void;
};

const zoomStops = [1, 1.28, 1.6, 2];

export function OnHandStage({ name, calibration, shown, ringUrl, ringReady, updating, fullscreen, onFullscreen,
  onRingReady, onRingError, onPlateReady, onPlateError }: Props) {
  const [toneLabel, setToneLabel] = useState("Medium");
  const [zoom, setZoom] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = useRef<(tone: number) => void>(null);
  const tone = useRef(50);
  const paintFrame = useRef<number | null>(null);
  useEffect(() => {
    let disposed = false;
    void loadOnHandPlate().then((plate) => {
      const target = canvas.current;
      if (disposed || !target) return;
      const context = target.getContext("2d");
      if (!context) { onPlateError(); return; }
      target.width = plate.source.width;
      target.height = plate.source.height;
      const output = new ImageData(new Uint8ClampedArray(plate.source.data), target.width, target.height);
      paint.current = (value) => paintSkinTone(context, plate, output, value);
      paint.current(tone.current);
      onPlateReady();
    }).catch(() => { if (!disposed) onPlateError(); });
    return () => {
      disposed = true;
      paint.current = null;
      if (paintFrame.current !== null) cancelAnimationFrame(paintFrame.current);
      paintFrame.current = null;
    };
  }, [onPlateError, onPlateReady]);

  function changeTone(value: number) {
    tone.current = value;
    setToneLabel(value === 0 ? "Lightest" : value < 35 ? "Light" : value < 65 ? "Medium" : value < 100 ? "Deep" : "Deepest");
    if (paintFrame.current !== null) return;
    paintFrame.current = requestAnimationFrame(() => {
      paintFrame.current = null;
      paint.current?.(tone.current);
    });
  }
  const plateStyle = {
    "--hand-zoom": zoomStops[zoom],
    "--hand-x": `${100 * calibration.anchor[0] / onHandPhoto.width}%`,
    "--hand-y": `${100 * calibration.anchor[1] / onHandPhoto.height}%`,
    "--ring-frame": `${100 * calibration.frameSize / onHandPhoto.width}%`,
    "--finger-angle": `${calibration.fingerAngle}deg`,
  } as CSSProperties;

  return <div className={styles.layer} data-shown={shown} inert={!shown} role="group" aria-label="On Hand preview" aria-hidden={!shown || undefined}>
    <div className={styles.photoRoom}>
      <div className={styles.plate} style={plateStyle}>
        <canvas ref={canvas} role="img" aria-label={`${name} preview on a hand`} />
        <div className={styles.ring} data-ready={ringReady} aria-hidden="true">
          {/* The shared renderer returns a local blob with transparent, calibrated framing. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {ringUrl && <img key={ringUrl} src={ringUrl} alt="" onLoad={() => onRingReady(ringUrl)} onError={onRingError} />}
        </div>
      </div>
    </div>
    <label className={styles.skinControl}>
      <span className="sr-only">Skin tone</span>
      <span aria-hidden="true">Lighter</span>
      <input aria-valuetext={toneLabel} type="range" min={0} max={100} defaultValue={50} onChange={(event) => changeTone(event.target.valueAsNumber)} />
      <span aria-hidden="true">Darker</span>
    </label>
    <div className={styles.tools} role="group" aria-label="On Hand view controls">
      <button type="button" disabled={zoom === 0} aria-label="Zoom out on hand" onClick={() => setZoom(zoom - 1)}><Minus size={17} aria-hidden /></button>
      <button type="button" disabled={zoom === zoomStops.length - 1} aria-label="Zoom in on hand" onClick={() => setZoom(zoom + 1)}><Plus size={17} aria-hidden /></button>
      <button type="button" aria-label="Reset On Hand zoom" onClick={() => setZoom(0)}><RotateCcw size={17} aria-hidden /></button>
      {onFullscreen && <button type="button" aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen On Hand preview"} onClick={onFullscreen}>
        {fullscreen ? <Minimize2 size={17} aria-hidden /> : <Maximize2 size={17} aria-hidden />}
      </button>}
    </div>
    <p className={styles.note} role="status">{updating ? "Updating ring preview…" : "Visual preview. Actual appearance and fit may vary."}</p>
  </div>;
}

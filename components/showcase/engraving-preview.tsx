"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { fingerprintRidges } from "./engraving-art";
import styles from "./luminous-home.module.css";

const samples = ["Fingerprint", "SoundWave"] as const;
const wave = [3, 7, 12, 6, 17, 24, 37, 22, 8, 13, 20, 44, 32, 51, 31, 17, 8, 12, 27, 39, 18, 22, 35, 46, 24, 13, 8, 17, 24, 11, 5];
const peaks = wave.map((height, index) => `${9 + 6 * index} ${110 - height}`);
const troughs = wave.map((height, index) => `${9 + 6 * index} ${110 + height}`).reverse();
const wavePath = `M 9 110 L ${peaks.join(" L ")} L 189 110 L ${troughs.join(" L ")} Z`;

export function EngravingPreview() {
  const [sample, setSample] = useState<(typeof samples)[number]>("Fingerprint");
  const [value, setValue] = useState(48);
  const [objectUnavailable, setObjectUnavailable] = useState(false);
  const progress = value / 100;
  const placement = Math.min(1, progress / 0.7);
  const etched = Math.max(0, (progress - 0.52) / 0.48);
  const markWidth = objectUnavailable ? 56 : (sample === "Fingerprint" ? 65 - 34 * placement : 70 - 25 * placement);
  const paths = sample === "Fingerprint" ? fingerprintRidges : [wavePath];
  const label = value < 30 ? "Source trace" : value < 72 ? "Aligning the mark" : "Engraving the metal";

  return (
    <div className={styles.traceExperience}>
      <div className={styles.traceStage} data-trace-stage data-progress={value} style={{
        "--object-opacity": Math.max(0.13, Math.min(1, progress * 2.6)),
        "--mark-width": `${markWidth}%`,
        "--mark-top": `${49 - placement * 5}%`,
        "--source-opacity": objectUnavailable ? 1 : 1 - etched,
        "--etched-opacity": objectUnavailable ? 0 : etched,
      } as CSSProperties}>
        <div className={styles.traceObject}>
          {!objectUnavailable && <Image src="/showcase/v2-blank-signet.webp" alt="" fill
            sizes="(max-width: 760px) 90vw, 630px" onError={() => setObjectUnavailable(true)} />}
          <svg viewBox="0 0 200 220" className={styles.traceMark} aria-hidden="true">
            {paths.map((d) => <path key={d} d={d} className={styles.traceSource} />)}
            {paths.map((d) => <path key={d} d={d} pathLength="1" strokeDasharray={`${etched} 1`} className={styles.traceEtch} />)}
          </svg>
        </div>
        {!objectUnavailable && <div className={styles.traceStageLabel} aria-hidden="true">{label}</div>}
      </div>
      <div className={styles.traceControls} data-trace-controls>
        <fieldset className={styles.modeChoices}>
          <legend className="sr-only">Engraving example</legend>
          {samples.map((choice) => (
            <label key={choice}>
              <input className="sr-only" type="radio" name="engraving-example" value={choice}
                checked={sample === choice} onChange={() => setSample(choice)} />
              <span>{choice}</span>
            </label>
          ))}
        </fieldset>
        <label className={styles.rangeControl}>
          <span>Source trace</span>
          <input type="range" min={0} max={100} value={value} aria-label="Engraving reveal" disabled={objectUnavailable}
            aria-valuetext={`${label}, ${value}%`} aria-describedby="illustrative-sample"
            onChange={(event) => setValue(event.currentTarget.valueAsNumber)} />
          <span>Set in metal</span>
        </label>
      </div>
      <p id="illustrative-sample" className={styles.note} role="status">
        {objectUnavailable ? "The metal preview is unavailable. The sample patterns are still available." : "Illustrative preview using synthetic patterns."}
      </p>
    </div>
  );
}

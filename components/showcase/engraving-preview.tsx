"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import styles from "./luminous-home.module.css";

const samples = ["Fingerprint", "SoundWave"] as const;
const wave = [3, 7, 12, 6, 17, 24, 37, 22, 8, 13, 20, 44, 32, 51, 31, 17, 8, 12, 27, 39, 18, 22, 35, 46, 24, 13, 8, 17, 24, 11, 5];
const peaks = wave.map((height, index) => `${9 + 6 * index} ${110 - height}`);
const troughs = wave.map((height, index) => `${9 + 6 * index} ${110 + height}`).reverse();
const wavePath = `M 9 110 L ${peaks.join(" L ")} L 189 110 L ${troughs.join(" L ")} Z`;
const ridges = [
  "M31 139C16 106 26 67 51 42C73 19 103 15 130 25C163 37 184 68 181 103",
  "M38 156C23 129 27 89 45 62C62 36 89 28 113 34C145 40 167 64 169 93C171 117 165 136 151 156",
  "M49 171C34 148 33 112 47 84C61 57 82 45 106 45C134 45 157 66 159 95C161 120 150 144 135 163",
  "M60 180C44 158 41 126 54 99C64 76 84 58 106 58C128 58 146 76 147 97C150 122 137 149 119 170",
  "M69 190C55 172 51 140 63 112C72 91 87 70 106 71C124 71 135 85 136 103C138 123 122 151 101 175",
  "M79 194C66 174 63 149 72 125C79 105 92 83 105 84C118 85 125 96 124 112C124 130 107 157 87 178",
  "M87 185C75 165 75 148 82 129C89 112 96 96 105 97C112 98 114 106 112 117C110 132 98 149 89 160",
  "M93 149C96 141 101 132 102 122C103 117 102 113 100 114",
  "M155 166C172 144 181 121 182 111",
] as const;

export function EngravingPreview() {
  const [sample, setSample] = useState<(typeof samples)[number]>("Fingerprint");
  const [value, setValue] = useState(48);
  const [objectUnavailable, setObjectUnavailable] = useState(false);
  const progress = value / 100;
  const placement = Math.min(1, progress / 0.7);
  const etched = Math.max(0, (progress - 0.52) / 0.48);
  const markWidth = objectUnavailable ? 56 : (sample === "Fingerprint" ? 65 - 34 * placement : 70 - 25 * placement);
  const paths = sample === "Fingerprint" ? ridges : [wavePath];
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
      <div className={styles.traceControls}>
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

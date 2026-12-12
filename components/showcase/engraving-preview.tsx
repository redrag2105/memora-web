"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import styles from "./luminous-home.module.css";

const samples = {
  fingerprint: {
    label: "Fingerprint",
    image: "/showcase/fingerprint-macro.webp",
    alt: "An illustrative gold band engraved with a fingerprint pattern",
  },
  soundwave: {
    label: "SoundWave",
    image: "/showcase/soundwave-macro.webp",
    alt: "An illustrative gold signet with a linear soundwave engraved in its face",
  },
} as const;
type Sample = keyof typeof samples;

const sampleChoices = Object.keys(samples) as Sample[];
const wave = [5, 8, 18, 32, 22, 11, 7, 16, 44, 55, 30, 20, 9, 17, 35, 67, 48, 26, 12, 6, 17, 34, 22, 11, 6];
const ridges = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export function EngravingPreview() {
  const [sample, setSample] = useState<Sample>("fingerprint");
  const [engraved, setEngraved] = useState(62);
  const selected = samples[sample];

  return (
    <div className={styles.preview}>
      <fieldset className={styles.sampleChoices}>
        <legend className="sr-only">Engraving example</legend>
        {sampleChoices.map((choice) => (
          <label key={choice}>
            <input className="sr-only" type="radio" name="engraving-example" value={choice}
              checked={sample === choice} onChange={() => setSample(choice)} />
            <span>{samples[choice].label}</span>
          </label>
        ))}
      </fieldset>
      <div className={styles.previewStage} style={{ "--engraved": `${engraved}%` } as CSSProperties}>
        <div className={styles.trace} aria-hidden="true">
          {sample === "fingerprint" ? (
            <div className={styles.ridges}>
              {ridges.map((ridge) => <i key={ridge} style={{ inset: `${ridge * 5}%` }} />)}
            </div>
          ) : (
            <div className={styles.wave}>
              {wave.map((amplitude, index) => <i key={index} style={{ height: `${amplitude}%` }} />)}
            </div>
          )}
        </div>
        <div className={styles.engravedImage}>
          <Image src={selected.image} alt={selected.alt} fill sizes="(max-width: 760px) 100vw, 64vw" />
        </div>
        <div className={styles.engravedEdge} aria-hidden="true" />
      </div>
      <div className={styles.slider}>
        <span aria-hidden="true">Trace</span>
        <input type="range" min={0} max={100} value={engraved} aria-label="Engraving reveal"
          aria-valuetext={`${engraved}% engraving revealed`} aria-describedby="illustrative-sample"
          onChange={(event) => setEngraved(event.currentTarget.valueAsNumber)} />
        <span aria-hidden="true">Metal</span>
      </div>
      <p id="illustrative-sample" className={styles.previewNote}>Illustrative sample</p>
    </div>
  );
}

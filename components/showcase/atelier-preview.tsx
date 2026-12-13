"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "./luminous-home.module.css";

const finishes = ["Cool metal", "Warm metal"] as const;

export function AtelierPreview() {
  const [finish, setFinish] = useState<(typeof finishes)[number]>("Cool metal");
  return (
    <figure className={styles.atelierPreview}>
      <div className={styles.atelierStage} data-finish={finish}>
        <Image src="/showcase/v2-blank-signet.webp" fill alt={`Illustrative signet in a ${finish.toLowerCase()} finish`}
          sizes="(max-width: 760px) 85vw, 480px" />
      </div>
      <figcaption>
        <fieldset className={styles.finishChoices}>
          <legend className="sr-only">Illustrative metal finish</legend>
          {finishes.map((choice) => (
            <label key={choice}>
              <input className="sr-only" type="radio" name="atelier-finish" checked={finish === choice} onChange={() => setFinish(choice)} />
              <span><i aria-hidden className={choice === "Warm metal" ? styles.warmSwatch : styles.coolSwatch} />{choice}</span>
            </label>
          ))}
        </fieldset>
        <p className={styles.note}>Illustrative finishes. Available options vary by design.</p>
      </figcaption>
    </figure>
  );
}

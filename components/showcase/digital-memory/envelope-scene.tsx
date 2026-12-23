import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { envelopeArtboard as artboard, type EnvelopeStyle } from "./envelope-registry";
import styles from "./digital-memory.module.css";

const layer = { width: artboard.width, height: artboard.height, unoptimized: true, draggable: false } as const;

export function EnvelopeThumbnail({ envelope, eager }: { envelope: EnvelopeStyle; eager?: boolean }) {
  const { x, y, width, height } = envelope.body;
  const margin = 58;
  const cropWidth = width + margin * 2;
  const cropHeight = height + margin * 2;
  return <span className={styles.envelopeThumbnail} aria-hidden>
    <span className={styles.envelopeCrop} style={{ aspectRatio: cropWidth / cropHeight }}>
      <span className={styles.envelopeLayers} style={{
        width: `${artboard.width / cropWidth * 100}%`, height: `${artboard.height / cropHeight * 100}%`,
        left: `${(margin - x) / cropWidth * 100}%`, top: `${(margin - y) / cropHeight * 100}%`,
      }}>
        {[envelope.front, envelope.flapOuter, envelope.seal].map((src) =>
          <Image key={src} src={src} alt="" fill unoptimized loading={eager ? "eager" : "lazy"} sizes="(max-width: 640px) 80vw, 440px" />)}
      </span>
    </span>
  </span>;
}

/**
 * One registered envelope: back, inserted content, front pocket, flap and seal, each on the full
 * artboard. The scene is the only stacking context, so the inserted poster can sit between the
 * back and the pocket and later rise above them. Motion arrives as custom properties on the scene.
 */
export function EnvelopeScene({ envelope, initial, children, onUnavailable }: {
  envelope: EnvelopeStyle; initial: boolean; children?: ReactNode; onUnavailable: () => void;
}) {
  const image = { ...layer, preload: initial, fetchPriority: "low", onError: onUnavailable } as const;
  const { body, hinge, sealBounds, sealCenter: [sealX, sealY] } = envelope;
  const geometry = {
    "--artboard-w": `${artboard.width}px`,
    "--artboard-h": `${artboard.height}px`,
    "--hinge": hinge.transformOrigin,
    "--seal-pivot-x": `${sealX - hinge.x}px`,
    "--seal-pivot-y": `${sealY - hinge.y}px`,
    "--seal-away-x": `${body.x + body.width - sealBounds.width / 2 - 65 - sealX}px`,
    "--seal-away-y": `${body.y + body.height - sealBounds.height / 2 - 24 - sealY}px`,
  } as CSSProperties;

  return (
    <div className={styles.scene} style={geometry} data-envelope={envelope.id} data-memory-scene>
      <Image {...image} alt="" src={envelope.back} className={`${styles.layer} ${styles.back}`} />
      {children}
      <Image {...image} alt="" src={envelope.front} className={`${styles.layer} ${styles.front}`} />
      <div className={`${styles.layer} ${styles.flap}`} aria-hidden="true">
        <Image {...image} alt="" src={envelope.flapOuter} className={styles.flapOuter} />
        <Image {...image} preload={false} loading="lazy" alt="" src={envelope.flapInner} className={styles.flapInner} />
      </div>
      <Image {...image} alt="" src={envelope.seal} className={`${styles.layer} ${styles.seal}`} />
    </div>
  );
}

import styles from "./customer-state.module.css";
import scene from "./customer-scene.module.css";

const subjects = {
  claims: ["image/memory-portal-ring.png", "brand/memora-symbol.webp"],
  memory: ["eternal-vow", "maison-des-souvenirs", "in-full-bloom"].map(name => `showcase/memory-archive/${name}.webp`),
  consultation: ["showcase/v5-soft-radiance.webp", "image/ring-finished.png"],
  cart: ["showcase/atelier/memora-bag.svg", "brand/memora-lockup.webp"],
  design: ["showcase/atelier/original-sketch.webp", "showcase/v2-roseraie.webp"],
};
export type CustomerStateArtwork = "ring" | keyof typeof subjects;

export function CustomerStateIllustration({ artwork }: { artwork: CustomerStateArtwork }) {
  if (artwork !== "ring") return (
    <div aria-hidden="true" className={scene.silk} data-state-part="illustration">
      <div className={scene.stage}>
        {subjects[artwork].map(src => <span key={src} style={{ backgroundImage: `url("/${src}")` }} />)}
      </div>
    </div>
  );
  return <div data-state-part="illustration" className={styles.art} data-art={artwork} aria-hidden="true" />;
}

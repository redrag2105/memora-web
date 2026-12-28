import styles from "./customer-state.module.css";

export type CustomerStateArtwork = "ring" | "memory";

export function CustomerStateIllustration({ artwork }: { artwork: CustomerStateArtwork }) {
  return <div data-state-part="illustration" className={styles.art} data-art={artwork} aria-hidden="true" />;
}

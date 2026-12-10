import { cn } from "@/lib/utils";
import styles from "./model-preview-skeleton.module.css";

export function ModelPreviewSkeleton({ className, small = false }: { className?: string; small?: boolean }) {
  return <div data-loading-region data-model-preview-loading role="status"
    className={cn(styles.preview, small ? styles.small : undefined, className)}>
    <span className="sr-only">Loading 3D ring preview…</span>
    <div aria-hidden className={styles.artwork}>
      <span className={styles.shadow} />
      <span className={styles.band} />
      <span className={styles.face} />
    </div>
  </div>;
}

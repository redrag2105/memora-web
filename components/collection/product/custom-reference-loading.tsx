import { Skeleton } from "@/components/ui/skeleton";
import { ModelPreviewSkeleton } from "@/components/shop-3d/model-preview-skeleton";
import { StorefrontLink } from "@/components/ui/storefront-link";
import styles from "./preset-product.module.css";

export function CustomReferenceLoading({ message = "Opening design reference…", returnHref }: { message?: string; returnHref?: string }) {
  return <main className={`${styles.boutique} ${styles.referencePage}`} data-route-loading="studio-reference">
    <div className={styles.referenceInner}>
      {returnHref && <StorefrontLink href={returnHref} className={styles.customLink}>Back to product</StorefrontLink>}
      <p role="status" className="text-sm font-semibold">{message}</p>
      <div className={styles.referenceGrid} aria-hidden>
        <div className="relative aspect-square"><ModelPreviewSkeleton /></div>
        <div className="grid gap-5">
          <Skeleton className="h-12 w-4/5" />
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-28" />
        </div>
      </div>
    </div>
  </main>;
}

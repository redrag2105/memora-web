import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./consultation-chat.module.css";

export function ConsultationLoading({ className }: { className?: string }) {
  return (
    <div className={cn(styles.loading, className)} role="status">
      <span className="sr-only">Loading consultation…</span>
      <div className="mx-auto grid w-full max-w-sm gap-3 px-1" aria-hidden>
        <Skeleton className="h-8 w-2/3 rounded-2xl" />
        <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
        <Skeleton className="h-14 w-3/4 rounded-2xl" />
      </div>
    </div>
  );
}

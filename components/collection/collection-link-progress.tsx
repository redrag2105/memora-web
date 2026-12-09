"use client";

import { LoaderCircle } from "lucide-react";
import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function CollectionLinkProgress({ children, className }: { children?: ReactNode; className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span data-link-pending={pending || undefined} className={cn("grid size-4 shrink-0 place-items-center", className)}>
      <span aria-hidden className="col-start-1 row-start-1">
        {pending ? <LoaderCircle className="size-4 motion-safe:animate-spin" /> : children}
      </span>
      {pending && <span role="status" className="sr-only">Opening page…</span>}
    </span>
  );
}

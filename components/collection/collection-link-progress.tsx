"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function CollectionLinkProgress({ children, className }: { children?: ReactNode; className?: string }) {
  const { pending } = useLinkStatus();
  return <>
    {children && <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center", className)}>{children}</span>}
    {pending && <span data-link-pending="true" role="status" className="sr-only">Opening page…</span>}
  </>;
}

"use client";

import { MessageCircleMore } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function ConsultationLauncher() {
  const pathname = usePathname();
  const browsingCollections = pathname === "/collection" || pathname.startsWith("/collection/");
  if ((pathname !== "/" && !browsingCollections) || pathname === "/collection/catalog") return null;

  return (
    <Link
      href="/consultation"
      prefetch={false}
      aria-label="Ring consultation"
      data-ai-chat-root=""
      title="Ring consultation"
      className="fixed top-1/2 right-0 z-40 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-l-full border border-r-0 border-ring-primary/15 bg-ring-background text-ring-primary shadow-md transition-colors hover:bg-white focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring-primary motion-reduce:transition-none"
    >
      <MessageCircleMore size={19} strokeWidth={1.6} aria-hidden="true" />
    </Link>
  );
}

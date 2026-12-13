"use client";

import { useRef, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import styles from "./collection-exhibition.module.css";

export function CabinetMotion({ children, count }: { children: ReactNode; count: number }) {
  const list = useRef<HTMLUListElement>(null);
  useGSAP(() => {
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      if (document.visibilityState === "hidden") return;
      gsap.from("[data-exhibit-arrival]", {
        y: -18, rotate: -7, duration: .72, stagger: .08, ease: "power3.out",
      });
    }, list);
    return () => motion.revert();
  }, { scope: list });
  return <ul ref={list} className={styles.cabinetGrid} data-count={count} role="list" aria-label="Published collections">{children}</ul>;
}

export function CatalogRetry() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button type="button" className={styles.retry} disabled={pending}
    onClick={() => startTransition(() => router.refresh())}>{pending ? "Checking…" : "Try again"}</button>;
}

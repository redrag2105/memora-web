"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Toaster as Sonner } from "sonner";
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./sonner.module.css";

const mobile = "(max-width: 767px)";
const wide = "(min-width: 1280px)";
const textField = "textarea, [contenteditable=true], input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=range])";
const serverViewport = () => "desktop" as const;

function readViewport() {
  if (!window.matchMedia(mobile).matches) return window.matchMedia(wide).matches ? "wide" : "desktop";
  const viewport = window.visualViewport;
  return viewport && document.activeElement?.matches(textField) && innerHeight - viewport.height > 120
    ? "keyboard" : "mobile";
}

function subscribeViewport(onChange: () => void) {
  const queries = [window.matchMedia(mobile), window.matchMedia(wide)];
  const viewport = window.visualViewport;
  queries.forEach((query) => query.addEventListener("change", onChange));
  viewport?.addEventListener("resize", onChange);
  document.addEventListener("focusin", onChange);
  document.addEventListener("focusout", onChange);
  return () => {
    queries.forEach((query) => query.removeEventListener("change", onChange));
    viewport?.removeEventListener("resize", onChange);
    document.removeEventListener("focusin", onChange);
    document.removeEventListener("focusout", onChange);
  };
}

const icons = {
  success: <CircleCheck aria-hidden />,
  info: <Info aria-hidden />,
  warning: <TriangleAlert aria-hidden />,
  error: <CircleAlert aria-hidden />,
  loading: <LoaderCircle aria-hidden className="motion-safe:animate-spin" />,
};

export function Toaster() {
  const pathname = usePathname();
  const viewport = useSyncExternalStore(subscribeViewport, readViewport, serverViewport);
  const designStudio = pathname?.startsWith("/design/") && pathname !== "/design/shared";
  const studio = designStudio || /^\/orders\/[^/]+\/personalize$/.test(pathname ?? "");
  const desktop = viewport === "wide" || viewport === "desktop";
  const besideStage = designStudio && viewport === "wide";
  const position = besideStage ? "bottom-left" : desktop ? studio ? "top-center" : "top-right"
    : viewport === "keyboard" || studio || pathname === "/checkout" ? "top-center" : "bottom-center";

  return <Sonner theme="light" className={cn(styles.toaster, designStudio && styles.studio, besideStage && styles.studioLane)} position={position} closeButton
    visibleToasts={2} gap={10} icons={icons} containerAriaLabel="Notifications"
    toastOptions={{ closeButtonAriaLabel: "Dismiss notification" }} />;
}

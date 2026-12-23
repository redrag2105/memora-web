"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Toaster as Sonner } from "sonner";
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert } from "lucide-react";
import styles from "./sonner.module.css";

const mobile = "(max-width: 767px)";
const textField = "textarea, [contenteditable=true], input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=range])";
const serverViewport = () => "desktop" as const;

function readViewport() {
  if (!window.matchMedia(mobile).matches) return "desktop";
  const viewport = window.visualViewport;
  return viewport && document.activeElement?.matches(textField) && innerHeight - viewport.height > 120
    ? "keyboard" : "mobile";
}

function subscribeViewport(onChange: () => void) {
  const query = window.matchMedia(mobile);
  const viewport = window.visualViewport;
  query.addEventListener("change", onChange);
  viewport?.addEventListener("resize", onChange);
  document.addEventListener("focusin", onChange);
  document.addEventListener("focusout", onChange);
  return () => {
    query.removeEventListener("change", onChange);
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
  const studio = pathname?.startsWith("/design/") && pathname !== "/design/shared"
    || /^\/orders\/[^/]+\/personalize$/.test(pathname ?? "");
  const position = viewport === "desktop" ? (studio ? "top-center" : "top-right")
    : viewport === "keyboard" || studio || pathname === "/checkout" ? "top-center" : "bottom-center";

  return <Sonner theme="light" className={styles.toaster} position={position} closeButton
    visibleToasts={2} gap={10} icons={icons} containerAriaLabel="Notifications"
    toastOptions={{ closeButtonAriaLabel: "Dismiss notification" }} />;
}

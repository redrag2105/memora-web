"use client";

import { useContext, useSyncExternalStore, type ComponentPropsWithRef, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { StudioTheme, type StudioAppearance } from "@/lib/ui/studio-theme";
import { STUDIO_BACKGROUNDS, type StudioSceneName } from "./studio-backgrounds";
import styles from "./studio-architecture.module.css";

const themeKey = "memora:studio-appearance";
const appearanceChanged = "memora:studio-appearance-changed";
const systemTheme = "(prefers-color-scheme: dark)";
let temporaryTheme: StudioAppearance | undefined;

function readTheme(): StudioAppearance {
  if (temporaryTheme) return temporaryTheme;
  try {
    const stored = localStorage.getItem(themeKey);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // A private browsing session can still change the Studio appearance.
  }
  return window.matchMedia(systemTheme).matches ? "dark" : "light";
}

function subscribeTheme(update: () => void) {
  const system = window.matchMedia(systemTheme);
  window.addEventListener(appearanceChanged, update);
  window.addEventListener("storage", update);
  system.addEventListener("change", update);
  return () => {
    window.removeEventListener(appearanceChanged, update);
    window.removeEventListener("storage", update);
    system.removeEventListener("change", update);
  };
}

function setTheme(theme: StudioAppearance) {
  try {
    localStorage.setItem(themeKey, theme);
    temporaryTheme = undefined;
  } catch {
    temporaryTheme = theme;
  }
  window.dispatchEvent(new Event(appearanceChanged));
}

export function StudioShell({ header, progress, children, className, ...props }: ComponentPropsWithoutRef<"main"> & {
  header: ReactNode;
  progress?: ReactNode;
}) {
  const theme = useSyncExternalStore<StudioAppearance>(subscribeTheme, readTheme, () => "light");
  return <StudioTheme.Provider value={theme}>
    <main {...props} data-studio-theme={theme} className={cn("flex min-h-dvh min-w-0 flex-col", className, styles.theme, styles.shell)}>
      {header}{progress}{children}
    </main>
  </StudioTheme.Provider>;
}

export function StudioThemeToggle() {
  const theme = useContext(StudioTheme);
  if (!theme) return null;
  return <div role="group" aria-label="Studio appearance" className="flex shrink-0 rounded-full border border-(--studio-line) p-0.5">
    {([["light", Sun, "Light"], ["dark", Moon, "Dark"]] as const).map(([value, Icon, label]) =>
      <button key={value} type="button" aria-label={label} aria-pressed={theme === value} title={label}
        className="grid size-9 place-items-center rounded-full transition-colors hover:bg-(--studio-field) aria-pressed:bg-(--studio-cta) aria-pressed:text-(--studio-cta-text) motion-reduce:transition-none"
        onClick={() => setTheme(value)}><Icon size={16} aria-hidden /></button>)}
  </div>;
}

export function StudioScene({ scene, children }: { scene: StudioSceneName; children: ReactNode }) {
  return <div data-studio-scene={scene} className="relative isolate flex min-w-0 flex-1 flex-col bg-(--studio-paper)">
    {scene !== "workbench" && <StudioArtwork scene={scene} />}
    {children}
  </div>;
}

function StudioArtwork({ scene }: { scene: StudioSceneName }) {
  const theme = useContext(StudioTheme) ?? "light";
  return <div aria-hidden="true" data-studio-artwork={scene} className={cn(styles.artwork, "pointer-events-none absolute inset-0 -z-10 overflow-hidden")}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={STUDIO_BACKGROUNDS[scene][theme]} alt="" draggable={false} className="size-full select-none object-cover" />
  </div>;
}

export function IdeationLayout({ children }: { children: ReactNode }) {
  return <section className={styles.ideation}>{children}</section>;
}

export function RingWorkbenchLayout({ children, className, ...props }: ComponentPropsWithoutRef<"section">) {
  return <section {...props} className={cn(className, styles.workbench)}>
    <StudioArtwork scene="workbench" />
    {children}
  </section>;
}

export function RingStage({ as: Element = "figure", className, children, ...props }: ComponentPropsWithoutRef<"div"> & {
  as?: "div" | "figure";
}) {
  return <Element {...props} data-studio-ring-stage="" className={cn("m-0 min-h-0 min-w-0", className)}>
    {children}
  </Element>;
}

export function SettingPanel({ contentFit, ...props }: ComponentPropsWithRef<"aside"> & { contentFit?: boolean }) {
  return <aside {...props} data-studio-setting-panel="" data-studio-content-fit={contentFit || undefined} />;
}

export function StudioPanelHeading({ eyebrow, sequence, children, accent, accentLastWord, id, compact, as }: {
  eyebrow?: string;
  sequence?: string;
  children: ReactNode;
  accent?: string;
  accentLastWord?: boolean;
  id?: string;
  compact?: boolean;
  as?: "h1" | "h2";
}) {
  const Element = as ?? (compact ? "h2" : "h1");
  const splitAt = accentLastWord && typeof children === "string" ? children.lastIndexOf(" ") : -1;
  const lastWord = splitAt > 0 && typeof children === "string" ? children.slice(splitAt + 1) : accent;
  const title = splitAt > 0 && typeof children === "string" ? children.slice(0, splitAt) : children;
  return <>
    {eyebrow && (sequence ? <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
      <p className="font-semibold tracking-[.14em] text-(--studio-accent) uppercase">{eyebrow}</p>
      <span aria-hidden="true" className="text-(--studio-muted) tabular-nums">{sequence}</span>
    </div> : <p data-studio-panel-eyebrow="" className="mb-2 text-xs font-bold tracking-[.14em] text-(--studio-accent) uppercase">{eyebrow}</p>)}
    <Element id={id} tabIndex={-1} data-studio-editorial={compact ? "panel" : "display"} data-studio-numbered={Boolean(sequence) || undefined}>{title}
      {lastWord && <> <em className="font-medium text-(--studio-accent) [font-family:var(--luminous-emphasis)]">{lastWord}</em></>}
    </Element>
  </>;
}

export function SpecLedger({ children, className, ...props }: ComponentPropsWithoutRef<"dl">) {
  return <dl {...props} data-studio-spec-ledger="" className={cn("@container", className)}>{children}</dl>;
}

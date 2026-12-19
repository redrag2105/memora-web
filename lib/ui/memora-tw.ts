/** Shared Memora Tailwind class strings — no custom CSS. */

export const tw = {
  label:
    "font-sans text-[9px] font-normal tracking-[0.34em] text-ring-accent/70 uppercase md:text-[10px] md:tracking-[0.38em]",
  bodyLg: "font-sans text-lg font-light leading-[1.72] tracking-[0.012em]",
  bodySm: "font-sans text-sm font-light leading-relaxed",
  sectionTitle:
    "font-serif text-[clamp(2.75rem,5.5vw,4.5rem)] font-medium leading-[1.04] tracking-[-0.03em]",
  titleAccent: "font-normal text-ring-accent italic",
  sectionPadding: "px-[clamp(1.5rem,5vw,4rem)] py-[clamp(6rem,14vw,9rem)]",
  container: "mx-auto w-full max-w-6xl",
  surfaceDark:
    "bg-ring-secondary bg-[radial-gradient(ellipse_120%_80%_at_100%_0%,color-mix(in_srgb,var(--color-ring-primary)_55%,transparent),transparent_55%),radial-gradient(ellipse_80%_60%_at_0%_100%,color-mix(in_srgb,var(--color-ring-accent)_6%,transparent),transparent_50%)] text-txt-inverse",
  surfaceLight:
    "bg-ring-background bg-[radial-gradient(ellipse_90%_70%_at_80%_20%,color-mix(in_srgb,var(--color-ring-accent)_7%,transparent),transparent_60%)] text-ring-primary",
  footer:
    "border-t border-ring-accent/12 bg-[linear-gradient(180deg,#071114_0%,#050707_100%)] text-txt-inverse",
  footerMark:
    "font-serif text-[clamp(1.15rem,1.7vw,1.35rem)] font-normal tracking-[0.42em] text-ring-accent/68 uppercase",
  headLine: "h-px w-[4.5rem] bg-linear-to-r from-ring-accent/70 to-transparent",
  motionLayer: "will-change-[transform,opacity]",
  /**
   * Wrinkled-silk texture shell — base color via style/bg class.
   * ::before sits at z-0; pair content with silkContent so UI stays above.
   * Uses isolate so mix-blend multiplies against the shell tone, not the page behind.
   * Prefer overflow-x-clip over overflow-hidden so sticky PDP columns keep working.
   */
  silkShell:
    "relative isolate overflow-x-clip before:pointer-events-none before:absolute before:inset-0 before:z-0 before:bg-[url('/image/silk-background.webp')] before:bg-cover before:bg-center before:opacity-[0.35] before:mix-blend-multiply before:content-['']",
  /** Apply on absolute/relative panels that paint their own tone over the page shell. */
  silkOverlay:
    "before:pointer-events-none before:absolute before:inset-0 before:z-0 before:bg-[url('/image/silk-background.webp')] before:bg-cover before:bg-center before:opacity-[0.35] before:mix-blend-multiply before:content-['']",
  silkContent: "relative z-10",
} as const;

export const customerUi = {
  page: "min-h-[var(--customer-page-min-height,100svh)] bg-customer-page font-sans text-customer-ink",
  container: "mx-auto w-full max-w-6xl px-4 sm:px-8",
  title: "font-serif text-[clamp(2.65rem,5vw,4.5rem)] leading-none font-medium tracking-[-0.03em] wrap-anywhere",
  sectionTitle: "font-serif text-2xl leading-tight font-medium wrap-anywhere",
  focus: "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-customer-ink",
  actionArea: "flex flex-wrap items-center gap-3",
  panel: "min-w-0 rounded-xl border border-customer-border/35 bg-customer-surface p-4 sm:p-6",
  summary: "min-w-0 rounded-2xl bg-customer-ink p-5 text-txt-inverse sm:p-6",
  label: "grid min-w-0 gap-1.5 text-sm leading-snug font-medium text-customer-ink",
  control:
    "min-h-11 w-full min-w-0 rounded-lg border border-customer-border bg-customer-elevated px-3 py-2 text-base leading-normal font-normal text-customer-ink placeholder:text-customer-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-customer-ink aria-invalid:border-customer-error aria-invalid:focus-visible:outline-customer-error disabled:cursor-not-allowed disabled:bg-customer-disabled",
  choice:
    "size-[1.125rem] shrink-0 accent-customer-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-customer-ink",
  otp: "font-mono tracking-[0.16em] tabular-nums",
  disclosure:
    "min-h-11 cursor-pointer rounded-sm py-2.5 text-sm font-semibold marker:text-customer-muted hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-customer-ink",
  dialog:
    "max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md gap-5 overflow-y-auto overscroll-contain rounded-2xl border border-customer-border/35 bg-customer-elevated p-5 text-customer-ink ring-0 sm:max-w-md sm:p-7",
} as const;

export const luminousDialog = {
  overlay: "bg-(--luminous-midnight)/45 supports-backdrop-filter:backdrop-blur-none data-open:duration-200 data-closed:duration-150 motion-reduce:animate-none",
  surface: "max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] gap-4 overflow-y-auto overscroll-contain rounded-[1.125rem] border border-ring-primary/15 bg-(--luminous-porcelain) p-5 text-(--luminous-ocean) ring-0 shadow-2xl sm:p-8 [font-family:var(--luminous-sans)] data-open:zoom-in-100 data-closed:zoom-out-100 data-open:slide-in-from-bottom-1 data-open:duration-200 data-closed:duration-150 ease-(--luminous-ease) motion-reduce:animate-none [&_[data-slot=dialog-title]]:text-[1.875rem] [&_[data-slot=dialog-title]]:leading-tight [&_[data-slot=dialog-title]]:font-medium [&_[data-slot=dialog-title]]:[font-family:var(--luminous-emphasis)] [&_[data-slot=alert-dialog-title]]:text-[1.875rem] [&_[data-slot=alert-dialog-title]]:leading-tight [&_[data-slot=alert-dialog-title]]:font-medium [&_[data-slot=alert-dialog-title]]:[font-family:var(--luminous-emphasis)]",
  confirmation: "max-w-[29rem] sm:max-w-[29rem]",
  selection: "max-w-[42rem] sm:max-w-[42rem]",
  media: "max-w-[48rem] sm:max-w-[48rem]",
  actions: "flex flex-wrap justify-end gap-2 [&>*]:min-h-11",
} as const;

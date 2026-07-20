/** Shared BioRing Tailwind class strings — no custom CSS. */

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
  btnPrimary:
    "rounded-full border border-ring-accent-soft/80 bg-linear-to-br from-ring-accent-soft to-ring-accent font-sans text-[10px] tracking-[0.28em] text-ring-secondary uppercase shadow-[0_8px_32px_color-mix(in_srgb,var(--color-ring-accent)_22%,transparent)] transition-all duration-500 hover:-translate-y-0.5 hover:shadow-[0_14px_40px_color-mix(in_srgb,var(--color-ring-accent)_32%,transparent)]",
  btnOutline:
    "rounded-full border border-ring-accent/40 bg-transparent font-sans text-[10px] tracking-[0.28em] text-txt-inverse uppercase transition-all duration-500 hover:-translate-y-0.5 hover:border-ring-accent/55 hover:bg-ring-accent/10",
  footer:
    "border-t border-ring-accent/15 bg-linear-to-b from-ring-secondary to-[color-mix(in_srgb,var(--color-ring-secondary)_85%,black)]",
  footerMark:
    "font-serif text-[clamp(1.25rem,2vw,1.5rem)] font-normal tracking-[0.42em] text-ring-accent/75 uppercase",
  headLine:
    "h-px w-[4.5rem] bg-linear-to-r from-ring-accent/70 to-transparent",
  motionLayer: "will-change-[transform,opacity]",
} as const;

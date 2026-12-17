import type { ComponentProps, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";
import { CustomerStateIllustration, type CustomerStateArtwork } from "./customer-state-illustration";
import { CustomerStateMotion } from "./customer-state-motion";

const feedbackTone = cva("", {
  variants: {
    tone: {
      neutral: "text-customer-muted",
      success: "text-customer-success",
      warning: "text-customer-warning",
      error: "text-customer-error",
    },
  },
  defaultVariants: { tone: "neutral" },
});

type Tone = NonNullable<VariantProps<typeof feedbackTone>["tone"]>;
const noticeIcons = { neutral: Info, success: CircleCheck, warning: TriangleAlert, error: CircleAlert };
const noticeSurfaces = {
  neutral: "border-customer-border/35 bg-customer-elevated",
  success: "border-customer-success/25 bg-customer-success/5",
  warning: "border-ring-accent/45 bg-ring-background-warm",
  error: "border-customer-error/25 bg-customer-error/5",
};

export function CustomerNotice({ tone = "neutral", appearance = "text", className, children, ...props }: ComponentProps<"p"> & {
  tone?: Tone; appearance?: "text" | "panel";
}) {
  const Icon = noticeIcons[tone];
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      {...props}
      className={cn("text-sm leading-relaxed wrap-anywhere", feedbackTone({ tone }), appearance === "panel" &&
        cn("flex min-w-0 items-start gap-2.5 rounded-lg border px-3 py-2.5 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-200", noticeSurfaces[tone]), className)}
    >{appearance === "panel" ? <><Icon size={16} aria-hidden className="mt-0.5 shrink-0" /><span className="min-w-0">{children}</span></> : children}</p>
  );
}

export function CustomerLoading({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="grid gap-3 border-y border-customer-border/25 py-5 text-sm text-customer-muted">
      {children}
      <div aria-hidden className="grid gap-2">
        <Skeleton className="h-3 w-3/5 max-w-52" />
        <Skeleton className="h-3 w-2/5 max-w-36" />
      </div>
    </div>
  );
}

export function CustomerState({ title, titleRef, description, children, error = false, appearance = "inline", artwork }: {
  title: string;
  titleRef?: ComponentProps<"h2">["ref"];
  description?: ReactNode;
  children?: ReactNode;
  error?: boolean;
  appearance?: "inline" | "compact" | "story";
  artwork?: CustomerStateArtwork;
}) {
  if (appearance === "story") return (
    <CustomerStateMotion className="grid min-w-0 items-center gap-5 bg-ring-background-warm px-5 py-7 sm:px-9 sm:py-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] md:gap-9 lg:px-12">
      <div className="grid min-w-0 justify-items-start gap-3 sm:gap-4">
        <h2 data-state-part="heading" ref={titleRef} tabIndex={titleRef ? -1 : undefined}
          className="font-serif text-[1.875rem] leading-[1.13] text-customer-ink wrap-anywhere sm:text-[2.5rem]">{title}</h2>
        {description && <CustomerNotice data-state-part="description" role={error ? "alert" : undefined}
          className="max-w-[49ch] sm:text-base">{description}</CustomerNotice>}
        {children && <div data-state-part="actions" className="mt-1 flex min-w-0 max-w-full flex-wrap items-center gap-2">{children}</div>}
      </div>
      {artwork && <div data-state-part="illustration" className="justify-self-start md:justify-self-center">
        <CustomerStateIllustration artwork={artwork} />
      </div>}
    </CustomerStateMotion>
  );
  if (appearance === "compact") return (
    <CustomerStateMotion className="min-w-0 space-y-2 border-y border-customer-border/35 py-6 sm:py-8">
      <h2 data-state-part="heading" ref={titleRef} tabIndex={titleRef ? -1 : undefined}
        className={customerUi.sectionTitle}>{title}</h2>
      {description && <CustomerNotice data-state-part="description" role={error ? "alert" : undefined}
        className="max-w-prose">{description}</CustomerNotice>}
      {children && <div data-state-part="actions" className={cn(customerUi.actionArea, "pt-2")}>{children}</div>}
    </CustomerStateMotion>
  );
  return (
    <div className="min-w-0 space-y-3 border-y border-customer-border/30 py-6 sm:py-8">
      <h2 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className={customerUi.sectionTitle}>{title}</h2>
      {description && <CustomerNotice tone={error ? "error" : "neutral"} role={error ? "alert" : undefined}>{description}</CustomerNotice>}
      {children && <div className={customerUi.actionArea}>{children}</div>}
    </div>
  );
}

export function CustomerStatus({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex max-w-full items-center gap-2 text-sm leading-snug font-medium wrap-anywhere", feedbackTone({ tone }))}>
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
}

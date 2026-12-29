import type { ComponentProps, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import styles from "./customer-state.module.css";
import scene from "./customer-scene.module.css";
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
    <div role="status" className={styles.loading}>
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
  const story = appearance === "story";
  const subject = story && artwork !== "ring" ? artwork : undefined;
  const split = story ? title.lastIndexOf(" ") : -1;
  return <CustomerStateMotion className={styles.frame}>
    <div className={cn(styles.surface, subject && scene.hero)} data-layout={appearance} data-subject={subject}>
      {story && <CustomerStateIllustration artwork={artwork ?? "ring"} />}
      <div className={styles.copy}>
        <h2 data-state-part="heading" data-long={title.length > 22 || undefined} ref={titleRef} tabIndex={titleRef ? -1 : undefined}>
          {split > 0 ? <>{title.slice(0, split)} <em>{title.slice(split + 1)}</em></> : title}
        </h2>
        {description && <p data-state-part="description" role={error ? "alert" : "status"}>{description}</p>}
      </div>
      {children && <div data-state-part="actions" className={styles.actions}>{children}</div>}
    </div>
  </CustomerStateMotion>;
}

export function CustomerStatus({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex max-w-full items-center gap-2 text-sm leading-snug font-medium wrap-anywhere", feedbackTone({ tone }))}>
      <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
}

import type { ComponentProps, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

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

export function CustomerNotice({ tone = "neutral", className, ...props }: ComponentProps<"p"> & { tone?: Tone }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      {...props}
      className={cn("text-sm leading-relaxed wrap-anywhere", feedbackTone({ tone }), className)}
    />
  );
}

export function CustomerLoading({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="grid gap-3 border-y border-customer-border/25 py-5 text-sm text-customer-muted">
      {children}
      <div aria-hidden className="grid gap-2 motion-safe:animate-pulse">
        <div className="h-3 w-3/5 max-w-52 rounded-sm bg-customer-disabled" />
        <div className="h-3 w-2/5 max-w-36 rounded-sm bg-customer-disabled" />
      </div>
    </div>
  );
}

export function CustomerState({ title, titleRef, description, children, error = false }: {
  title: string;
  titleRef?: ComponentProps<"h2">["ref"];
  description?: ReactNode;
  children?: ReactNode;
  error?: boolean;
}) {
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

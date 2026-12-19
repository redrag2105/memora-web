import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";
import { customerUi } from "@/lib/ui/memora-tw";

const customerAction = cn(
  "max-w-full font-sans leading-snug font-semibold whitespace-normal wrap-anywhere focus-visible:ring-0 disabled:opacity-60",
  customerUi.focus,
);
const editorialAction = cn(customerAction,
  "editorial-action border-(--editorial-border) transition-[translate,box-shadow] duration-200");
const sculpturalAction = cn(customerAction, "group justify-between rounded-full border-transparent text-left font-bold transition-colors duration-200 ease-(--luminous-ease)");

const buttonStyles = cva(
  "inline-flex shrink-0 cursor-pointer select-none items-center justify-center whitespace-nowrap rounded-(--radius-action) border border-transparent bg-clip-padding text-sm font-medium outline-none transition-colors duration-150 motion-reduce:transition-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-60 [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        outline:
          "border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground",
        destructive:
          "bg-destructive/10 hover:bg-destructive/20 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/20 text-destructive focus-visible:border-destructive/40 dark:hover:bg-destructive/30",
        link: "text-primary underline-offset-4 hover:underline",
        "customer-primary": cn(customerAction, "bg-customer-ink text-txt-inverse hover:bg-ring-secondary active:bg-customer-ink/85"),
        "customer-purchase": cn(customerAction, "bg-(--luminous-purchase) text-white hover:bg-(--luminous-purchase-hover) active:bg-(--luminous-purchase-hover)"),
        "customer-secondary": cn(customerAction, "border-customer-border/65 bg-customer-elevated text-customer-ink hover:bg-customer-page active:bg-customer-disabled"),
        "customer-tertiary": cn(customerAction, "justify-start text-left text-customer-ink underline decoration-customer-border underline-offset-4 hover:bg-customer-disabled/55 hover:decoration-current active:bg-customer-disabled"),
        "customer-destructive": cn(customerAction, "bg-customer-error text-white hover:bg-customer-error/90 active:bg-customer-error/80 focus-visible:outline-customer-error"),
        "customer-danger-link": cn(customerAction, "justify-start text-left text-customer-error underline decoration-customer-error/45 underline-offset-4 hover:bg-customer-error/5 hover:decoration-current active:bg-customer-error/10 focus-visible:outline-customer-error"),
        "customer-icon": cn(customerAction, "text-customer-ink hover:bg-customer-disabled/55 active:bg-customer-disabled aria-pressed:border-customer-ink/40 aria-pressed:bg-customer-disabled"),
        "customer-inverse": cn(customerAction, "bg-customer-surface text-customer-ink hover:bg-white active:bg-customer-disabled focus-visible:outline-ring-accent-soft"),
        "customer-inverse-secondary": cn(customerAction, "border-txt-inverse/50 text-txt-inverse hover:border-txt-inverse/75 hover:bg-white/10 active:bg-white/15 focus-visible:outline-ring-accent-soft"),
        "editorial-ivory": cn(editorialAction, "editorial-action-ivory text-customer-ink"),
        "editorial-midnight": cn(editorialAction, "editorial-action-midnight text-txt-inverse"),
        "sculptural-porcelain": cn(sculpturalAction, "bg-(--luminous-porcelain) text-(--luminous-ocean) hover:bg-white"),
        "sculptural-creative": cn(sculpturalAction, "bg-(--luminous-ocean) text-(--luminous-porcelain) hover:bg-(--luminous-midnight)"),
        "sculptural-inverse": cn(sculpturalAction, "border-white/60 text-(--luminous-porcelain) hover:bg-white/12 focus-visible:outline-(--luminous-porcelain)"),
        "sculptural-studio": cn(customerAction, "rounded-xl bg-(--luminous-ocean) text-(--luminous-porcelain) hover:bg-(--luminous-midnight)"),
        "sculptural-utility": cn(customerAction, "group rounded-full text-(--luminous-ocean) hover:bg-ring-primary/7 active:bg-ring-primary/12"),
      },
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 px-2 text-xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 px-2.5 text-[0.8rem] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-8",
        "icon-xs":
          "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7",
        "icon-lg": "size-9",
        "customer-sm": "min-h-9 gap-1.5 px-3 py-1.5 text-[13px]",
        customer: "min-h-11 gap-2 px-4 py-2 text-sm",
        "customer-lg": "min-h-12 gap-2 px-5 py-2.5 text-[15px]",
        "customer-icon-sm": "size-9 p-0",
        "customer-icon": "size-11 p-0",
        sculptural: "min-h-13 gap-3 py-1.5 pr-1.5 pl-5 text-sm sm:min-h-14 sm:pl-6",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function buttonVariants(options?: Parameters<typeof buttonStyles>[0]) {
  return cn(buttonStyles(options));
}

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  children,
  disabled,
  pending,
  pendingLabel = "Working…",
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    pending?: boolean;
    pendingLabel?: React.ReactNode;
  }) {
  const Comp = asChild ? Slot.Root : "button";
  const showPending = !asChild && pending !== undefined;

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={buttonVariants({ variant, size, className })}
      disabled={disabled || (!asChild && pending) || undefined}
      aria-busy={showPending ? pending : undefined}
      {...props}
    >
      {showPending ? <span className="grid min-w-0">
        <span className={cn("col-start-1 row-start-1 flex min-w-0 items-center justify-center gap-2", pending && "invisible")}>
          {children}
        </span>
        <span className={cn("col-start-1 row-start-1 flex min-w-0 items-center justify-center gap-2", !pending && "invisible")}>
          <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
          {pendingLabel}
        </span>
      </span> : children}
    </Comp>
  );
}

export { Button, buttonVariants };

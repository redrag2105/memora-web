import { buttonVariants } from "@/components/ui/button";

export const actionClass = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit min-w-0 px-2" });
export const primaryAction = buttonVariants({ variant: "customer-primary", size: "customer", className: "w-fit min-w-0" });
export const secondaryAction = buttonVariants({ variant: "customer-secondary", size: "customer", className: "w-fit min-w-0" });
export const destructiveAction = buttonVariants({ variant: "customer-danger-link", size: "customer", className: "w-fit min-w-0 px-2" });

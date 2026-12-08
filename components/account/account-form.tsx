import type { ComponentProps } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export const accountPrimaryButton = buttonVariants({ variant: "customer-primary", size: "customer" });
export const accountTextButton = buttonVariants({ variant: "customer-tertiary", size: "customer", className: "w-fit px-1.5" });

export function AccountField({ label, className, ...props }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className={customerUi.label}>
      {label}
      <Input
        {...props}
        appearance="customer"
        className={cn(props.autoComplete === "one-time-code" && customerUi.otp, className)}
      />
    </label>
  );
}

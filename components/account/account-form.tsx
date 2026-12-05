import type { ComponentProps } from "react";

export const accountPrimaryButton = "rounded-full bg-ring-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-ring-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:cursor-wait disabled:opacity-60";
export const accountTextButton = "w-fit rounded-sm text-left text-sm font-semibold underline decoration-ring-primary/45 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary disabled:opacity-60";

export function AccountField({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      <input
        {...props}
        className="min-w-0 rounded-xl border border-ring-primary/20 bg-white px-3.5 py-3 text-base text-ring-primary outline-none focus:border-ring-primary focus:ring-1 focus:ring-ring-primary disabled:bg-ring-background"
      />
    </label>
  );
}

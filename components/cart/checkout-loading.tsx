import { Input } from "@/components/ui/input";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CheckoutFrame } from "./checkout-frame";

export function CheckoutLoading() {
  return <CheckoutFrame loading>
    <p role="status" className="sr-only">Preparing checkout…</p>
    <div className="grid gap-4 border-t border-customer-border/35 pt-4">
      <h2 className="font-semibold">Contact details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {["Full name", "Phone number", "Email address"].map((label, index) => <label key={label}
          className={cn(customerUi.label, index === 2 && "sm:col-span-2")}>
          {label}<Input appearance="customer" disabled />
        </label>)}
      </div>
      <fieldset disabled className="grid gap-2 sm:grid-cols-2">
        <legend className="pb-3 font-semibold">Receiving method</legend>
        {["Pick up at the store", "Home delivery"].map((label) => <label key={label}
          className="flex min-h-11 items-start gap-3 rounded-sm border border-customer-border/35 px-3 py-3 text-sm leading-snug">
          <input type="radio" className={customerUi.choice} />{label}
        </label>)}
      </fieldset>
    </div>
  </CheckoutFrame>;
}

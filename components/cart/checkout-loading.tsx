import { Input } from "@/components/ui/input";
import { customerUi } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";
import { CheckoutFrame } from "./checkout-frame";

export function CheckoutLoading() {
  return <CheckoutFrame loading>
    <p role="status" className="sr-only">Preparing checkout…</p>
    <div className="grid gap-4 border-t border-customer-border/35 pt-4">
      <h2 className="font-serif text-xl">Order details</h2>
      <fieldset disabled className="grid gap-2 sm:grid-cols-2">
        <legend className="pb-3 font-serif text-xl">Delivery</legend>
        {["Pick up at the store", "Home delivery"].map((label) => <label key={label}
          className="flex min-h-11 items-start gap-3 rounded-sm border border-customer-border/35 px-3 py-3 text-sm leading-snug">
          <input type="radio" className={customerUi.choice} />{label}
        </label>)}
      </fieldset>
      <div className="grid gap-4 border-t border-customer-border/25 pt-4 sm:grid-cols-2">
        <h3 className="font-serif text-xl sm:col-span-2">Recipient details</h3>
        {["Recipient name", "Phone number", "Email"].map((label, index) => <label key={label}
          className={cn(customerUi.label, index === 0 && "sm:col-span-2")}>
          {label}<Input appearance="customer" disabled />
        </label>)}
      </div>
    </div>
  </CheckoutFrame>;
}

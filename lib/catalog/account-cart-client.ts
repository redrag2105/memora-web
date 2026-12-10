import { z } from "zod";
import { accountCartAddReceiptSchema, type AccountCartAddSelection } from "./account-cart.ts";

const failure = z.object({ error: z.string().min(1).max(250), code: z.string().max(50) });

export class AccountCartAddError extends Error {
  readonly inspectCart: boolean;

  readonly code?: string;

  constructor(message: string, inspectCart: boolean, code?: string) {
    super(message);
    this.inspectCart = inspectCart;
    this.code = code;
  }
}

export async function addAccountCartItem(selection: AccountCartAddSelection, signal: AbortSignal) {
  const uncertain = new AccountCartAddError("The ring could not be confirmed. Check your cart before trying again.", true);
  signal.throwIfAborted();
  const response = await fetch("/api/account/cart/items", {
    method: "POST", signal, credentials: "same-origin", cache: "no-store", redirect: "error",
    headers: { "Content-Type": "application/json" }, body: JSON.stringify(selection),
  }).catch(() => { throw uncertain; });
  const body: unknown = await response.json().catch(() => null);
  signal.throwIfAborted();
  if (response.status !== 201) {
    const issue = failure.safeParse(body);
    if (issue.success) throw new AccountCartAddError(issue.data.error, issue.data.code === "uncertain", issue.data.code);
    throw uncertain;
  }
  const result = accountCartAddReceiptSchema.safeParse(body);
  if (!result.success) throw uncertain;
  return result.data;
}

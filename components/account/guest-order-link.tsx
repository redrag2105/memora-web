"use client";

import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { useOrderWritesBlocked } from "./orders/order-write-scope";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { guestLinkView, guestOrderLinkPath } from "@/lib/guest-order-link";
import { accountSignInHref } from "@/lib/account-destination";

type Review = Extract<z.output<typeof guestLinkView>, { state: "review" }>;
const responseError = z.object({ error: z.string().min(1).max(300) });
const uncertain = "The link could not be confirmed. Check its status before trying again.";

export function GuestOrderLink({ recoverOnly, orderId, done, panelClass, buttonClass }: {
  recoverOnly: boolean; orderId?: string; done: () => void; panelClass: string; buttonClass: string;
}) {
  const writesBlocked = useOrderWritesBlocked();
  const [pending, setPending] = useState<"review" | "link">();
  const [review, setReview] = useState<Review>();
  const [error, setError] = useState<{ message: string; status?: number }>();
  const active = useRef<AbortController | null>(null);

  const load = useCallback(async (mode: "review" | "link", quiet = false, reviewed?: Review) => {
    if (active.current || (reviewed && writesBlocked)) return;
    const controller = new AbortController();
    active.current = controller;
    if (!quiet) {
      setPending(mode);
      setError(undefined);
    }
    try {
      const response = await fetch(guestOrderLinkPath, {
        cache: "no-store", credentials: "same-origin", redirect: "error", signal: controller.signal,
        ...(reviewed && { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ review: reviewed.review, confirm: true }) }),
      });
      const payload: unknown = await response.json();
      controller.signal.throwIfAborted();
      if (!response.ok) {
        if (!quiet) {
          setReview(undefined);
          setError({ message: responseError.safeParse(payload).data?.error ?? uncertain, status: response.status });
        }
        return;
      }
      const result = guestLinkView.parse(payload);
      if (result.state === "linked") done();
      else if (!quiet) setReview(result);
    } catch {
      if (!controller.signal.aborted && !quiet) {
        setReview(undefined);
        setError({ message: uncertain });
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (!controller.signal.aborted && !quiet) setPending(undefined);
    }
  }, [done, writesBlocked]);

  useEffect(() => {
    if (recoverOnly) void load("review", true);
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [recoverOnly, load]);

  if (recoverOnly) return null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (review && new FormData(event.currentTarget).get("confirm") === "link") void load("link", false, review);
  }

  return (
    <section className={panelClass} aria-labelledby="guest-order-link-title" aria-busy={Boolean(pending)}>
      <h3 id="guest-order-link-title" className="text-lg font-semibold">Link guest orders to your account</h3>
      <p className="mt-2 text-sm">After linking, open these orders from your signed-in account. Guest email access for these orders will end.</p>
      {error && <p className="mt-3 text-sm text-red-800 wrap-anywhere" role="alert">{error.message}</p>}
      {review ? (
        <form className="mt-4 grid gap-3" onSubmit={submit}>
          <dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold">Verified guest email</dt><dd className="wrap-anywhere">{review.guestEmail}</dd></div>
            <div><dt className="font-semibold">Signed-in account</dt><dd className="wrap-anywhere">{review.accountEmail}</dd></div>
          </dl>
          <label className="flex items-start gap-2 text-sm">
            <input name="confirm" type="checkbox" required value="link" disabled={Boolean(pending)}
              className="mt-0.5 size-4 shrink-0 accent-ring-primary" />
            <span>Link the orders for this guest email to the signed-in account shown above.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={buttonClass} disabled={Boolean(pending) || writesBlocked}>{pending === "link" ? "Linking orders…" : "Link guest orders"}</button>
            <button type="button" className={buttonClass} disabled={Boolean(pending)} onClick={() => setReview(undefined)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {error?.status === 401 && <Link href={accountSignInHref(`/order-status?${new URLSearchParams({
            view: "guest", ...(orderId && { order: orderId }),
          })}`)} className={buttonClass}>Sign in</Link>}
          <button type="button" className={buttonClass} disabled={Boolean(pending)} onClick={() => void load("review")}>
            {pending === "review" ? "Checking…" : error ? "Check link status" : "Review account link"}
          </button>
        </div>
      )}
    </section>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { addGuestCartItem, GuestCartRequestError } from "@/lib/catalog/guest-cart-client";
import { ensureGuestSession, getGuestSessionChannel, guestSessionChanged } from "@/lib/guest-session-client";

type Status = { phase: "idle" | "pending" | "added" } | { phase: "error"; message: string; inspectCart: boolean };

export function AddToGuestCart({ templateCode, variantId, targetSize }: {
  templateCode: string;
  variantId: string;
  targetSize: number;
}) {
  const request = useRef<AbortController | null>(null);
  const [state, setState] = useState<Status>({ phase: "idle" });
  useEffect(() => {
    const channel = getGuestSessionChannel();
    function onSessionChange(event: MessageEvent<unknown>) {
      if (event.data === guestSessionChanged) {
        request.current?.abort();
        request.current = null;
        setState({ phase: "idle" });
      }
    }
    channel?.addEventListener("message", onSessionChange);
    return () => {
      channel?.removeEventListener("message", onSessionChange);
      request.current?.abort();
      request.current = null;
    };
  }, []);

  async function add() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setState({ phase: "pending" });
    try {
      await ensureGuestSession(controller.signal);
      await addGuestCartItem({ templateCode, variantId, targetSize }, controller.signal);
      if (request.current === controller) setState({ phase: "added" });
    } catch (error) {
      if (request.current !== controller || controller.signal.aborted) return;
      const inspectCart = error instanceof GuestCartRequestError &&
        ["uncertain", "guest-expired"].includes(error.code);
      setState({
        phase: "error",
        message: error instanceof GuestCartRequestError ? error.message : "The guest session is temporarily unavailable.",
        inspectCart,
      });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-4">
        {state.phase === "added" ? (
          <span role="status" className="text-sm font-semibold">Ring added to guest cart.</span>
        ) : state.phase !== "error" || !state.inspectCart ? (
          <button
            type="button"
            onClick={add}
            disabled={state.phase === "pending"}
            className="rounded-full border border-ring-primary/25 bg-white px-5 py-2.5 text-sm font-semibold hover:bg-ring-background focus-visible:outline-2 focus-visible:outline-ring-primary disabled:opacity-60"
          >
            {state.phase === "pending" ? "Adding ring…" : "Add to guest cart"}
          </button>
        ) : null}
        <Link href="/collection/guest-cart" className="text-sm font-semibold underline decoration-ring-primary/35 underline-offset-4">
          View guest cart
        </Link>
      </div>
      {state.phase === "error" && <p className="mt-3 text-sm text-red-800" role="alert">{state.message}</p>}
    </div>
  );
}

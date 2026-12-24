"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { z } from "zod";
import { accountClient, getAccountSessionChannel, withAccountSessionLock } from "@/lib/account-client";
import { getGuestSessionChannel } from "@/lib/guest-session-client";
import { consultationClaimHeader, consultationClaimKey, consultationClaimPreview, consultationClaimResult, consultationOwnerChanged } from "@/lib/consultation-claim";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const guestPath = "/api/guest/consultation/claim";
const accountPath = "/api/account/consultation/claim";
const fetchOptions = { credentials: "same-origin", cache: "no-store", redirect: "error" } as const;
const accountProof = z.object({ key: consultationClaimKey });
const responseError = z.object({ error: z.string().max(250) });
const unavailable = "Guest conversations could not be checked.";
const uncertain = "The move could not be confirmed. Check your account and guest conversations before trying again.";

export function GuestConsultationTransfer({ refresh, className, buttonClass, concierge = false }: {
  refresh: () => Promise<void>; className: string; buttonClass: string; concierge?: boolean;
}) {
  const title = useId();
  const [review, setReview] = useState<{ command: string; count: number }>();
  const [pending, setPending] = useState<"check" | "move">();
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function run(action: "check" | "move") {
    if (active.current || (action === "move" && !review)) return;
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setPending(action);
    setFeedback(undefined);
    setReview(undefined);

    try {
      if (action === "check") {
        const readProof = () => fetch(accountPath, { ...fetchOptions, signal });
        let accountResponse = await readProof();
        if (accountResponse.status === 401 && (await accountClient.recoverSession()).state === "signed-in") {
          signal.throwIfAborted();
          accountResponse = await readProof();
        }
        if (!accountResponse.ok) throw new Error(unavailable);
        const { key } = accountProof.parse(await accountResponse.json());
        const response = await fetch(guestPath, { ...fetchOptions, signal });
        if (!response.ok) throw new Error(unavailable);
        const { count, revision } = consultationClaimPreview.parse(await response.json());
        signal.throwIfAborted();
        if (count && revision) setReview({ command: `${key}.${revision}`, count });
        else setFeedback({ message: "There are no guest conversations to move from this browser." });
      } else if (review) {
        const move = async () => {
          signal.throwIfAborted();
          const options = { ...fetchOptions, method: "POST", signal, headers: { [consultationClaimHeader]: review.command } };
          const stage = await fetch(guestPath, options);
          if (stage.status !== 204) return stage;
          return fetch(accountPath, options);
        };
        const response = await withAccountSessionLock(async () => navigator.locks
          ? await navigator.locks.request("memora-guest-session", { signal }, move)
          : move());
        const payload: unknown = await response.json().catch(() => null);
        signal.throwIfAborted();
        if (!response.ok) {
          setFeedback({ message: responseError.safeParse(payload).data?.error ?? uncertain, error: true });
          return;
        }
        const { count } = consultationClaimResult.parse(payload);
        if (count !== review.count) throw new Error(uncertain);
        setFeedback({ message: `${count} ${count === 1 ? "conversation moved" : "conversations moved"} to your account.` });
        getAccountSessionChannel()?.postMessage(consultationOwnerChanged);
        getGuestSessionChannel()?.postMessage(consultationOwnerChanged);
        window.dispatchEvent(new Event(consultationOwnerChanged));
        await refresh();
      }
    } catch {
      if (!signal.aborted) setFeedback({ message: action === "move" ? uncertain : unavailable, error: true });
    } finally {
      if (active.current === controller) active.current = null;
      if (!signal.aborted) setPending(undefined);
    }
  }

  return (
    <section className={className} aria-labelledby={title} aria-busy={Boolean(pending)}>
      {concierge ? <h3 id={title} className="flex items-center gap-2 font-semibold">
        <ArrowRightLeft size={16} className="shrink-0 text-customer-warning" aria-hidden /> Move guest conversations
      </h3> : <h2 id={title} className="text-lg font-semibold">Guest conversations</h2>}
      <p className={cn("mt-2 text-sm leading-relaxed", concierge && "text-customer-muted")}>Move conversations from this browser’s guest session to your signed-in account.</p>
      {feedback && <p className="mt-3 text-sm" role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
      {pending && <p className="mt-3 text-sm" role="status">{pending === "move" ? "Moving conversations…" : "Checking guest conversations…"}</p>}
      <div className={cn("flex flex-wrap gap-2", concierge ? "mt-3" : "mt-4")}>
        {review ? (
          <AlertDialog>
            <AlertDialogTrigger asChild><button type="button" className={buttonClass}>Move {review.count} {review.count === 1 ? "conversation" : "conversations"}</button></AlertDialogTrigger>
            <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-sm">
              <AlertDialogHeader>
                <AlertDialogTitle>Move guest conversations?</AlertDialogTitle>
                <AlertDialogDescription>All conversations in this guest session will move to your signed-in account. You’ll continue them from your account.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => void run("move")}>Move conversations</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : <button type="button" className={buttonClass} disabled={Boolean(pending)} onClick={() => void run("check")}>Check for guest conversations</button>}
      </div>
    </section>
  );
}

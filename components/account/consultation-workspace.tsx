"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AccountConsultation } from "@/components/account/account-consultation";
import { accountClient } from "@/lib/account-client";

type Audience = "account" | "guest";

const accessLink = "rounded-full border border-transparent px-4 py-2 text-sm font-semibold no-underline hover:border-ring-primary/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-primary aria-[current=page]:border-ring-primary/20 aria-[current=page]:bg-white";

export function ConsultationWorkspace({ view, accountEnabled, guestEnabled }: {
  view?: Audience;
  accountEnabled: boolean;
  guestEnabled: boolean;
}) {
  const bothEnabled = accountEnabled && guestEnabled;
  const resolveDefault = bothEnabled && !view;
  const [sessionAudience, setSessionAudience] = useState<Audience | "unavailable">();
  const audience = view ?? (resolveDefault ? sessionAudience : guestEnabled ? "guest" : "account");

  useEffect(() => {
    if (!resolveDefault) return;
    let active = true;
    // The account cookie is scoped to /api/account. Resolve the view through that existing session API.
    void accountClient.session().then(
      (session) => { if (active) setSessionAudience(session.state === "signed-in" ? "account" : "guest"); },
      () => { if (active) setSessionAudience("unavailable"); },
    );
    return () => { active = false; };
  }, [resolveDefault]);

  return (
    <>
      {bothEnabled && (
        <nav aria-label="Consultation access" className="mt-5 flex flex-wrap gap-2">
          <Link href="/consultation?view=guest" prefetch={false}
            aria-current={audience === "guest" ? "page" : undefined} className={accessLink}>As a guest</Link>
          <Link href="/consultation?view=account" prefetch={false}
            aria-current={audience === "account" ? "page" : undefined} className={accessLink}>With your account</Link>
        </nav>
      )}
      {audience === "unavailable" && <p className="mt-6 text-sm" role="alert">We couldn’t check your account. Choose how to continue.</p>}
      {audience && audience !== "unavailable" && (
        <AccountConsultation key={audience} audience={audience} canMoveGuest={audience === "account" && guestEnabled} />
      )}
      {!audience && <p className="mt-6 text-sm" role="status">Checking consultation access…</p>}
    </>
  );
}

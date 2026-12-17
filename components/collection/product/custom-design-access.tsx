"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AccountRequestError, withCurrentAccountSession } from "@/lib/account-client";
import { accountSignInHref } from "@/lib/account-destination";
import { Button } from "@/components/ui/button";
import styles from "./preset-product.module.css";

export function CustomDesignAccess({ destination, children }: { destination: string; children: ReactNode }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"checking" | "ready" | "unavailable">("checking");

  useEffect(() => {
    let current = true;
    const signIn = () => { if (current) router.replace(accountSignInHref(destination)); };
    void withCurrentAccountSession(async (session) => {
      if (!current) return;
      if (session.state === "signed-in") setStatus("ready");
      else signIn();
    }).catch((error: unknown) => {
      if (error instanceof AccountRequestError && error.status === 401) signIn();
      else if (current) setStatus("unavailable");
    });
    return () => { current = false; };
  }, [attempt, destination, router]);

  if (status === "ready") return children;
  return <main className={`${styles.boutique} ${styles.referencePage}`}>
    <div className={styles.referenceInner}>
      {status === "checking" ? <p role="status">Checking your account…</p> : <>
        <p role="alert">We couldn’t check your account. Try again to open the design reference.</p>
        <Button type="button" size="customer" variant="customer-secondary" className="mt-3"
          onClick={() => { setStatus("checking"); setAttempt((previous) => previous + 1); }}>Try again</Button>
      </>}
    </div>
  </main>;
}

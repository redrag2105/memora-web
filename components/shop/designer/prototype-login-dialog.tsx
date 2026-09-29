"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole, X } from "lucide-react";
import {
  signInPrototypeCustomer,
  type PrototypeCustomerSession,
} from "@/lib/prototype/auth";
import { tw } from "@/lib/ui/bioring-tw";
import { useDialogScrollLock } from "@/lib/ui/use-dialog-scroll-lock";
import { cn } from "@/lib/utils";
import { pressable } from "./constants";

type PrototypeLoginDialogProps = {
  onClose: () => void;
  onSuccess: (session: PrototypeCustomerSession) => void;
};

export function PrototypeLoginDialog({
  onClose,
  onSuccess,
}: PrototypeLoginDialogProps) {
  useDialogScrollLock();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    try {
      onSuccess(signInPrototypeCustomer(email, password));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Login failed.");
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ring-secondary/48 p-3 backdrop-blur-[5px] sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Log in to create an Order"
        className="relative w-full max-w-md overflow-hidden rounded-[1.75rem] border border-ring-accent/20 bg-ring-background p-6 shadow-[0_28px_90px_rgba(10,21,25,0.24)] sm:p-8"
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_85%_0%,rgba(201,173,122,0.15),transparent_62%)]"
          aria-hidden
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close login"
          className={cn(
            pressable,
            "absolute top-4 right-4 z-10 grid size-9 place-items-center rounded-full border border-ring-accent/20 text-shop-muted hover:border-ring-accent/55 hover:text-ring-primary",
          )}
        >
          <X size={16} />
        </button>

        <form onSubmit={handleSubmit} className="relative">
          <span className="grid size-11 place-items-center rounded-xl bg-ring-accent/12 text-ring-primary">
            <LockKeyhole size={19} />
          </span>
          <p className={cn(tw.label, "mt-5 text-ring-accent")}>
            Customer login
          </p>
          <h2 className="mt-3 pr-8 font-serif text-3xl font-medium text-ring-primary">
            Log in to <span className={tw.titleAccent}>create your Order</span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-shop-body">
            Orders require a customer account. This prototype stores a mock
            login in a browser cookie and contacts no authentication API.
          </p>

          <label className="mt-6 block">
            <span className="font-sans text-[10px] tracking-[0.18em] text-shop-muted uppercase">
              Email
            </span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
              className="mt-2 w-full rounded-xl border border-ring-primary/12 bg-white/65 px-4 py-3 text-sm text-ring-primary transition outline-none focus:border-ring-accent/65 focus:ring-2 focus:ring-ring-accent/12"
            />
          </label>
          <label className="mt-4 block">
            <span className="font-sans text-[10px] tracking-[0.18em] text-shop-muted uppercase">
              Password
            </span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="Enter any password for the prototype"
              className="mt-2 w-full rounded-xl border border-ring-primary/12 bg-white/65 px-4 py-3 text-sm text-ring-primary transition outline-none focus:border-ring-accent/65 focus:ring-2 focus:ring-ring-accent/12"
            />
          </label>

          {error ? (
            <p role="alert" className="mt-4 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className={cn(
              tw.btnPrimary,
              pressable,
              "mt-6 inline-flex w-full items-center justify-center gap-2 px-6 py-3.5",
            )}
          >
            Log in and create Order
            <ArrowRight size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}

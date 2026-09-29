"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  LockKeyhole,
  PackageSearch,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import { PrototypeLoginDialog } from "@/components/shop/designer/prototype-login-dialog";
import { AccountFooter } from "@/components/account/account-footer";
import { Navbar } from "@/components/ui/navbar";
import {
  getPrototypeCustomerSession,
  PROTOTYPE_SESSION_UPDATED_EVENT,
  type PrototypeCustomerSession,
} from "@/lib/prototype/auth";
import {
  loadPrototypeSavedCart,
  PROTOTYPE_CART_UPDATED_EVENT,
} from "@/lib/prototype/cart";
import { tw } from "@/lib/ui/bioring-tw";
import { cn } from "@/lib/utils";

export default function ProfilePage() {
  const [session, setSession] = useState<PrototypeCustomerSession | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [loginOpen, setLoginOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      if (cancelled) return;
      setSession(getPrototypeCustomerSession());
      setCartCount(loadPrototypeSavedCart().length);
    };
    queueMicrotask(refresh);
    window.addEventListener(PROTOTYPE_SESSION_UPDATED_EVENT, refresh);
    window.addEventListener(PROTOTYPE_CART_UPDATED_EVENT, refresh);
    return () => {
      cancelled = true;
      window.removeEventListener(PROTOTYPE_SESSION_UPDATED_EVENT, refresh);
      window.removeEventListener(PROTOTYPE_CART_UPDATED_EVENT, refresh);
    };
  }, []);

  return (
    <main id="top" className="min-h-screen bg-[#f8f4ed] text-ring-primary">
      <Navbar />
      <div className="mx-auto w-full max-w-6xl px-5 pt-32 pb-16 sm:px-8 sm:pt-40">
        <div className="mb-9 border-b border-ring-primary/8 pb-9 sm:mb-12 sm:pb-12">
          <p className={cn(tw.label, "text-ring-accent")}>Account</p>
          <h1 className="mt-3 font-serif text-5xl leading-none sm:text-7xl">
            My BioRing
          </h1>
        </div>
        <div className="grid gap-6 lg:grid-cols-[0.78fr_1.22fr]">
          <section className="relative overflow-hidden rounded-[2rem] border border-ring-primary/10 bg-ring-primary p-7 text-white shadow-[0_28px_80px_rgba(10,21,25,0.16)] sm:p-9">
            <div
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_5%,rgba(201,173,122,0.25),transparent_36%)]"
              aria-hidden
            />
            <div className="relative">
              <span className="grid size-18 place-items-center rounded-full border border-ring-accent-soft/30 bg-white/8 font-serif text-3xl text-ring-accent-soft uppercase">
                {session ? session.email.slice(0, 1) : <UserRound size={27} />}
              </span>
              <p className={cn(tw.label, "mt-7 text-ring-accent-soft")}>
                Customer profile
              </p>
              <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">
                {session ? "Your BioRing account" : "Guest profile"}
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-white/58">
                {session
                  ? "Your details and shortcuts in one place."
                  : "Save designs without an account. Log in when you create an Order."}
              </p>

              <dl className="mt-8 divide-y divide-white/10 border-y border-white/10">
                <div className="flex items-center justify-between gap-4 py-4">
                  <dt className="text-xs text-white/45">Email</dt>
                  <dd className="max-w-[70%] truncate text-sm">
                    {session?.email ?? "Not logged in"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4 py-4">
                  <dt className="text-xs text-white/45">Status</dt>
                  <dd className="flex items-center gap-2 text-sm text-ring-accent-soft">
                    <LockKeyhole size={14} />
                    {session ? "Signed in" : "Guest"}
                  </dd>
                </div>
              </dl>

              {!session ? (
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  className={cn(
                    tw.btnPrimary,
                    "mt-7 inline-flex w-full items-center justify-center gap-2 px-6 py-3.5",
                  )}
                >
                  Log in
                  <ArrowRight size={15} />
                </button>
              ) : null}
            </div>
          </section>

          <section className="rounded-[2rem] border border-ring-primary/10 bg-white/65 p-7 shadow-[0_24px_70px_rgba(10,21,25,0.07)] sm:p-9">
            <p className={cn(tw.label, "text-ring-accent")}>Account hub</p>
            <h2 className="mt-3 font-serif text-4xl sm:text-5xl">Overview</h2>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <ProfileDestination
                href="/order-status"
                icon={<PackageSearch size={22} />}
                label="Orders"
                title="View your Orders"
                description="See every Order and its current atelier stage."
                meta={session ? "Account Orders" : "Sample Orders available"}
              />
              <ProfileDestination
                href="/cart"
                icon={<ShoppingBag size={22} />}
                label="Cart"
                title="Open your cart"
                description="Continue with items saved in this browser."
                meta={`${cartCount} ${cartCount === 1 ? "item" : "items"}`}
              />
            </div>
          </section>
        </div>
      </div>
      <AccountFooter />

      {loginOpen ? (
        <PrototypeLoginDialog
          onClose={() => setLoginOpen(false)}
          onSuccess={(nextSession) => {
            setSession(nextSession);
            setLoginOpen(false);
          }}
        />
      ) : null}
    </main>
  );
}

function ProfileDestination({
  href,
  icon,
  label,
  title,
  description,
  meta,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  title: string;
  description: string;
  meta: string;
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-64 flex-col rounded-3xl border border-ring-primary/9 bg-ring-background/72 p-6 transition-all duration-300 hover:-translate-y-1 hover:border-ring-accent/50 hover:bg-white hover:shadow-[0_20px_50px_rgba(10,21,25,0.08)]"
    >
      <div className="flex items-center justify-between">
        <span className="grid size-11 place-items-center rounded-xl bg-ring-accent/12 text-ring-primary">
          {icon}
        </span>
        <ArrowRight
          size={18}
          className="text-ring-accent transition-transform group-hover:translate-x-1"
        />
      </div>
      <p className={cn(tw.label, "mt-8 text-ring-accent")}>{label}</p>
      <h3 className="mt-2 font-serif text-2xl">{title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-shop-muted">
        {description}
      </p>
      <p className="mt-5 border-t border-ring-primary/8 pt-4 text-xs text-ring-primary/60">
        {meta}
      </p>
    </Link>
  );
}

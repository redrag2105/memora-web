"use client";

import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  PackageSearch,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import { GuestContactFields } from "@/components/account/guest-contact-fields";
import { toast } from "sonner";
import { AccountFooter } from "@/components/account/account-footer";
import { Navbar } from "@/components/ui/navbar";
import {
  loadGuestContact,
  saveGuestContact,
  EMPTY_GUEST_CONTACT,
  type GuestContact,
} from "@/lib/prototype/guest-contact";
import {
  loadPrototypeSavedCart,
  PROTOTYPE_CART_UPDATED_EVENT,
} from "@/lib/prototype/cart";
import { tw } from "@/lib/ui/memora-tw";
import { cn } from "@/lib/utils";

export function GuestProfile({ accountEnabled }: { accountEnabled: boolean }) {
  const [contact, setContact] = useState<GuestContact>(EMPTY_GUEST_CONTACT);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      if (cancelled) return;
      setCartCount(loadPrototypeSavedCart().length);
    };
    queueMicrotask(() => {
      if (!cancelled) setContact(loadGuestContact() ?? EMPTY_GUEST_CONTACT);
    });
    queueMicrotask(refresh);
    window.addEventListener(PROTOTYPE_CART_UPDATED_EVENT, refresh);
    return () => {
      cancelled = true;
      window.removeEventListener(PROTOTYPE_CART_UPDATED_EVENT, refresh);
    };
  }, []);

  const saveDetails = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      setContact(saveGuestContact(contact));
      toast.success("Contact details saved");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save your details in this browser.",
      );
    }
  };

  return (
    <main id="top" className="min-h-screen bg-[#f8f4ed] text-ring-primary">
      <Navbar />
      <div className="mx-auto w-full max-w-6xl px-5 pt-24 pb-16 sm:px-8 sm:pt-28">
        <div className="mb-9 border-b border-ring-primary/8 pb-9 sm:mb-12 sm:pb-12">
          <p className={cn(tw.label, "text-ring-accent")}>Your space</p>
          <h1 className="mt-3 font-serif text-5xl leading-none sm:text-7xl">
            My Memora
          </h1>
        </div>
        <div className="grid gap-6 lg:grid-cols-[0.78fr_1.22fr]">
          <section className="relative overflow-hidden rounded-[2rem] border border-ring-primary/10 bg-white/72 p-7 text-ring-primary shadow-[0_28px_80px_rgba(10,21,25,0.08)] sm:p-9">
            <div
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_5%,rgba(201,173,122,0.25),transparent_36%)]"
              aria-hidden
            />
            <div className="relative">
              <span className="grid size-18 place-items-center rounded-full border border-ring-accent/30 bg-ring-accent/10 font-serif text-3xl text-ring-primary uppercase">
                {contact.name ? (
                  contact.name.slice(0, 1)
                ) : (
                  <UserRound size={27} />
                )}
              </span>
              <p className={cn(tw.label, "mt-7 text-ring-accent")}>
                Contact details
              </p>
              <h1 className="mt-3 font-serif text-4xl leading-tight sm:text-5xl">
                Your details
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-shop-muted">
                Shop and manage your rings as a guest. Save your contact details
                in this browser to fill your next checkout.
              </p>
              <form onSubmit={saveDetails} className="mt-7">
                <GuestContactFields contact={contact} onChange={setContact} />
                <button
                  type="submit"
                  className={cn(
                    tw.btnPrimary,
                    "mt-7 inline-flex w-full items-center justify-center gap-2 px-6 py-3.5",
                  )}
                >
                  Save details
                  <ArrowRight size={15} />
                </button>
              </form>
            </div>
          </section>

          <section className="rounded-[2rem] border border-ring-primary/10 bg-white/65 p-7 shadow-[0_24px_70px_rgba(10,21,25,0.07)] sm:p-9">
            <p className={cn(tw.label, "text-ring-accent")}>My Memora</p>
            <h2 className="mt-3 font-serif text-4xl sm:text-5xl">Overview</h2>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <ProfileDestination
                href="/order-status"
                icon={<PackageSearch size={22} />}
                label="Orders"
                title="View your Orders"
                description="See every Order and its current atelier stage."
                meta="Orders saved in this browser"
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
            {accountEnabled && (
              <Link
                href="/account"
                prefetch={false}
                className="mt-6 inline-flex items-center gap-2 rounded-sm text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring-accent"
              >
                Account <ArrowRight size={15} aria-hidden />
              </Link>
            )}
          </section>
        </div>
      </div>
      <AccountFooter />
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

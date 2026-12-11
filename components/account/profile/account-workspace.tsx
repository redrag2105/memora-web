"use client";

import { ArrowLeft, ChevronRight, LogOut } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { CustomerPageHeading } from "@/components/ui/customer-page";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { accountMonogram, applyLatestProfileFields, editProfileField, profileSection, reviewProfileDraft, startProfileDraft,
  type ProfileDraft, type ProfilePatch, type ProfileSection } from "@/lib/account-profile-edit";
import type { SettledAccountSession } from "@/lib/account-client";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { accountDestinations } from "@/lib/ui/profile-destinations";
import { cn } from "@/lib/utils";
import { GuestOrderSyncLink } from "../guest-order-sync";
import { useDirtyOrderNavigation as useDirtyNavigation } from "../orders/use-dirty-order-navigation";
import { AccountSecurity, profileDialogMotion, type ProfileSecurityAction } from "./account-security";
import { AccountWorkspaceShell, profileHeadingClass } from "./account-workspace-shell";
import { PersonalDetails } from "./personal-details";

type Account = Extract<SettledAccountSession, { state: "signed-in" }>["account"];
export type WorkspaceFeedback = { kind: "error" | "status"; message: string; action?: string };
const navigationRow = "group relative flex min-h-12 w-full min-w-0 cursor-pointer items-center justify-between gap-2 px-5 py-2.5 text-left text-sm leading-snug font-medium text-customer-muted outline-none transition-colors duration-150 hover:bg-ring-accent/10 hover:text-customer-ink active:bg-ring-accent/15 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-customer-ink md:px-7 lg:px-9";
const navArrow = "size-4 shrink-0 transition-transform duration-150 motion-safe:group-hover:translate-x-0.5";

function selectedSection(): ProfileSection {
  const sections = new URLSearchParams(window.location.search).getAll("section");
  return sections.length === 1 ? profileSection(sections[0]) : "account";
}

function AccountSidebar({ account, consultationEnabled, view, pending, blocked, logoutError, heading, onView, onLogout }: {
  account: Account; consultationEnabled: boolean; view: ProfileSection; pending: string | null; blocked: boolean; logoutError?: string;
  heading: React.RefObject<HTMLHeadingElement | null>;
  onView: (view: ProfileSection, trigger: HTMLButtonElement) => void; onLogout: () => void;
}) {
  const monogram = accountMonogram(account.fullName);
  const selected = view === "security" ? "security" : "details";

  function item(section: "details" | "security", label: string) {
    const active = selected === section;
    return <button type="button" aria-current={active ? "location" : undefined} data-profile-nav={section}
      disabled={Boolean(pending)} onClick={(event) => onView(section, event.currentTarget)}
      className={cn(navigationRow, "md:aria-[current=location]:bg-ring-accent/13 md:aria-[current=location]:font-semibold md:aria-[current=location]:text-customer-ink")}>
      <span aria-hidden className={cn("pointer-events-none absolute top-1/2 left-0 hidden h-0.5 w-7 origin-left -translate-y-1/2 bg-ring-accent transition-transform duration-[280ms] ease-out motion-reduce:transition-none md:block",
        active ? "scale-x-100" : "scale-x-0")} />
      <span className={cn("transition-transform duration-200 motion-reduce:transition-none", active && "md:motion-safe:translate-x-2")}>{label}</span>
      <ChevronRight className={cn(navArrow, "md:hidden")} aria-hidden />
    </button>;
  }

  return <>
    <div className="px-5 md:px-7 lg:px-9">
      <p className="mb-2 text-[11px] font-semibold tracking-[.19em] text-customer-muted uppercase">Your account</p>
      <h1 ref={heading} tabIndex={-1} className="font-serif text-[2.625rem] leading-[1.12] outline-none md:hidden">My Memora</h1>
      <h2 className="hidden font-serif text-[2.625rem] leading-[1.12] md:block">My Memora</h2>
      <div className="mt-6 flex min-w-0 items-center gap-3 border-b border-customer-border/35 pb-6" data-account-identity="">
        {monogram && <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full border border-ring-accent/30 bg-ring-accent/16 font-serif text-xl">{monogram}</span>}
        <div className="min-w-0">
          <p className="text-sm leading-snug font-medium wrap-anywhere">{account.fullName}</p>
          <p className="mt-1 text-xs leading-snug wrap-anywhere text-customer-muted">{account.email}</p>
        </div>
      </div>
    </div>
    <nav className="mt-3" aria-label="Your account">
      {item("details", "Personal details")}
      {accountDestinations(consultationEnabled).map(({ title, href }) => <StorefrontLink key={href}
        href={href} prefetch={title === "Consultation" ? false : undefined} className={navigationRow}>
        <span>{title}</span><ChevronRight className={navArrow} aria-hidden />
      </StorefrontLink>)}
      {item("security", "Security & privacy")}
    </nav>
    <div className="mx-5 mt-4 border-t border-customer-border/35 pt-3 md:mx-7 lg:mx-9">
      <Button type="button" variant="customer-tertiary" size="customer" className="px-0.5 font-medium no-underline" disabled={blocked}
        pending={pending === "logout"} pendingLabel="Signing out…" onClick={onLogout}><LogOut aria-hidden /> Sign out</Button>
      {logoutError && <CustomerNotice tone="error" className="mt-2">{logoutError}</CustomerNotice>}
    </div>
  </>;
}

export function AccountWorkspace({ account, consultationEnabled, initialView, pending, checkingIdentity, checkingSession, sessionError, feedback, focusOnEntry,
  onClear, onRetry, onSave, onSecurity, onLogout }: {
  account: Account; consultationEnabled: boolean; initialView: ProfileSection; pending: string | null; checkingIdentity: boolean; checkingSession: boolean;
  sessionError: string; feedback: WorkspaceFeedback | null; focusOnEntry: boolean; onClear: () => void; onRetry: () => void;
  onSave: (patch: ProfilePatch) => Promise<boolean>; onSecurity: (action: ProfileSecurityAction, form: HTMLFormElement) => Promise<boolean>; onLogout: () => void;
}) {
  const [view, setView] = useState<ProfileSection>(initialView);
  const [draft, setDraft] = useState<ProfileDraft>();
  const [leave, setLeave] = useState<{ proceed: () => void }>();
  const heading = useRef<HTMLHeadingElement>(null);
  const overviewHeading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const previousView = useRef(view);
  const overviewReturn = useRef<{ trigger: HTMLButtonElement; scroll: number } | null>(null);
  const confirmationTrigger = useRef<HTMLElement | null>(null);
  const review = draft ? reviewProfileDraft(draft, account) : undefined;
  const dirty = Boolean(review?.dirty);
  const saving = pending === "profile";
  const security = view === "security";
  const blocked = Boolean(pending) || checkingIdentity;
  const title = security ? "Security & privacy" : "Personal details";

  function requestLeave(proceed: () => void) {
    confirmationTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setLeave({ proceed });
  }

  const allowNavigation = useDirtyNavigation(dirty && !saving, requestLeave);
  useEffect(() => {
    const sync = () => setView(selectedSection());
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  useLayoutEffect(() => {
    const small = !window.matchMedia("(min-width: 768px)").matches;
    const changed = previousView.current !== view;
    if (!changed && !focusOnEntry) return;
    if (small && view === "account") {
      const origin = overviewReturn.current;
      (origin?.trigger.isConnected ? origin.trigger : overviewHeading.current)?.focus({ preventScroll: true });
      if (changed && origin) window.scrollTo({ top: origin.scroll, behavior: "instant" });
    } else {
      heading.current?.focus({ preventScroll: true });
      if (changed && small) window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [view, focusOnEntry]);

  useGSAP(() => {
    if (previousView.current === view) return;
    previousView.current = view;
    if (!prefersReducedMotion()) gsap.from(panel.current, {
      opacity: 0.72, y: 6, duration: 0.22, ease: "power2.out", clearProps: "opacity,transform", overwrite: "auto",
    });
  }, { scope: panel, dependencies: [view], revertOnUpdate: true });

  function go(proceed: () => void) {
    if (pending) return;
    if (dirty) requestLeave(proceed);
    else { setDraft(undefined); proceed(); }
  }

  function open(next: ProfileSection, trigger?: HTMLButtonElement) {
    if (next === view || (view === "account" && next === "details" && window.matchMedia("(min-width: 768px)").matches)) {
      heading.current?.focus({ preventScroll: true });
      return;
    }
    go(() => {
      if (trigger && view === "account") overviewReturn.current = { trigger, scroll: window.scrollY };
      const url = new URL(window.location.href);
      if (next === "account") url.searchParams.delete("section");
      else url.searchParams.set("section", next);
      window.history.pushState(null, "", url);
      setView(next);
      onClear();
    });
  }

  return <AccountWorkspaceShell overview={view === "account"} sidebar={<AccountSidebar account={account} view={view} consultationEnabled={consultationEnabled}
    heading={overviewHeading} pending={pending} blocked={blocked} logoutError={feedback?.kind === "error" && feedback.action === "logout" ? feedback.message : undefined}
    onView={open} onLogout={() => go(onLogout)} />}>
    <Button type="button" variant="customer-tertiary" size="customer" className="mb-3 -ml-2 md:hidden" disabled={Boolean(pending)}
      onClick={() => open("account")}><ArrowLeft aria-hidden /> Back to account</Button>
    <div ref={panel}>
      <p className="mb-4 text-xs font-medium text-customer-muted">Account <span aria-hidden className="mx-1">/</span> {title}</p>
      <CustomerPageHeading ref={heading} tabIndex={-1} className={profileHeadingClass}
        description={security ? "Manage how you access and protect your account." : "Manage your contact information."}>{title}</CustomerPageHeading>
      {sessionError && <div className="mt-4">
        <CustomerNotice tone="error">{sessionError}</CustomerNotice>
        <Button type="button" variant="customer-tertiary" size="customer" onClick={onRetry} disabled={blocked}
          pending={checkingSession} pendingLabel="Checking session…">Check session</Button>
      </div>}
      {feedback?.kind === "status" && feedback.action !== "profile" && <CustomerNotice tone="success" className="mt-4">{feedback.message}</CustomerNotice>}
      <div hidden={security}>
        <PersonalDetails account={account} review={review} pending={saving} blocked={blocked || Boolean(sessionError)}
          error={feedback?.kind === "error" && feedback.action === "profile" ? feedback.message : undefined}
          success={feedback?.kind === "status" && feedback.action === "profile" ? feedback.message : undefined}
          onEdit={() => { onClear(); setDraft(startProfileDraft(account)); }}
          onChange={(field, value) => setDraft((current) => current && editProfileField(current, account, field, value))}
          onReset={() => { if (review) { onClear(); setDraft((current) => current && applyLatestProfileFields(current, account, review.conflicts)); } }}
          onCancel={() => { onClear(); setDraft(undefined); }}
          onSave={() => { if (review) void onSave(review.patch).then((saved) => { if (saved) setDraft(undefined); }); }}
          openSecurity={() => open("security")}>
          <GuestOrderSyncLink notice />
        </PersonalDetails>
      </div>
      {security && <AccountSecurity account={account} heading={heading} pending={pending} blocked={blocked || Boolean(sessionError)}
        error={feedback?.kind === "error" ? feedback.message : undefined} onClear={onClear} onSubmit={onSecurity} />}
    </div>
    <Dialog open={Boolean(leave)} onOpenChange={(open) => { if (!open) setLeave(undefined); }}>
      <DialogContent appearance="customer" showCloseButton={false} className={profileDialogMotion} onCloseAutoFocus={(event) => {
        event.preventDefault();
        confirmationTrigger.current?.focus({ preventScroll: true });
      }}>
        <DialogTitle className="font-serif text-3xl leading-tight">Discard unsaved changes?</DialogTitle>
        <DialogDescription>Your changes have not been saved.</DialogDescription>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="customer-secondary" size="customer" onClick={() => setLeave(undefined)}>Keep editing</Button>
          <Button type="button" variant="customer-destructive" size="customer" onClick={() => {
            if (!leave) return;
            confirmationTrigger.current = null;
            setLeave(undefined);
            setDraft(undefined);
            allowNavigation(leave.proceed);
          }}>Discard changes</Button>
        </div>
      </DialogContent>
    </Dialog>
  </AccountWorkspaceShell>;
}

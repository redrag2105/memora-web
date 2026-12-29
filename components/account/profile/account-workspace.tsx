"use client";

import { ArrowLeft, LogOut } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import folio from "@/components/ui/folio-controls.module.css";
import salon from "@/components/ui/folio.module.css";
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
import { AccountSecurity, type ProfileSecurityAction } from "./account-security";
import { AccountWorkspaceShell, ProfileNavigationLabel, ProfileSectionHeading, ProfileSidebarIdentity, profileBack,
  profileMonogram, profileNavigationRow, profileSidebarInset } from "./account-workspace-shell";
import styles from "./account-workspace.module.css";
import { PersonalDetails } from "./personal-details";

type Account = Extract<SettledAccountSession, { state: "signed-in" }>["account"];
export type WorkspaceFeedback = { kind: "error" | "status"; message: string; action?: string };
type LeaveRequest = { proceed: () => void; origin: string; trigger: HTMLElement | null };
const mobileProfileQuery = "(width < 48rem)";

function subscribeProfileViewport(listener: () => void) {
  const viewport = window.matchMedia(mobileProfileQuery);
  viewport.addEventListener("change", listener);
  return () => viewport.removeEventListener("change", listener);
}

function isMobileProfile() {
  return window.matchMedia(mobileProfileQuery).matches;
}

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
  const mobile = useSyncExternalStore(subscribeProfileViewport, isMobileProfile, () => false);
  const selected = view === "account" && !mobile ? "details" : view;

  function item(section: "details" | "security", label: "Personal details" | "Security & privacy") {
    const active = selected === section;
    return <button type="button" aria-current={active ? "location" : undefined} data-profile-nav={section}
      disabled={Boolean(pending)} onClick={(event) => onView(section, event.currentTarget)}
      className={cn(profileNavigationRow, "cursor-pointer md:aria-[current=location]:bg-ring-accent/13 md:aria-[current=location]:font-bold md:aria-[current=location]:text-customer-ink")}>
      <span aria-hidden className={cn("pointer-events-none absolute top-1/2 left-0 hidden h-0.5 w-7 origin-left -translate-y-1/2 bg-ring-accent transition-transform duration-[280ms] ease-out motion-reduce:transition-none md:block",
        active ? "scale-x-100" : "scale-x-0")} />
      <ProfileNavigationLabel title={label} active={active} />
    </button>;
  }

  return <>
    <ProfileSidebarIdentity heading={heading}>
      {monogram && <span aria-hidden className={cn(profileMonogram, "border border-ring-accent/65 bg-customer-ink px-1 font-serif text-xl font-semibold text-(--luminous-solid-gold)")}>{monogram}</span>}
      <div className="min-w-0">
        <p className="text-base leading-snug font-bold wrap-anywhere">{account.fullName}</p>
        <p className="mt-1 text-[0.8125rem] leading-snug font-medium wrap-anywhere text-customer-muted">{account.email}</p>
      </div>
    </ProfileSidebarIdentity>
    <nav className="mt-3" aria-label="Your account">
      {item("details", "Personal details")}
      {accountDestinations(consultationEnabled).map(({ title, href }) => <StorefrontLink key={href}
        href={href} prefetch={title === "Consultation" ? false : undefined} className={profileNavigationRow}>
        <ProfileNavigationLabel title={title} desktopArrow />
      </StorefrontLink>)}
      {item("security", "Security & privacy")}
    </nav>
    <div className={cn(profileSidebarInset, "mt-4")}>
      <div className="border-t border-customer-border/75 pt-3">
        <Button type="button" variant="customer-tertiary" size="customer" className="min-h-11 px-2 font-semibold text-customer-secondary no-underline" disabled={blocked}
          pending={pending === "logout"} pendingLabel="Signing out…" onClick={onLogout}><LogOut className="size-[1.1875rem]" strokeWidth={1.65} aria-hidden /> Sign out</Button>
        {logoutError && <CustomerNotice tone="error" className="mt-2">{logoutError}</CustomerNotice>}
      </div>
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
  const [leave, setLeave] = useState<LeaveRequest>();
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

  function requestLeave(proceed: () => void) {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const origin = window.location.href;
    setLeave((current) => current ?? { proceed, origin, trigger });
  }

  function keepEditing() {
    confirmationTrigger.current = leave?.trigger ?? null;
    setLeave(undefined);
  }

  const allowNavigation = useDirtyNavigation(dirty && !saving, requestLeave);
  useEffect(() => {
    const sync = () => {
      setView(selectedSection());
      setLeave(undefined);
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  useGSAP(() => {
    const small = isMobileProfile();
    const previous = previousView.current;
    const changed = previous !== view;
    previousView.current = view;
    if (!changed && !focusOnEntry) return;
    if (small && view === "account") {
      const origin = overviewReturn.current;
      (origin?.trigger.isConnected ? origin.trigger : overviewHeading.current)?.focus({ preventScroll: true });
      if (changed) window.scrollTo({ top: origin?.scroll ?? 0, behavior: "instant" });
      return;
    }
    heading.current?.focus({ preventScroll: true });
    if (changed && small) window.scrollTo({ top: 0, behavior: "instant" });
    const changedContent = small ? changed : (previous === "security") !== security;
    if (changedContent && panel.current && !prefersReducedMotion()) gsap.from(panel.current, {
      opacity: 0.8, y: 5, duration: 0.22, ease: "power2.out", clearProps: "opacity,transform", overwrite: "auto",
    });
  }, { scope: panel, dependencies: [view, focusOnEntry], revertOnUpdate: true });

  function go(proceed: () => void) {
    if (pending) return;
    if (dirty) requestLeave(proceed);
    else { setDraft(undefined); proceed(); }
  }

  function open(next: ProfileSection, trigger?: HTMLButtonElement) {
    if (next === view || (view === "account" && next === "details" && !isMobileProfile())) {
      heading.current?.focus({ preventScroll: true });
      return;
    }
    go(() => {
      if (trigger && view === "account" && isMobileProfile()) {
        overviewReturn.current = { trigger, scroll: window.scrollY };
      }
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
    <Button type="button" variant="customer-tertiary" size="customer" className={profileBack} disabled={Boolean(pending)}
      onClick={() => open("account")}><ArrowLeft aria-hidden /> Back to account</Button>
    {checkingIdentity && !sessionError && <CustomerNotice className="sr-only">Opening your workspace…</CustomerNotice>}
    <div ref={panel}>
      <ProfileSectionHeading heading={heading} security={security} />
      {sessionError && <div className="mt-4">
        <CustomerNotice tone="error">{sessionError}</CustomerNotice>
        <Button type="button" variant="customer-tertiary" size="customer" className={folio.action} onClick={onRetry} disabled={blocked}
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
        error={feedback?.kind === "error" ? feedback : undefined} onClear={onClear} onSubmit={onSecurity} />}
    </div>
    <Dialog open={Boolean(leave)} onOpenChange={(open) => { if (!open) keepEditing(); }}>
      <DialogContent appearance="private-salon" className={styles.dialog} showCloseButton={false} onCloseAutoFocus={(event) => {
        event.preventDefault();
        if (confirmationTrigger.current?.isConnected) confirmationTrigger.current.focus({ preventScroll: true });
        confirmationTrigger.current = null;
      }}>
        <div className={salon.dialogHeader}>
          <DialogTitle className={salon.dialogTitle}>Discard unsaved changes?</DialogTitle>
          <DialogDescription className={salon.description}>Your edits will be lost if you continue.</DialogDescription>
        </div>
        <div className={cn(salon.footer, folio.controls)}>
          <Button type="button" variant="customer-primary" size="customer" className={folio.action} onClick={keepEditing}>Keep editing</Button>
          <div className={salon.salonAlternatives}>
            <Button type="button" variant="customer-danger-link" size="customer" className={folio.action} onClick={() => {
              if (!leave || leave.origin !== window.location.href) {
                setLeave(undefined);
                return;
              }
              confirmationTrigger.current = null;
              setLeave(undefined);
              setDraft(undefined);
              allowNavigation(leave.proceed);
            }}>Discard changes</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  </AccountWorkspaceShell>;
}

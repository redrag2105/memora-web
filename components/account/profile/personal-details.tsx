"use client";

import { Check, ShieldCheck } from "lucide-react";
import { useId, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Input } from "@/components/ui/input";
import folio from "@/components/ui/folio-controls.module.css";
import { profileNameLength, profilePhoneLength, type ProfileField, type reviewProfileDraft } from "@/lib/account-profile-edit";
import { gsap, useGSAP } from "@/lib/gsap-setup";
import { prefersReducedMotion } from "@/lib/ui/reduced-motion";
import { cn } from "@/lib/utils";
import { ProfileActionLabel, profileActionRow, profileDetailActions, profileGroupSpacing, profileLabel,
  profilePanel, profilePanelInset, profileRow, profileRules, profileValue } from "./account-workspace-shell";

const detailsPanel = cn(profilePanel, profilePanelInset, profileRules);
const editLabel = cn(profileLabel, "@min-[26rem]/profile:self-start @min-[26rem]/profile:pt-[13px]");

function VerifiedEmail({ email, verifiedAt }: { email: string; verifiedAt?: string }) {
  const verified = Boolean(verifiedAt && /^\d{4}-\d{2}-\d{2}T/.test(verifiedAt) && Number.isFinite(Date.parse(verifiedAt)));
  return <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
    <span className="min-w-0 wrap-anywhere">{email}</span>
    {verified && <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-customer-success"><Check size={13} aria-hidden /> Verified</span>}
  </div>;
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return <div className={profileRow}>
    <dt className={profileLabel}>{label}</dt>
    <dd className={profileValue}>{children}</dd>
  </div>;
}

export function PersonalDetails({ account, review, pending, blocked, error, success, onEdit, onChange, onReset, onCancel, onSave, openSecurity, children }: {
  account: { fullName: string; email: string; emailVerifiedAt?: string; phone?: string };
  review?: ReturnType<typeof reviewProfileDraft>;
  pending: boolean; blocked: boolean; error?: string; success?: string;
  onEdit: () => void; onChange: (field: ProfileField, value: string) => void; onReset: () => void;
  onCancel: () => void; onSave: () => void; openSecurity: () => void; children?: ReactNode;
}) {
  const area = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLInputElement>(null);
  const edit = useRef<HTMLButtonElement>(null);
  const editing = Boolean(review);
  const previouslyEditing = useRef(editing);
  const phoneHelp = useId();
  const nameError = useId();
  const phoneError = useId();

  useGSAP(() => {
    if (previouslyEditing.current === editing) return;
    previouslyEditing.current = editing;
    if (!area.current?.getClientRects().length) return;
    if (editing) name.current?.focus({ preventScroll: true });
    else edit.current?.focus({ preventScroll: true });
    if (!prefersReducedMotion()) gsap.from("[data-profile-edit-reveal]", {
      opacity: 0.72, y: 3, duration: 0.19, ease: "power2.out", clearProps: "opacity,transform", overwrite: "auto",
    });
  }, { scope: area, dependencies: [editing], revertOnUpdate: true });

  const email = <VerifiedEmail email={account.email} verifiedAt={account.emailVerifiedAt} />;
  return <div ref={area} className={cn(profileGroupSpacing, "min-w-0")}>
    {review ? <form method="post" noValidate aria-busy={pending} onSubmit={(event) => {
      event.preventDefault();
      if (!pending && !blocked && review.dirty && !review.conflicts.length && !Object.keys(review.errors).length) onSave();
    }}>
      <fieldset disabled={pending} className={detailsPanel}>
        <div className={profileRow}>
          <label htmlFor={nameError + "-input"} className={editLabel}>Full name</label>
          <div data-profile-edit-reveal className="grid min-w-0 gap-1">
            <Input ref={name} id={nameError + "-input"} name="fullName" autoComplete="name" appearance="customer" className={cn(folio.field, "font-semibold")} required maxLength={profileNameLength}
              value={review.values.fullName} onChange={(e) => onChange("fullName", e.currentTarget.value)}
              aria-invalid={Boolean(review.errors.fullName)} aria-describedby={review.errors.fullName ? nameError : undefined} />
            {review.errors.fullName && <CustomerNotice id={nameError} tone="error">{review.errors.fullName}</CustomerNotice>}
          </div>
        </div>
        <div className={profileRow}><span className={profileLabel}>Email address</span><div className={profileValue}>{email}</div></div>
        <div className={profileRow}>
          <label htmlFor={phoneHelp + "-input"} className={editLabel}>Phone number</label>
          <div data-profile-edit-reveal className="grid min-w-0 gap-1.5">
            <Input id={phoneHelp + "-input"} name="phone" type="tel" autoComplete="tel" appearance="customer" className={cn(folio.field, "font-semibold")} maxLength={profilePhoneLength}
              value={review.values.phone} onChange={(e) => onChange("phone", e.currentTarget.value)}
              aria-invalid={Boolean(review.errors.phone)} aria-describedby={review.errors.phone ? `${phoneHelp} ${phoneError}` : phoneHelp} />
            <p id={phoneHelp} className="text-xs leading-relaxed text-customer-muted">Optional. Use a Vietnamese phone number. Leave it blank to remove it.</p>
            {review.errors.phone && <CustomerNotice id={phoneError} tone="error">{review.errors.phone}</CustomerNotice>}
          </div>
        </div>
      </fieldset>
      {review.conflicts.length > 0 && <div className="mt-3 space-y-1">
        <CustomerNotice tone="error">Your {review.conflicts.map((field) => field === "fullName" ? "name" : "phone number").join(" and ")} changed in another tab. Review the latest details before saving.</CustomerNotice>
        <Button type="button" variant="customer-tertiary" size="customer" className={cn(folio.action, "px-1")} disabled={pending} onClick={onReset}>Use latest details</Button>
      </div>}
      {error && <CustomerNotice tone="error" className="mt-3">{error}</CustomerNotice>}
      <div className={profileDetailActions}>
        <Button type="button" variant="customer-secondary" size="customer" className={folio.action} disabled={pending} onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="customer-primary" size="customer" className={cn(folio.action, "font-bold")} pending={pending} pendingLabel="Saving…"
          disabled={blocked || !review.dirty || Boolean(review.conflicts.length || Object.keys(review.errors).length)}>Save changes</Button>
      </div>
    </form> : <>
      <dl className={detailsPanel}>
        <DetailRow label="Full name">{account.fullName || <span className="font-medium text-customer-muted">Not provided</span>}</DetailRow>
        <DetailRow label="Email address">{email}</DetailRow>
        <DetailRow label="Phone number">{account.phone || <span className="font-medium text-customer-muted">Not provided</span>}</DetailRow>
      </dl>
      <div className={profileDetailActions} data-profile-edit-reveal>
        {success && <CustomerNotice tone="success" className="mr-auto flex items-center gap-1.5"><Check size={15} aria-hidden /> {success}</CustomerNotice>}
        <Button ref={edit} type="button" variant="customer-primary" size="customer" className={cn(folio.action, "font-bold")} disabled={blocked} onClick={onEdit}>Edit details</Button>
      </div>
    </>}
    {children}
    <button type="button" onClick={openSecurity} disabled={pending} className={cn(profilePanel, profileActionRow, profileGroupSpacing)}>
      <ProfileActionLabel icon={ShieldCheck} title="Account security" description="Manage sign-in and active sessions." />
    </button>
  </div>;
}

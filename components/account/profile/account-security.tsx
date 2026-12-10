"use client";

import { useState, type RefObject } from "react";
import { ArrowRight } from "lucide-react";
import { AccountField } from "@/components/account/account-form";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { registrationPasswordHint } from "@/lib/account-registration";
import { profileActionArrow, profileActionRow } from "./account-workspace-shell";

export type ProfileSecurityAction = "password" | "disconnect-google" | "logout-all";

const actions = {
  password: {
    label: "Change password", summary: "Update your Memora password.",
    description: "Sign in again with your new password after saving.", submit: "Save new password", pending: "Changing password…",
  },
  "disconnect-google": {
    label: "Connected Google account", summary: "Manage your connected sign-in method.", title: "Disconnect Google sign-in?",
    description: "You can still sign in with your Memora password. Existing sessions stay active.", submit: "Disconnect Google", pending: "Disconnecting…",
  },
  "logout-all": {
    label: "Sign out on all devices", summary: "Revoke your active Memora sessions.", title: "Sign out on all devices?",
    description: "This signs you out of Memora on every device, including this one.", submit: "Sign out on all devices", pending: "Signing out…",
  },
} as const;

export const profileDialogMotion = "data-open:zoom-in-[.985] data-open:slide-in-from-bottom-1 data-open:duration-200 data-closed:zoom-out-100 data-closed:slide-out-to-bottom-[3px] data-closed:duration-150 ease-out";

function ActionLabel({ title, description }: { title: string; description: string }) {
  return <>
    <span><span className="block font-semibold">{title}</span><span className="mt-0.5 block text-sm text-customer-muted">{description}</span></span>
    <ArrowRight aria-hidden className={profileActionArrow} />
  </>;
}

export function AccountSecurity({ account, pending, blocked, error, heading, onClear, onSubmit }: {
  account: { email: string; authProvider?: "LOCAL" | "GOOGLE" | "HYBRID" };
  pending: string | null; blocked: boolean; error?: string; heading: RefObject<HTMLHeadingElement | null>;
  onClear: () => void; onSubmit: (action: ProfileSecurityAction, form: HTMLFormElement) => Promise<boolean>;
}) {
  const [active, setActive] = useState<ProfileSecurityAction>();
  function action(action: ProfileSecurityAction) {
    const details = actions[action];
    const writing = pending === action;
    return <Dialog open={active === action} onOpenChange={(open) => {
      if (writing) return;
      onClear();
      setActive(open ? action : undefined);
    }}>
      <DialogTrigger asChild>
        <button type="button" className={profileActionRow} disabled={blocked}>
          <ActionLabel title={details.label} description={details.summary} />
        </button>
      </DialogTrigger>
      <DialogContent appearance="customer" showCloseButton={false} className={profileDialogMotion}
        onEscapeKeyDown={(event) => { if (writing) event.preventDefault(); }}
        onPointerDownOutside={(event) => { if (writing) event.preventDefault(); }}>
        <DialogTitle className="font-serif text-3xl leading-tight">{"title" in details ? details.title : details.label}</DialogTitle>
        <DialogDescription>{details.description}</DialogDescription>
        <form method="post" aria-busy={writing} className="grid min-w-0 gap-4" onSubmit={(event) => {
          event.preventDefault();
          if (!writing && !blocked) void onSubmit(action, event.currentTarget).then((ok) => {
            if (ok) {
              setActive(undefined);
              if (action === "disconnect-google") requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
            }
          });
        }}>
          {action !== "logout-all" && <fieldset disabled={writing} className="grid min-w-0 gap-3">
            <input type="hidden" name="username" autoComplete="username" value={account.email} />
            <AccountField label="Current password" name="currentPassword" type="password" autoComplete="current-password" minLength={8} maxLength={128} required />
            {action === "password" && <>
              <AccountField label="New password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128}
                aria-describedby="profile-password-help" required />
              <p id="profile-password-help" className="text-xs leading-relaxed text-customer-muted">{registrationPasswordHint}</p>
              <AccountField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
            </>}
          </fieldset>}
          {error && <CustomerNotice tone="error">{error}</CustomerNotice>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="customer-secondary" size="customer" disabled={writing} onClick={() => { onClear(); setActive(undefined); }}>Cancel</Button>
            <Button type="submit" variant={action === "password" ? "customer-primary" : "customer-destructive"} size="customer"
              disabled={blocked} pending={writing} pendingLabel={details.pending}>{details.submit}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>;
  }

  return <div className="mt-7 divide-y divide-customer-border/35 border-y border-customer-border/35">
    {account.authProvider !== "GOOGLE" && action("password")}
    {account.authProvider === "HYBRID" && action("disconnect-google")}
    <StorefrontLink href="/privacy/requests" className={profileActionRow}>
      <ActionLabel title="Privacy requests" description="Manage your personal data requests." />
    </StorefrontLink>
    {action("logout-all")}
  </div>;
}

"use client";

import { FileLock2, KeyRound, Link2, LogOut } from "lucide-react";
import { useState, type RefObject } from "react";
import { AccountField } from "@/components/account/account-form";
import { Button } from "@/components/ui/button";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import folio from "@/components/ui/folio-controls.module.css";
import salon from "@/components/ui/folio.module.css";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { registrationPasswordHint } from "@/lib/account-registration";
import { cn } from "@/lib/utils";
import { ProfileActionLabel, profileActionRow, profileGroupSpacing, profilePanel, profileRules } from "./account-workspace-shell";
import styles from "./account-workspace.module.css";

export type ProfileSecurityAction = "password" | "disconnect-google" | "logout-all";

const actions = {
  password: {
    icon: KeyRound, label: "Change password", summary: "Update your Memora password.",
    description: "Sign in again with your new password after saving.", submit: "Save new password", pending: "Changing password…",
  },
  "disconnect-google": {
    icon: Link2, label: "Connected Google account", summary: "Manage your connected sign-in method.", title: "Disconnect Google sign-in?",
    description: "You can still sign in with your Memora password. Existing sessions stay active.", submit: "Disconnect Google", pending: "Disconnecting…",
  },
  "logout-all": {
    icon: LogOut, label: "Sign out on all devices", summary: "Revoke your active Memora sessions.", title: "Sign out on all devices?",
    description: "This signs you out of Memora on every device, including this one.", submit: "Sign out on all devices", pending: "Signing out…",
  },
} as const;

export function AccountSecurity({ account, pending, blocked, error, heading, onClear, onSubmit }: {
  account: { email: string; authProvider?: "LOCAL" | "GOOGLE" | "HYBRID" };
  pending: string | null; blocked: boolean; error?: { message: string; action?: string }; heading: RefObject<HTMLHeadingElement | null>;
  onClear: () => void; onSubmit: (action: ProfileSecurityAction, form: HTMLFormElement) => Promise<boolean>;
}) {
  const [active, setActive] = useState<ProfileSecurityAction>();
  function action(action: ProfileSecurityAction) {
    const details = actions[action];
    const writing = pending === action;
    const destructive = action !== "password";
    const message = error?.action === action ? error.message : undefined;
    const cancel = <Button type="button" variant={destructive ? "customer-primary" : "customer-tertiary"} size="customer" className={folio.action}
      disabled={writing} onClick={() => { onClear(); setActive(undefined); }}>Cancel</Button>;
    const submit = <Button type="submit" variant={destructive ? "customer-danger-link" : "customer-primary"} size="customer" className={folio.action}
      disabled={blocked} pending={writing} pendingLabel={details.pending}>{details.submit}</Button>;
    return <Dialog open={active === action} onOpenChange={(open) => {
      if (writing) return;
      onClear();
      setActive(open ? action : undefined);
    }}>
      <DialogTrigger asChild>
        <button type="button" className={profileActionRow} disabled={blocked}>
          <ProfileActionLabel icon={details.icon} title={details.label} description={details.summary} />
        </button>
      </DialogTrigger>
      <DialogContent appearance="private-salon" className={styles.dialog} salonSize={action === "logout-all" ? "confirmation" : "input"} showCloseButton={false}
        onEscapeKeyDown={(event) => { if (writing) event.preventDefault(); }}
        onPointerDownOutside={(event) => { if (writing) event.preventDefault(); }}>
        <div className={salon.dialogHeader}>
          <DialogTitle className={salon.dialogTitle}>{"title" in details ? details.title : details.label}</DialogTitle>
          <DialogDescription className={salon.description}>{details.description}</DialogDescription>
        </div>
        <form method="post" aria-busy={writing} className={folio.controls} onSubmit={(event) => {
          event.preventDefault();
          if (!writing && !blocked) void onSubmit(action, event.currentTarget).then((ok) => {
            if (ok) {
              setActive(undefined);
              if (action === "disconnect-google") requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
            }
          });
        }}>
          {(action !== "logout-all" || message) && <div className={cn(salon.body, "grid gap-4")}>
            {action !== "logout-all" && <fieldset disabled={writing} className="grid min-w-0 gap-3">
              <input type="hidden" name="username" autoComplete="username" value={account.email} />
              <AccountField label="Current password" name="currentPassword" type="password" autoComplete="current-password" minLength={8} maxLength={128} className={folio.field} required />
              {action === "password" && <>
                <AccountField label="New password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128}
                  className={folio.field} aria-describedby="profile-password-help" required />
                <p id="profile-password-help" className="text-xs leading-relaxed text-customer-muted">{registrationPasswordHint}</p>
                <AccountField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128}
                  className={folio.field} required />
              </>}
            </fieldset>}
            {message && <CustomerNotice tone="error">{message}</CustomerNotice>}
          </div>}
          <div className={salon.footer}>
            {destructive ? cancel : submit}
            <div className={salon.salonAlternatives}>{destructive ? submit : cancel}</div>
          </div>
        </form>
      </DialogContent>
    </Dialog>;
  }

  return <div className={cn(profilePanel, profileRules, profileGroupSpacing, "overflow-clip")}>
    {account.authProvider !== "GOOGLE" && action("password")}
    {account.authProvider === "HYBRID" && action("disconnect-google")}
    <StorefrontLink href="/privacy/requests" className={profileActionRow}>
      <ProfileActionLabel icon={FileLock2} title="Privacy requests" description="Manage your personal data requests." />
    </StorefrontLink>
    {action("logout-all")}
  </div>;
}

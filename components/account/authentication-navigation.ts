import type { Mode } from "./account-auth-form";

export function authenticationMode(value: unknown): Mode {
  return value === "register" || value === "verify" ? value : "login";
}

export function setAuthenticationMode(mode: Mode, replace = false) {
  const url = new URL(location.href);
  if (url.pathname.replace(/\/$/, "") !== "/profile") return;
  if (mode === "login") url.searchParams.delete("step");
  else url.searchParams.set("step", mode);
  if (url.href !== location.href) {
    if (replace) history.replaceState(null, "", url);
    else history.pushState(null, "", url);
  }
}

// An email entered on sign-in can prefill recovery in the same client navigation.
let recoveryEmail = "";
export function rememberRecoveryEmail(email: string) { recoveryEmail = email.trim(); }
export function takeRecoveryEmail() {
  const email = recoveryEmail;
  recoveryEmail = "";
  return email;
}

export const passwordResetMessage = "Your password has been reset. Sign in with your new password.";
let passwordResetConfirmed = false;

export function rememberPasswordReset() { passwordResetConfirmed = true; }
export function takePasswordResetNotice() {
  if (!passwordResetConfirmed) return;
  passwordResetConfirmed = false;
  return passwordResetMessage;
}

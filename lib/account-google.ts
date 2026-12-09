export const googleStartPath = "/api/account/google/start";
export const googleCallbackPath = "/api/account/google/callback";
export const googleErrorPath = "/auth/error";
export const googleAttemptIdPattern = /^[A-Za-z0-9_-]{16,64}$/;

const messages = {
  google_cancelled: "Google sign-in was cancelled. You can try again or sign in with your password.",
  email_already_registered: "This email already has a Memora account. Sign in with your existing account.",
  google_email_unverified: "Verify your email with Google before using it to sign in to Memora.",
  google_unavailable: "Google sign-in is temporarily unavailable. You can still sign in with your password.",
  google_handoff_unavailable: "Google sign-in is unavailable on this web address. Sign in with your password to continue.",
  oauth_state_expired: "The sign-in request expired. Start again from My Memora.",
  rate_limited: "Too many sign-in attempts. Wait a moment and try again.",
  account_unavailable: "This account could not be signed in. Check your account and try again.",
  staff_google_login_forbidden: "Staff accounts sign in with a password in the Memora staff portal.",
  sign_in_failed: "Google sign-in could not be completed. Start again from My Memora.",
} as const;

export function googleErrorCode(value: unknown): keyof typeof messages {
  return typeof value === "string" && Object.hasOwn(messages, value) ? value as keyof typeof messages : "sign_in_failed";
}

export function gatewayGoogleErrorCode(value: string): keyof typeof messages {
  switch (value) {
    case "ACCESS_DENIED": return "google_cancelled";
    case "ACCOUNT_LOCKED": return "account_unavailable";
    case "EMAIL_LINK_REQUIRED": return "email_already_registered";
    case "OAUTH_STATE_INVALID": return "oauth_state_expired";
    default: return googleErrorCode(value.toLowerCase());
  }
}

export function googleErrorMessage(value: unknown) {
  return messages[googleErrorCode(value)];
}

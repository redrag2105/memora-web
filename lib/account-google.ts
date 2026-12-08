export const googleStartPath = "/api/account/google/start";
export const googleCallbackPath = "/api/account/google/callback";
export const googleSuccessPath = "/auth/callback";
export const googleErrorPath = "/auth/error";

const messages = {
  google_cancelled: "Google sign-in was cancelled. You can try again or sign in with your password.",
  email_already_registered: "This email already has a Memora account. Sign in with your existing account.",
  google_email_unverified: "Verify your email with Google before using it to sign in to Memora.",
  google_unavailable: "Google sign-in is temporarily unavailable. You can still sign in with your password.",
  oauth_state_expired: "The sign-in request expired. Start again from My Memora.",
  rate_limited: "Too many sign-in attempts. Wait a moment and try again.",
  account_unavailable: "This account could not be signed in. Check your account and try again.",
  sign_in_failed: "Google sign-in could not be completed. Start again from My Memora.",
} as const;

export function googleErrorCode(value: unknown): keyof typeof messages {
  return typeof value === "string" && Object.hasOwn(messages, value) ? value as keyof typeof messages : "sign_in_failed";
}

export function googleErrorMessage(value: unknown) {
  return messages[googleErrorCode(value)];
}

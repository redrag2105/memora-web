import type { Metadata } from "next";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { accountDestination, accountSignInHref } from "@/lib/account-destination";
import { AuthenticationAction } from "@/components/account/authentication-fields";
import { AuthenticationLayout, AuthenticationScreen } from "@/components/account/authentication-layout";
import { CustomerNotice } from "@/components/ui/customer-feedback";
import { googleErrorCode, googleErrorMessage } from "@/lib/account-google";

export const metadata: Metadata = { title: "Sign in to Memora", robots: { index: false, follow: false } };

const titles: Partial<Record<ReturnType<typeof googleErrorCode>, string>> = {
  email_already_registered: "Sign in with your password.",
  google_cancelled: "Google sign-in cancelled.",
  google_unavailable: "Google sign-in is unavailable.",
  google_handoff_unavailable: "Google sign-in is unavailable.",
  google_email_unverified: "Verify your Google email.",
  oauth_state_expired: "Your sign-in request expired.",
  rate_limited: "Try signing in again later.",
  account_unavailable: "Account unavailable.",
};

export default async function AccountSignInError({ searchParams }: { searchParams: Promise<{ error?: string | string[]; next?: string | string[] }> }) {
  const { error, next } = await searchParams;
  const destination = accountDestination(next);
  const code = googleErrorCode(error);
  const needsLink = code === "email_already_registered";
  const linkQuery = new URLSearchParams({ link: "google", ...(destination && { next: destination }) });
  return <AuthenticationLayout destination={destination}>
    <AuthenticationScreen title={titles[code] ?? "Google sign-in couldn’t finish."}>
      <CustomerNotice appearance="panel" tone={code === "google_cancelled" ? "neutral" : "error"}>{googleErrorMessage(code)}</CustomerNotice>
      <AuthenticationAction asChild>
        <Link href={needsLink ? `/profile?${linkQuery}` : accountSignInHref(destination)}>{needsLink ? "Sign in with password" : "Back to sign in"}</Link>
      </AuthenticationAction>
    </AuthenticationScreen>
  </AuthenticationLayout>;
}

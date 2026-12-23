import type { Metadata } from "next";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { accountDestination, accountSignInHref } from "@/lib/account-destination";
import { accountPrimaryButton } from "@/components/account/account-form";
import { CustomerRecovery } from "@/components/ui/customer-page";
import { googleErrorCode, googleErrorMessage } from "@/lib/account-google";

export const metadata: Metadata = { title: "Sign in to Memora", robots: { index: false, follow: false } };

export default async function AccountSignInError({ searchParams }: { searchParams: Promise<{ error?: string | string[]; next?: string | string[] }> }) {
  const { error, next } = await searchParams;
  const destination = accountDestination(next);
  const needsLink = googleErrorCode(error) === "email_already_registered";
  const linkQuery = new URLSearchParams({ link: "google", ...(destination && { next: destination }) });
  return <CustomerRecovery title="Sign in to Memora" description={googleErrorMessage(error)} error>
      <Link href={needsLink ? `/profile?${linkQuery}` : accountSignInHref(destination)}
        className={`${accountPrimaryButton} w-fit`}>{needsLink ? "Sign in with password" : "Back to sign in"}</Link>
  </CustomerRecovery>;
}

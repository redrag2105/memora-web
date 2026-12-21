import type { Metadata } from "next";
import { StorefrontLink as Link } from "@/components/ui/storefront-link";
import { accountDestination, accountSignInHref } from "@/lib/account-destination";
import { accountPrimaryButton } from "@/components/account/account-form";
import { MemoraLogo } from "@/components/ui/memora-logo";
import { googleErrorCode, googleErrorMessage } from "@/lib/account-google";

export const metadata: Metadata = { title: "Sign in to Memora", robots: { index: false, follow: false } };

export default async function AccountSignInError({ searchParams }: { searchParams: Promise<{ error?: string | string[]; next?: string | string[] }> }) {
  const { error, next } = await searchParams;
  const destination = accountDestination(next);
  const needsLink = googleErrorCode(error) === "email_already_registered";
  const linkQuery = new URLSearchParams({ link: "google", ...(destination && { next: destination }) });
  return <main className="grid min-h-dvh place-items-center bg-ring-background px-6 py-12 text-ring-primary">
    <section className="grid w-full max-w-md gap-4 rounded-2xl border border-ring-primary/15 bg-white p-6 sm:p-8">
      <Link href="/" aria-label="Memora home" className="w-fit"><MemoraLogo /></Link>
      <h1 className="font-serif text-3xl font-medium">Sign in to Memora</h1>
      <p role="status" className="text-sm leading-relaxed text-shop-muted">{googleErrorMessage(error)}</p>
      <Link href={needsLink ? `/profile?${linkQuery}` : accountSignInHref(destination)}
        className={`${accountPrimaryButton} w-fit`}>{needsLink ? "Sign in with password" : "Back to sign in"}</Link>
    </section>
  </main>;
}

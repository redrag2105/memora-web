import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { MemoraAccount } from "@/components/account/memora-account";
import { AuthenticationLayout, AuthenticationScreen, authenticationBackClass } from "@/components/account/authentication-layout";
import { authenticationMode } from "@/components/account/authentication-navigation";
import { accountDestination, accountEntry } from "@/lib/account-destination";
import { profileSection } from "@/lib/account-profile-edit";
import { getAccountConfig } from "@/server/account/config";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { isProductDetailPath } from "@/lib/ui/storefront-navigation";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { PresetStudioSignInBack } from "@/components/collection/product/custom-design-access";
import { presetProductHref, presetProductReference, presetStudioPath, presetStudioReference, readPresetStudioHandoff } from "@/lib/catalog/preset-studio-handoff";

export const metadata: Metadata = { title: "My Memora" };
export const dynamic = "force-dynamic";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; from?: string | string[]; section?: string | string[]; link?: string | string[]; step?: string | string[] }> }) {
  const account = getAccountConfig();
  const params = await searchParams;
  const destination = accountDestination(params.next);
  const entry = accountEntry(params.from);
  const [path, query] = destination?.split("?", 2) ?? [];
  const selection = new URLSearchParams(query);
  const studioId = path && presetStudioPath.exec(path)?.[1];
  const source = studioId ? readPresetStudioHandoff(studioId, selection)?.source : undefined;
  const reference = studioId ? presetStudioReference(selection) : undefined;
  const productReference = path && isProductDetailPath(path) ? presetProductReference(selection) : undefined;
  const signInBack = studioId && reference ? <PresetStudioSignInBack templateId={studioId} reference={reference} className={authenticationBackClass} />
    : path && productReference ? <PresetStudioSignInBack templateId={path.split("/")[3]} reference={productReference} productPath={path} className={authenticationBackClass} />
    : studioId ? <StorefrontLink href={source?.collection ? presetProductHref(source) : "/collection"}
      className={authenticationBackClass}>
      <ArrowLeft aria-hidden />{source?.collection ? "Back to your ring" : "Back to collections"}
    </StorefrontLink> : undefined;
  return account
    ? <MemoraAccount consultationEnabled={isAccountConsultationEnabled()} googleAvailable={Boolean(account.origin)}
      linkGoogle={params.link === "google" && Boolean(account.origin)}
      destination={destination} entry={entry} initialView={profileSection(params.section)} signInBack={signInBack} initialMode={authenticationMode(params.step)} />
    : <AuthenticationLayout destination={destination} entry={entry} backLink={signInBack}>
      <AuthenticationScreen title="My Memora" description="Sign-in is temporarily unavailable. Please try again later." />
    </AuthenticationLayout>;
}

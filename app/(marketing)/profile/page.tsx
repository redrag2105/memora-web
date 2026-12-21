import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountUnavailable } from "@/components/account/account-unavailable";
import { MemoraAccount } from "@/components/account/memora-account";
import { accountDestination } from "@/lib/account-destination";
import { profileSection } from "@/lib/account-profile-edit";
import { getAccountConfig } from "@/server/account/config";
import { isAccountConsultationEnabled } from "@/server/account/consultation-config";
import { loadPublishedRing } from "@/server/catalog/published-ring";
import { publicRingPackageNames, publicRingPackageSchema } from "@/lib/catalog/public-catalog";
import { isProductDetailPath } from "@/lib/ui/storefront-navigation";
import { StorefrontLink } from "@/components/ui/storefront-link";
import { PresetStudioSignInBack } from "@/components/collection/product/custom-design-access";
import { presetProductHref, presetProductReference, presetStudioPath, presetStudioReference, readPresetStudioHandoff } from "@/lib/catalog/preset-studio-handoff";

export const metadata: Metadata = { title: "My Memora" };
export const dynamic = "force-dynamic";

async function PresetName({ id }: { id: string }) {
  const ring = await loadPublishedRing(id).catch(() => undefined);
  return ring && <p className="font-semibold text-customer-ink [overflow-wrap:anywhere]">{ring.name}</p>;
}

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; section?: string | string[]; link?: string | string[] }> }) {
  const account = getAccountConfig();
  const params = await searchParams;
  const destination = accountDestination(params.next);
  const [path, query] = destination?.split("?", 2) ?? [];
  const selection = new URLSearchParams(query);
  const packageType = publicRingPackageSchema.safeParse(selection.get("package")).data;
  const presetSize = path && isProductDetailPath(path) && selection.has("variant") ? selection.get("size") : undefined;
  const studioId = path && presetStudioPath.exec(path)?.[1];
  const source = studioId ? readPresetStudioHandoff(studioId, selection)?.source : undefined;
  const reference = studioId ? presetStudioReference(selection) : undefined;
  const productReference = path && isProductDetailPath(path) ? presetProductReference(selection) : undefined;
  const signInBack = studioId && reference ? <PresetStudioSignInBack templateId={studioId} reference={reference} />
    : path && productReference ? <PresetStudioSignInBack templateId={path.split("/")[3]} reference={productReference} productPath={path} />
    : studioId ? <StorefrontLink href={source?.collection ? presetProductHref(source) : "/collection"}
      className="mt-3 inline-flex py-2 font-medium text-customer-ink underline underline-offset-4">
      {source?.collection ? "Back to product" : "Back to collections"}
    </StorefrontLink> : undefined;
  return account
    ? <MemoraAccount consultationEnabled={isAccountConsultationEnabled()} googleAvailable={Boolean(account.origin)}
      linkGoogle={params.link === "google" && Boolean(account.origin)}
      destination={destination} initialView={profileSection(params.section)} signInBack={signInBack}
      preset={presetSize ? { name: <Suspense><PresetName id={path.split("/")[3]} /></Suspense>, size: presetSize,
        engraving: packageType === "NONE" ? "No engraving" : packageType && publicRingPackageNames[packageType] } : undefined} />
    : <AccountUnavailable title="My Memora" />;
}

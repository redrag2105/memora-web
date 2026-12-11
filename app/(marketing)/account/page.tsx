import { redirect } from "next/navigation";
import { accountDestination, accountSignInHref } from "@/lib/account-destination";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  redirect(accountSignInHref(accountDestination((await searchParams).next)));
}

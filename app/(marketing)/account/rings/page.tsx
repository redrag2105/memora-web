import type { Metadata } from "next";
import { headers } from "next/headers";
import { MyRingsWorkspace } from "@/components/account/my-rings/my-rings-workspace";
import { myRingsQaHref, myRingsTitle, physicalRingId } from "@/lib/my-rings-location";

export const metadata: Metadata = { title: `${myRingsTitle} | Memora`, robots: { index: false, follow: false } };

export default async function MyRingsPage({ searchParams }: { searchParams: Promise<{ selected?: string | string[] }> }) {
  const { selected } = await searchParams;
  const host = process.env.NODE_ENV === "development" ? (await headers()).get("host") : null;
  const demoHref = host && /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host) ? myRingsQaHref : undefined;
  return <MyRingsWorkspace selected={physicalRingId.safeParse(selected).data} demoHref={demoHref} />;
}

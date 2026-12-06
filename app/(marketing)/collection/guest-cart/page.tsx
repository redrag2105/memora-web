import { notFound, redirect } from "next/navigation";
import { isGuestCartEnabled } from "@/server/guest/config";

export const dynamic = "force-dynamic";

export default function GuestCartRedirect() {
  if (!isGuestCartEnabled()) notFound();
  redirect("/cart");
}

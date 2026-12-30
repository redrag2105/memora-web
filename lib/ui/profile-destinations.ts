import { myDesignsPath } from "../my-designs-location.ts";
import { myRingsPath, myRingsTitle } from "../my-rings-location.ts";

const destinations = [
  { title: "Orders", href: "/orders" },
  { title: "My Designs", href: myDesignsPath },
  { title: myRingsTitle, href: myRingsPath },
  { title: "My Memories", href: "/account/memory" },
  { title: "Claims", href: "/account/claims" },
  { title: "Consultation", href: "/consultation?view=account" },
] as const;

export function accountDestinations(consultationEnabled: boolean) {
  return consultationEnabled ? destinations : destinations.filter(({ title }) => title !== "Consultation");
}

import { checkoutPhoneCommand } from "@/lib/catalog/checkout-phone";
import { checkoutPhonePreviewEnabled, runCheckoutPhonePreview } from "@/server/cart/checkout-phone-preview";
import { readGuestOrdersBody } from "@/server/guest/orders-http";

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!checkoutPhonePreviewEnabled()) return json({ state: "error", message: "Phone verification preview is unavailable." }, 404);
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return json({ state: "error", message: "This request could not be verified." }, 403);
  }
  const command = checkoutPhoneCommand.safeParse(await readGuestOrdersBody(request, 12_288)).data;
  if (!command) return json({ state: "error", message: "Check the phone number or verification code and try again." }, 400);
  const { body, status } = await runCheckoutPhonePreview(command);
  return json(body, status);
}

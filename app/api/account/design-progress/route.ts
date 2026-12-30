// No authoritative revision/quote provider is installed yet. QA intercepts this
// boundary with synthetic records. Never promote a device draft into an order.
export function GET() {
  return Response.json({ state: "unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
}
export const POST = GET;

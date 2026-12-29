// Quotations are decided before checkout in the Custom design flow.
export async function POST(_request: Request) {
  return Response.json({ error: "This step is no longer available. Open your order for the current action." }, { status: 410 });
}

export async function GET(_request: Request) {
  return Response.json({ error: "No separate redelivery payment is required." }, { status: 410 });
}
export const POST = GET;

export function GET() {
  return new Response(null, { status: 303, headers: {
    Location: "/profile", "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
  } });
}

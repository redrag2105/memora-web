import { NextResponse, type NextRequest } from "next/server";
import { storefrontDestination } from "@/lib/storefront-routes";
import { isWebArDemoPath, isWebArDemoRequest, webArDemoHeaders } from "@/server/qa/webar-demo-config";

export function proxy(request: NextRequest) {
  if (process.env.NODE_ENV === "development" && request.nextUrl.pathname === "/demo/atelier-folio") {
    return NextResponse.next();
  }
  if (isWebArDemoPath(request.nextUrl.pathname)) {
    return isWebArDemoRequest(request.headers)
      ? NextResponse.next({ headers: webArDemoHeaders })
      : new NextResponse(null, { status: 404, headers: webArDemoHeaders });
  }
  const destination = storefrontDestination(request.nextUrl.pathname);
  if (!destination) return NextResponse.next();

  return NextResponse.redirect(new URL(destination, request.url), {
    status: request.method === "GET" || request.method === "HEAD" ? 307 : 303,
    headers: { Location: destination, "Cache-Control": "private, no-store" },
  });
}

export const config = {
  matcher: ["/demo/:path*", "/experts", "/design/:path*", "/product/:path*", "/cart", "/orders/:path*", "/collection/:path*"],
};

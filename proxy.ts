import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function parseJwt(token: string) {
  try {
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join(""),
    );
    return JSON.parse(jsonPayload);
  } catch (e) {
    console.log("Failed to parse JWT:", e);
    return null;
  }
}

function applySecurityHeaders(response: NextResponse) {
  response.headers.set("x-dns-prefetch-control", "on");
  response.headers.set(
    "strict-transport-security",
    "max-age=63072000; includeSubDomains; preload",
  );
  response.headers.set("x-frame-options", "SAMEORIGIN");
  response.headers.set("x-content-type-options", "nosniff");
  response.headers.set("referrer-policy", "origin-when-cross-origin");
  return response;
}

export function proxy(request: NextRequest) {
  const { searchParams, pathname } = request.nextUrl;
  const tokenUrlParam = searchParams.get("token");

  let response = NextResponse.next();

  // 1. Intercept URL token from Google OAuth
  if (tokenUrlParam) {
    const url = request.nextUrl.clone();
    url.searchParams.delete("token");

    response = NextResponse.redirect(url);
    response.cookies.set("accessToken", tokenUrlParam, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
    return applySecurityHeaders(response);
  }

  const tokenCookie =
    request.cookies.get("accessToken") || request.cookies.get("access_token");
  const tokenValue = tokenCookie?.value;
  const hasToken = !!tokenValue;

  let userRoles: string[] = [];
  if (tokenValue) {
    const payload = parseJwt(tokenValue);
    if (payload) {
      const roles = payload.role || payload.roles || [];
      userRoles = Array.isArray(roles) ? roles : [roles];
    }
  }

  // 2. Prevent logged-in users from seeing the login page
  const authRoutes = ["/login", "/register"];
  if (hasToken && authRoutes.some((route) => pathname.startsWith(route))) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/";
    return applySecurityHeaders(NextResponse.redirect(homeUrl));
  }

  // 3. Protect dashboard routes only
  const authRequiredPrefixes = ["/admin", "/manager", "/staff"];
  const requiresAuth = authRequiredPrefixes.some((prefix) =>
    pathname.startsWith(prefix),
  );

  if (!hasToken && requiresAuth) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("callbackUrl", pathname);
    return applySecurityHeaders(NextResponse.redirect(loginUrl));
  }

  // 4. Role-based route protection
  const roleProtectedRoutes = [
    { path: "/admin", allowedRoles: ["SUPER_ADMIN"] },
    { path: "/manager", allowedRoles: ["STORE_MANAGER", "SUPER_ADMIN"] },
    { path: "/staff", allowedRoles: ["IOT_TECH", "SHIPPER", "SUPER_ADMIN"] },
  ];

  if (hasToken) {
    const matchedRoute = roleProtectedRoutes.find((route) =>
      pathname.startsWith(route.path),
    );

    if (matchedRoute) {
      const hasAccess = userRoles.some(
        (role) =>
          matchedRoute.allowedRoles.includes(role) || role === "SUPER_ADMIN",
      );

      if (!hasAccess) {
        const homeUrl = request.nextUrl.clone();
        homeUrl.pathname = "/";
        return applySecurityHeaders(NextResponse.redirect(homeUrl));
      }
    }
  }

  return applySecurityHeaders(response);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};

import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "aveniq_salonos_session";
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/my-day",
  "/appointments",
  "/customers",
  "/billing",
  "/employees",
  "/inventory",
  "/expenses",
  "/reports",
  "/memberships",
  "/notifications",
  "/services",
  "/settings",
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = Boolean(
    request.cookies.get(SESSION_COOKIE_NAME)?.value,
  );
  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  );

  // Full session validity check runs server-side inside requireSession() against PostgreSQL.
  if (isProtected && !hasSessionCookie) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Allow Cloudflare Edge to cache the public homepage HTML briefly (60s + 5m SWR)
  // while keeping dynamic RSC navigations uncached.
  if (
    pathname === "/" &&
    request.method === "GET" &&
    !request.headers.get("rsc") &&
    !request.nextUrl.searchParams.has("_rsc")
  ) {
    const response = NextResponse.next();
    response.headers.set(
      "Cloudflare-CDN-Cache-Control",
      "public, max-age=60, stale-while-revalidate=300",
    );
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

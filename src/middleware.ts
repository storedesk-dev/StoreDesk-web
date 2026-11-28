import { NextRequest, NextResponse } from "next/server";

/**
 * The same name lib/admin-auth.ts uses (middleware runs on the edge runtime
 * and cannot import the Mongo-backed module).
 */
function adminCookieName(): string {
  return process.env.NODE_ENV === "production" ? "__Host-sd_session" : "sd_session";
}

function isValidAdminCookie(cookieValue: string | undefined): boolean {
  return Boolean(cookieValue?.startsWith("ses_") && cookieValue.includes("."));
}

const MUTATIONS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function refuse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/** The admin console's origin: ADMIN_ORIGIN when set, else the origin this request was made to. */
export function adminOrigin(req: NextRequest): string {
  return process.env.ADMIN_ORIGIN?.trim().replace(/\/+$/, "") || req.nextUrl.origin;
}

/**
 * A request the admin console made itself. Store tunnels live on
 * *.tunnels.storedesk.net — the same *site* as storedesk.net — so SameSite
 * alone does not stop a page there from posting here; the browser-set Origin
 * and Sec-Fetch-Site headers (which a page cannot forge) do.
 */
function fromAdminConsole(req: NextRequest): boolean {
  if (req.headers.get("sec-fetch-site") === "same-origin") return true;
  const origin = req.headers.get("origin");
  return origin !== null && origin === adminOrigin(req);
}

function isJson(req: NextRequest): boolean {
  return (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase() === "application/json";
}

// ── Customer portal host (docs/design/portal-build-2026-11.md, "Host routing") ──
// Duplicated from lib/portal-auth.ts: middleware runs on the edge and cannot import Mongo-backed modules.

function portalHost(): string {
  return (process.env.PORTAL_HOST?.trim().toLowerCase() || "portal.storedesk.net").replace(/:\d+$/, "");
}

function requestHostname(req: NextRequest): string {
  return (req.headers.get("host") ?? req.nextUrl.host).trim().toLowerCase().replace(/:\d+$/, "");
}

export function isPortalRequest(req: NextRequest): boolean {
  const name = requestHostname(req);
  if (!name) return false;
  if (name === portalHost()) return true;
  return process.env.NODE_ENV !== "production" && name === "portal.localhost";
}

const STATIC_FILE = /\/[^/]+\.[A-Za-z0-9]+$/;

function notFound(api: boolean) {
  return api
    ? refuse(404, "RESOURCE_NOT_FOUND", "Not found")
    : new NextResponse("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
}

const startsWithSegment = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** A portal API change, from a portal page (Origin or Sec-Fetch-Site) and as JSON. The route checks again. */
function fromPortal(req: NextRequest): boolean {
  if (req.headers.get("sec-fetch-site") === "same-origin") return true;
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const configured = process.env.PORTAL_ORIGIN?.trim().replace(/\/+$/, "");
  if (configured && origin === configured) return true;
  try {
    return new URL(origin).host.toLowerCase() === (req.headers.get("host") ?? req.nextUrl.host).trim().toLowerCase();
  } catch {
    return false;
  }
}

function routePortal(req: NextRequest): NextResponse {
  const { pathname } = req.nextUrl;
  // Staff never sign in on the portal host.
  if (startsWithSegment(pathname, "/api/v1/admin") || startsWithSegment(pathname, "/api/admin") || pathname.startsWith("/admin")) {
    return notFound(pathname.startsWith("/api/"));
  }
  if (startsWithSegment(pathname, "/api/v1/portal") && MUTATIONS.has(req.method)) {
    if (!fromPortal(req)) return refuse(403, "CSRF_REJECTED", "This request didn't come from the StoreDesk portal.");
    if (!isJson(req)) return refuse(415, "UNSUPPORTED_MEDIA_TYPE", "Send the request as application/json.");
  }
  if (
    startsWithSegment(pathname, "/api") ||
    startsWithSegment(pathname, "/_next") ||
    startsWithSegment(pathname, "/brand") ||
    STATIC_FILE.test(pathname)
  ) {
    return NextResponse.next();
  }
  const url = req.nextUrl.clone();
  url.pathname = pathname === "/" ? "/portal" : `/portal${pathname}`;
  return NextResponse.rewrite(url);
}

/** The portal and the admin console are never shown inside another site's frame (clickjacking). */
function noFraming<T extends Response>(res: T): T {
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (isPortalRequest(req)) return noFraming(routePortal(req));
  // Broad on purpose (the sign-in gate too); the redirect below matches /admin and /admin/… only.
  if (pathname.startsWith("/admin")) return noFraming(await guard(req));
  return guard(req);
}

/** The staff guards, unchanged, for every host but the portal's. */
async function guard(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // The portal lives only on its own host.
  if (startsWithSegment(pathname, "/portal") || startsWithSegment(pathname, "/api/v1/portal")) {
    return notFound(pathname.startsWith("/api/"));
  }
  const adminApi = pathname.startsWith("/api/v1/admin") || pathname.startsWith("/api/admin");

  // Every change to the admin API — staff sign-in and sign-out included —
  // must come from the admin console, as JSON (no form can send that).
  if (adminApi && MUTATIONS.has(req.method)) {
    if (!fromAdminConsole(req)) {
      return refuse(403, "CSRF_REJECTED", "This request didn't come from the StoreDesk admin console.");
    }
    if (!isJson(req)) {
      return refuse(415, "UNSUPPORTED_MEDIA_TYPE", "Send the request as application/json.");
    }
  }

  const authed = isValidAdminCookie(req.cookies.get(adminCookieName())?.value);

  if (pathname.startsWith("/api/v1/admin")) {
    if (!authed) {
      // The standard error shape every route answers with.
      return refuse(401, "UNAUTHORIZED", "Sign in again.");
    }
    return NextResponse.next();
  }

  if (startsWithSegment(pathname, "/admin")) {
    if (!authed) {
      const url = req.nextUrl.clone();
      url.pathname = "/admin-gate";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

/**
 * The staff paths, plus every other path so the portal host can be routed (and /portal kept off the
 * main site). Next's build output is left out; on the main site everything else passes straight on.
 */
export const config = {
  matcher: [
    "/admin/:path*",
    "/api/v1/admin/:path*",
    "/api/admin/:path*",
    "/((?!_next/static|_next/image|favicon.ico).*)"
  ]
};

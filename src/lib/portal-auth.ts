import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { AppUserModel, PortalSessionModel, TenantStoreModel, UserAssignmentModel } from "@/models/ControlPlane";
import { ControlPlaneError, constantTimeEqual, publicId, randomSecret, safeJson, sha256 } from "@/lib/control-plane-security";
import { ORG_ADMIN_ROLE_ID } from "@/lib/roles";

/**
 * The customer portal's session (docs/design/portal-build-2026-11.md, "Session").
 *
 * - Cookie `__Host-sd_portal` in production (`sd_portal` on http://portal.localhost), httpOnly,
 *   SameSite=Lax, Secure in production, Path=/. Value `pps_<id>.<secret>`; only the SHA-256 of the
 *   secret is stored (`PortalSession`). Never the staff `ses_` prefix: the two sessions are separate
 *   and neither opens the other's routes.
 * - 14 days, slid forward at most once a day while the person keeps using it.
 * - Every state-changing portal route calls `assertPortalWrite`: JSON only, and from the portal's
 *   own origin (store tunnels share the site, so SameSite alone is not enough).
 * - `requirePortalStore` answers 404, never 403, for a store the person does not own, so a store id
 *   cannot be probed.
 */

type Doc = Record<string, unknown>;

export const PORTAL_SESSION_DAYS = 14;
const DAY_MS = 86_400_000;
const SESSION_MS = PORTAL_SESSION_DAYS * DAY_MS;
const SLIDE_AFTER_MS = DAY_MS;
const USER_AGENT_MAX = 512;

export function portalCookieName(): string {
  return process.env.NODE_ENV === "production" ? "__Host-sd_portal" : "sd_portal";
}

function cookieOptions(expires?: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(expires ? { expires } : { maxAge: 0 })
  };
}

// ── Hosts and origins ────────────────────────────────────────────────────────

/** The portal's host name: PORTAL_HOST, default portal.storedesk.net. */
export function portalHost(): string {
  return (process.env.PORTAL_HOST?.trim().toLowerCase() || "portal.storedesk.net").replace(/:\d+$/, "");
}

/** Whether a host name (no port) is the portal's. `portal.localhost` too, outside production. */
export function isPortalHostname(hostname: string): boolean {
  const name = hostname.trim().toLowerCase().replace(/:\d+$/, "");
  if (!name) return false;
  if (name === portalHost()) return true;
  return process.env.NODE_ENV !== "production" && name === "portal.localhost";
}

/**
 * Where links in portal emails point. PORTAL_ORIGIN when set; otherwise https://<PORTAL_HOST> in
 * production and http://portal.localhost:3000 in development.
 */
export function portalOrigin(): string {
  const configured = process.env.PORTAL_ORIGIN?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  return process.env.NODE_ENV === "production" ? `https://${portalHost()}` : "http://portal.localhost:3000";
}

function requestHost(req: Request): string {
  const header = req.headers.get("host")?.trim().toLowerCase();
  if (header) return header;
  try {
    return new URL(req.url).host.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * A change the portal's own pages made: sent as JSON (no HTML form can), and from the portal's
 * origin — `Sec-Fetch-Site: same-origin`, or an `Origin` that is this portal host (the configured
 * PORTAL_ORIGIN, or the very host the request was sent to when that host is a portal host). The
 * browser sets both headers and a page cannot forge them; a store tunnel page is the same *site*
 * but never the same *origin*.
 */
export function assertPortalWrite(req: Request): void {
  const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    throw new ControlPlaneError(415, "UNSUPPORTED_MEDIA_TYPE", "Send the request as application/json.");
  }
  if (req.headers.get("sec-fetch-site") === "same-origin") return;
  const origin = req.headers.get("origin");
  if (origin) {
    const allowed = process.env.PORTAL_ORIGIN?.trim().replace(/\/+$/, "");
    if (allowed && origin === allowed) return;
    try {
      const url = new URL(origin);
      const secureEnough = url.protocol === "https:" || process.env.NODE_ENV !== "production";
      if (secureEnough && isPortalHostname(url.hostname) && url.host.toLowerCase() === requestHost(req)) return;
    } catch {
      /* not a URL: refused below */
    }
  }
  throw new ControlPlaneError(403, "CSRF_REJECTED", "This request didn't come from the StoreDesk portal.");
}

// ── Sessions ─────────────────────────────────────────────────────────────────

export type PortalUser = { appUserId: string; email: string; name: string };

export type PortalAuth = PortalUser & {
  sessionId: string;
  /** Set when this request slid the session forward: the route re-sends the cookie with it. */
  refreshed: { token: string; expiresAt: Date } | null;
};

function cookieFromHeader(header: string | null, name: string): string {
  for (const part of header?.split(";") ?? []) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

/** The portal cookie from the request. Works outside a Next request scope (tests). */
export async function readPortalToken(req: Request): Promise<string> {
  const fromHeader = cookieFromHeader(req.headers.get("cookie"), portalCookieName());
  if (fromHeader) return fromHeader;
  try {
    return (await cookies()).get(portalCookieName())?.value ?? "";
  } catch {
    return "";
  }
}

function splitToken(token: string): { sessionId: string; secret: string } | null {
  const [sessionId, secret, extra] = token.split(".");
  if (!sessionId?.startsWith("pps_") || !secret || extra !== undefined) return null;
  return { sessionId, secret };
}

/** Start a session for an account that just proved who it is. */
export async function createPortalSession(
  appUserId: string,
  req: Request
): Promise<{ token: string; expiresAt: Date }> {
  await connectDb();
  const sessionId = publicId("pps");
  const secret = randomSecret(32);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_MS);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || "";
  await PortalSessionModel.create({
    sessionId,
    secretHash: sha256(secret),
    appUserId,
    expiresAt,
    lastSeenAt: now,
    // Only a hash of the address, like every other record here.
    ...(ip ? { ip: sha256(ip).slice(0, 16) } : {}),
    userAgent: (req.headers.get("user-agent") ?? "").slice(0, USER_AGENT_MAX) || undefined
  });
  return { token: `${sessionId}.${secret}`, expiresAt };
}

const signInAgain = () => new ControlPlaneError(401, "AUTHENTICATION_REQUIRED", "Please sign in again.");

/** The signed-in person, or 401. Slides the session forward once a day. */
export async function requirePortalUser(req: Request): Promise<PortalAuth> {
  await connectDb();
  const token = await readPortalToken(req);
  const parts = splitToken(token);
  if (!parts) throw signInAgain();
  const now = new Date();
  const session = (await PortalSessionModel.findOne({ sessionId: parts.sessionId, expiresAt: { $gt: now } })
    .select("+secretHash")
    .lean()) as Doc | null;
  if (!session || !constantTimeEqual(String(session.secretHash), sha256(parts.secret))) throw signInAgain();

  const user = (await AppUserModel.findOne({ appUserId: session.appUserId })
    .select("appUserId email name status passwordChangedAt")
    .lean()) as Doc | null;
  // A session signed in before the password last changed (reset, or set by an admin) is over.
  const changed = user?.passwordChangedAt ? new Date(String(user.passwordChangedAt)).getTime() : 0;
  const started = session.createdAt ? new Date(String(session.createdAt)).getTime() : 0;
  if (!user || user.status !== "active" || started < changed) {
    await PortalSessionModel.deleteOne({ sessionId: parts.sessionId });
    throw signInAgain();
  }

  let refreshed: PortalAuth["refreshed"] = null;
  const lastSeen = session.lastSeenAt ? new Date(String(session.lastSeenAt)).getTime() : 0;
  if (now.getTime() - lastSeen >= SLIDE_AFTER_MS) {
    const expiresAt = new Date(now.getTime() + SESSION_MS);
    await PortalSessionModel.updateOne({ sessionId: parts.sessionId }, { $set: { lastSeenAt: now, expiresAt } });
    refreshed = { token, expiresAt };
  }
  return {
    appUserId: String(user.appUserId),
    email: String(user.email),
    name: user.name ? String(user.name) : "",
    sessionId: parts.sessionId,
    refreshed
  };
}

/** The stores this person owns: an active owner assignment on a store that is not closed. */
export async function ownedStoreIds(appUserId: string): Promise<string[]> {
  await connectDb();
  const assignments = (await UserAssignmentModel.find({ appUserId, status: "active", role: ORG_ADMIN_ROLE_ID })
    .select("storeId")
    .lean()) as Doc[];
  const ids = [...new Set(assignments.map((row) => String(row.storeId ?? "")).filter(Boolean))];
  if (!ids.length) return [];
  const stores = (await TenantStoreModel.find({ storeId: { $in: ids }, status: { $ne: "closed" } })
    .select("storeId")
    .lean()) as Doc[];
  return stores.map((store) => String(store.storeId));
}

/** The person, and the store — only when they own it. Anything else is 404. */
export async function requirePortalStore(req: Request, storeId: string): Promise<PortalAuth & { store: Doc }> {
  const auth = await requirePortalUser(req);
  const notYours = new ControlPlaneError(404, "RESOURCE_NOT_FOUND", "We couldn't find that store.");
  if (!storeId || typeof storeId !== "string") throw notYours;
  const owner = await UserAssignmentModel.exists({
    appUserId: auth.appUserId,
    storeId,
    status: "active",
    role: ORG_ADMIN_ROLE_ID
  });
  if (!owner) throw notYours;
  const store = (await TenantStoreModel.findOne({ storeId, status: { $ne: "closed" } }).lean()) as Doc | null;
  if (!store) throw notYours;
  return { ...auth, store };
}

/** End the session this request carries, if any. */
export async function endPortalSession(req: Request): Promise<void> {
  const parts = splitToken(await readPortalToken(req));
  if (!parts) return;
  await connectDb();
  await PortalSessionModel.deleteOne({ sessionId: parts.sessionId });
}

// ── Responses ────────────────────────────────────────────────────────────────

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

/** A portal answer: scrubbed by safeJson, never cached, and the cookie re-sent when it slid. */
export function portalJson(body: unknown, init: { status?: number; auth?: Pick<PortalAuth, "refreshed"> | null } = {}) {
  const res = NextResponse.json(safeJson(body), { status: init.status ?? 200, headers: NO_STORE });
  if (init.auth?.refreshed) setPortalCookie(res, init.auth.refreshed);
  return res;
}

export function setPortalCookie(res: NextResponse, session: { token: string; expiresAt: Date }): NextResponse {
  res.cookies.set(portalCookieName(), session.token, cookieOptions(session.expiresAt));
  return res;
}

export function clearPortalCookie(res: NextResponse): NextResponse {
  res.cookies.set(portalCookieName(), "", cookieOptions());
  return res;
}

import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

/** Host routing for the customer portal (docs/design/portal-build-2026-11.md, "Host routing"). */

afterEach(() => vi.unstubAllEnvs());

const passed = (res: Response) => res.headers.get("x-middleware-next") === "1";
const rewrittenTo = (res: Response) => {
  const header = res.headers.get("x-middleware-rewrite");
  return header ? new URL(header).pathname : null;
};

describe("portal host routing", () => {
  it("rewrites pages on the portal host to /portal", async () => {
    vi.stubEnv("PORTAL_HOST", "portal.storedesk.net");
    expect(rewrittenTo(await middleware(new NextRequest("https://portal.storedesk.net/")))).toBe("/portal");
    expect(rewrittenTo(await middleware(new NextRequest("https://portal.storedesk.net/stores/abc")))).toBe("/portal/stores/abc");
    expect(rewrittenTo(await middleware(new NextRequest("http://portal.localhost:3000/sign-up")))).toBe("/portal/sign-up");
  });

  it("passes the API, build files, brand and static files through on the portal host", async () => {
    for (const path of ["/api/v1/portal/me", "/_next/static/chunk.js", "/brand/logo.svg", "/favicon.ico", "/icon.png"]) {
      expect(passed(await middleware(new NextRequest(`https://portal.storedesk.net${path}`)))).toBe(true);
    }
  });

  it("answers 404 for the admin on the portal host", async () => {
    for (const path of ["/admin", "/admin/stores", "/admin-gate", "/api/v1/admin/dashboard", "/api/admin/login"]) {
      expect((await middleware(new NextRequest(`https://portal.storedesk.net${path}`))).status).toBe(404);
    }
  });

  it("answers 404 for the portal on any other host, and leaves the main site's own pages alone", async () => {
    for (const path of ["/portal", "/portal/sign-in", "/api/v1/portal/me"]) {
      expect((await middleware(new NextRequest(`https://storedesk.net${path}`))).status).toBe(404);
    }
    for (const path of ["/", "/verify", "/reset-password", "/download", "/api/v1/app-auth/sign-in"]) {
      expect(passed(await middleware(new NextRequest(`https://storedesk.net${path}`)))).toBe(true);
    }
  });

  it("does not treat portal.localhost as the portal in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await middleware(new NextRequest("http://portal.localhost:3000/portal"))).status).toBe(404);
  });

  it("refuses a portal API change from another origin on the portal host", async () => {
    const cross = new NextRequest("https://portal.storedesk.net/api/v1/portal/stores", {
      method: "POST",
      headers: { origin: "https://evil.tunnels.storedesk.net", "content-type": "application/json" },
      body: "{}"
    });
    expect((await middleware(cross)).status).toBe(403);
    const own = new NextRequest("https://portal.storedesk.net/api/v1/portal/stores", {
      method: "POST",
      headers: { origin: "https://portal.storedesk.net", "content-type": "application/json" },
      body: "{}"
    });
    expect(passed(await middleware(own))).toBe(true);
  });

  it("forbids framing on the portal host and the admin pages, and only there", async () => {
    for (const url of ["https://portal.storedesk.net/", "https://portal.storedesk.net/api/v1/portal/me", "https://storedesk.net/admin", "https://storedesk.net/admin-gate"]) {
      const res = await middleware(new NextRequest(url));
      expect(res.headers.get("x-frame-options")).toBe("DENY");
      expect(res.headers.get("content-security-policy")).toBe("frame-ancestors 'none'");
    }
    expect((await middleware(new NextRequest("https://storedesk.net/download"))).headers.get("x-frame-options")).toBeNull();
  });

  it("lets the signed-out staff sign-in gate through (no redirect loop), with the framing headers", async () => {
    for (const url of ["https://storedesk.net/admin-gate", "https://storedesk.net/admin-gate?next=%2Fadmin", "https://storedesk.net/admin-gate?next=%2Fadmin-gate"]) {
      const res = await middleware(new NextRequest(url));
      expect(passed(res)).toBe(true);
      expect(res.headers.get("location")).toBeNull();
      expect(res.headers.get("x-frame-options")).toBe("DENY");
    }
    const admin = await middleware(new NextRequest("https://storedesk.net/admin"));
    expect(admin.status).toBe(307);
    expect(admin.headers.get("location")).toBe("https://storedesk.net/admin-gate?next=%2Fadmin");
  });

  it("keeps the staff guards on the main host", async () => {
    expect((await middleware(new NextRequest("https://storedesk.net/api/v1/admin/dashboard"))).status).toBe(401);
    expect((await middleware(new NextRequest("https://storedesk.net/admin"))).status).toBe(307);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupMemoryMongo } from "./helpers/mongo";
import { auditActions, call, createAdmin, lastAudit } from "./helpers/api";
import {
  AppUserModel,
  LicenseModel,
  OrganizationModel,
  PortalSessionModel,
  PortalSignupModel,
  TenantStoreModel,
  UserAssignmentModel
} from "@/models/ControlPlane";
import { hashSecret, publicId, resetRateLimitsForTests, safeJson } from "@/lib/control-plane-security";
import { getEmailProvider } from "@/lib/email-provider";
import { upsertStoreLicense } from "@/lib/licenses";
import { requestPasswordReset, resetPassword } from "@/lib/accounts";
import { listAllStores, retryStoreTunnel } from "@/lib/tenant-stores";
import { dashboard } from "@/lib/admin-views";
import { provisionCloudflareTunnel } from "@/lib/cloudflare";
import { POST as signup } from "@/app/api/v1/portal/signup/route";
import { POST as verify } from "@/app/api/v1/portal/signup/verify/route";
import { POST as signInRoute } from "@/app/api/v1/portal/sign-in/route";
import { POST as signOut } from "@/app/api/v1/portal/sign-out/route";
import { POST as passwordReset } from "@/app/api/v1/portal/password-reset/route";
import { GET as me } from "@/app/api/v1/portal/me/route";
import { POST as createStoreRoute } from "@/app/api/v1/portal/stores/route";
import { GET as getStore, PATCH as patchStore } from "@/app/api/v1/portal/stores/[storeId]/route";
import { POST as licenceRequest } from "@/app/api/v1/portal/stores/[storeId]/licence-request/route";
import { POST as setupKeyRoute } from "@/app/api/v1/portal/stores/[storeId]/setup-key/route";

vi.mock("@/lib/store-notify", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/store-notify")>();
  return { ...actual, scheduleNotify: vi.fn(), scheduleAppUserNotify: vi.fn() };
});
vi.mock("@/lib/cloudflare", () => ({
  provisionCloudflareTunnel: vi.fn(async () => ({
    cloudflareToken: "CF_TOKEN_MUST_NOT_LEAK",
    tunnelUrl: "https://pine.tunnels.example",
    tunnelId: "cf-tunnel-1",
    dnsRecordId: "dns-1"
  })),
  deleteCloudflareTunnel: vi.fn(async () => ({ tunnelDeleted: true, dnsDeleted: true })),
  rotateCloudflareTunnel: vi.fn(async () => ({ cloudflareToken: "rotated" }))
}));
vi.mock("@/lib/email-provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/email-provider")>();
  const provider = {
    sendSetupKey: vi.fn(async () => ({ provider: "test", messageId: "m" })),
    sendInvitation: vi.fn(async () => ({ provider: "test", messageId: "m" })),
    sendInstallationReplaced: vi.fn(async () => ({ provider: "test", messageId: "m" })),
    sendPasswordReset: vi.fn(async () => ({ provider: "test", messageId: "m" })),
    sendPortalVerify: vi.fn(async () => ({ provider: "test", messageId: "m" })),
    sendPortalExistingAccount: vi.fn(async () => ({ provider: "test", messageId: "m" })),
    sendLicenceRequested: vi.fn(async () => ({ provider: "test", messageId: "m" }))
  };
  return { ...actual, isEmailConfigured: () => true, getEmailProvider: () => provider };
});

/** The customer portal API (docs/design/portal-build-2026-11.md). */

setupMemoryMongo();

const ORIGIN = "http://portal.localhost:3000";
const PASSWORD = "a long portal password";
const mail = getEmailProvider() as unknown as Record<string, ReturnType<typeof vi.fn>>;

/** A request as the portal page sends it: from its own origin, JSON, with the cookie when given. */
function req(method: string, path: string, options: { body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { origin: ORIGIN, ...(options.headers ?? {}) };
  if (method !== "GET") headers["content-type"] = headers["content-type"] ?? "application/json";
  if (options.cookie) headers.cookie = options.cookie;
  return new Request(`${ORIGIN}/api/v1/portal${path}`, {
    method,
    headers,
    body: method === "GET" ? undefined : JSON.stringify(options.body ?? {})
  });
}

function cookieOf(res: { headers: Headers }): string {
  const header = res.headers.get("set-cookie") ?? "";
  const match = /sd_portal=([^;]*)/.exec(header);
  return match ? `sd_portal=${match[1]}` : "";
}

/** Sign up, read the token from the mocked mail, verify: the person and their cookie. */
async function signedUp(email = "dana@pine.test", name = "Dana") {
  mail.sendPortalVerify.mockClear();
  const started = await call(signup, req("POST", "/signup", { body: { name, email } }));
  expect(started.status).toBe(202);
  const url = new URL(mail.sendPortalVerify.mock.calls[0][0].url);
  const token = url.searchParams.get("token")!;
  const verified = await call(verify, req("POST", "/signup/verify", { body: { token, password: PASSWORD } }));
  expect(verified.status).toBe(200);
  return { cookie: cookieOf(verified), token, appUserId: String((await AppUserModel.findOne({ email }).lean())!.appUserId) };
}

const NEW_STORE = {
  name: "Pine St",
  address: { line1: "9 Pine St", city: "Macon", state: "GA", zip: "31201" },
  timeZone: "America/New_York",
  products: { storedesk: true, lottery: true }
};

async function newStore(cookie: string, body: unknown = NEW_STORE) {
  return call(createStoreRoute, req("POST", "/stores", { body, cookie }));
}

/** No field a portal answer may never carry, anywhere in it. */
function expectNoSecrets(body: unknown) {
  const text = JSON.stringify(body);
  for (const field of ["cloudflareToken", "relayKey", "secretHash", "passwordHash", "tokenHash", "posPassword", "sealedSecret", "workerCredential", "credentialId", "tunnelUrl", "setupKey\""]) {
    expect(text).not.toContain(field);
  }
  expect(text).not.toContain("CF_TOKEN_MUST_NOT_LEAK");
}

let admin: Awaited<ReturnType<typeof createAdmin>>;

beforeEach(async () => {
  vi.clearAllMocks();
  resetRateLimitsForTests();
  process.env.STORE_SECRET_KEY = "store-secret-key-for-tests-0123456789abcdef";
  admin = await createAdmin();
});

afterEach(() => {
  for (const key of ["STORE_SECRET_KEY", "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"]) delete process.env[key];
});

describe("portal sign-up", () => {
  it("answers a known and an unknown address the same, and never changes the existing login", async () => {
    const hash = await hashSecret("the old password");
    await AppUserModel.create({ appUserId: publicId("appu"), email: "known@pine.test", passwordHash: hash, status: "active", createdByAdminId: "adm_x" });

    const fresh = await call(signup, req("POST", "/signup", { body: { name: "New", email: "new@pine.test" } }));
    const known = await call(signup, req("POST", "/signup", { body: { name: "Mallory", email: "known@pine.test" } }));
    expect(fresh.status).toBe(202);
    expect(known.status).toBe(202);
    expect(known.body).toEqual(fresh.body);
    expect(fresh.body).toEqual({ ok: true });

    expect(mail.sendPortalVerify).toHaveBeenCalledTimes(1);
    expect(mail.sendPortalVerify.mock.calls[0][0].url).toMatch(/^http:\/\/portal\.localhost:3000\/verify\?token=/);
    expect(mail.sendPortalExistingAccount).toHaveBeenCalledTimes(1);
    expect(await PortalSignupModel.countDocuments({ email: "known@pine.test" })).toBe(0);
    const user = await AppUserModel.findOne({ email: "known@pine.test" }).select("+passwordHash").lean();
    expect(user!.passwordHash).toBe(hash);
    expect(user!.name).toBeUndefined();
  });

  it("refuses a short password at verify with 400, and the link still works after", async () => {
    await call(signup, req("POST", "/signup", { body: { name: "A", email: "a@pine.test" } }));
    const token = new URL(mail.sendPortalVerify.mock.calls[0][0].url).searchParams.get("token")!;
    const short = await call(verify, req("POST", "/signup/verify", { body: { token, password: "short" } }));
    expect(short.status).toBe(400);
    expect((await call(verify, req("POST", "/signup/verify", { body: { token, password: PASSWORD } }))).status).toBe(200);
  });

  it("takes no password at sign-up, so a second sign-up can't plant one: the verifier chooses it", async () => {
    await call(signup, req("POST", "/signup", { body: { name: "Dana", email: "dana@pine.test" } }));
    const first = new URL(mail.sendPortalVerify.mock.calls[0][0].url).searchParams.get("token")!;
    // Somebody else signs the same address up again: a new link goes to the same mailbox, the old one stops working.
    await call(signup, req("POST", "/signup", { body: { name: "Mallory", email: "dana@pine.test" } }));
    const second = new URL(mail.sendPortalVerify.mock.calls[1][0].url).searchParams.get("token")!;
    expect(mail.sendPortalVerify.mock.calls[1][0]).not.toHaveProperty("name");
    expect((await call(verify, req("POST", "/signup/verify", { body: { token: first, password: PASSWORD } }))).status).toBe(400);
    expect((await call(verify, req("POST", "/signup/verify", { body: { token: second, password: PASSWORD } }))).status).toBe(200);
    const ok = await call(signInRoute, req("POST", "/sign-in", { body: { email: "dana@pine.test", password: PASSWORD } }));
    expect(ok.status).toBe(200);
    const pending = await PortalSignupModel.collection.findOne({});
    expect(pending).toBeNull();
  });

  it("throttles an address after 3 an hour with 429", async () => {
    for (let i = 0; i < 3; i += 1) {
      expect((await call(signup, req("POST", "/signup", { body: { name: "A", email: "a@pine.test" } }))).status).toBe(202);
    }
    const res = await call(signup, req("POST", "/signup", { body: { name: "A", email: "a@pine.test" } }));
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe("SIGNUP_RATE_LIMITED");
  });

  it("verifying creates an active, verified email account and sets the session cookie", async () => {
    const { cookie, appUserId } = await signedUp();
    expect(cookie).toMatch(/^sd_portal=pps_[a-f0-9]{32}\./);
    const user = await AppUserModel.findOne({ appUserId }).lean();
    expect(user).toMatchObject({ status: "active", loginType: "email", createdByAdminId: "portal", name: "Dana" });
    expect(user!.emailVerifiedAt).toBeTruthy();
    expect(await PortalSignupModel.countDocuments({})).toBe(0);
    expect(await PortalSessionModel.countDocuments({ appUserId })).toBe(1);
    const res = await call(me, req("GET", "/me", { cookie }));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: { name: "Dana", email: "dana@pine.test" }, stores: [] });
  });

  it("refuses a used or made-up token with 400 TOKEN_INVALID", async () => {
    const { token } = await signedUp();
    const again = await call(verify, req("POST", "/signup/verify", { body: { token, password: PASSWORD } }));
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe("TOKEN_INVALID");
    const bogus = await call(verify, req("POST", "/signup/verify", { body: { token: "nope", password: PASSWORD } }));
    expect(bogus.body.error.code).toBe("TOKEN_INVALID");
  });
});

describe("portal session", () => {
  it("signs in with the app password check and out with 204", async () => {
    await signedUp();
    const wrong = await call(signInRoute, req("POST", "/sign-in", { body: { email: "dana@pine.test", password: "wrong password" } }));
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe("LOGIN_INVALID");
    const unknown = await call(signInRoute, req("POST", "/sign-in", { body: { email: "nobody@pine.test", password: "wrong password" } }));
    expect(unknown.body.error).toMatchObject({ code: "LOGIN_INVALID", message: wrong.body.error.message });

    const ok = await call(signInRoute, req("POST", "/sign-in", { body: { email: "dana@pine.test", password: PASSWORD } }));
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ ok: true, user: { name: "Dana", email: "dana@pine.test" } });
    const cookie = cookieOf(ok);
    expect((await call(me, req("GET", "/me", { cookie }))).status).toBe(200);

    const out = await call(signOut, req("POST", "/sign-out", { cookie }));
    expect(out.status).toBe(204);
    expect(out.headers.get("set-cookie")).toMatch(/sd_portal=;/);
    expect((await call(me, req("GET", "/me", { cookie }))).status).toBe(401);
  });

  it("ends portal sessions when the password is reset or set by an admin", async () => {
    const first = await signedUp();
    const reset = await requestPasswordReset("dana@pine.test");
    await resetPassword(reset!.credential, "a brand new password");
    expect((await call(me, req("GET", "/me", { cookie: first.cookie }))).status).toBe(401);

    const ok = await call(signInRoute, req("POST", "/sign-in", { body: { email: "dana@pine.test", password: "a brand new password" } }));
    const cookie = cookieOf(ok);
    expect((await call(me, req("GET", "/me", { cookie }))).status).toBe(200);
    // Any other path that moves passwordChangedAt (an admin's set-password) ends it too.
    await AppUserModel.updateOne({ appUserId: first.appUserId }, { $set: { passwordChangedAt: new Date(Date.now() + 1000) } });
    expect((await call(me, req("GET", "/me", { cookie }))).status).toBe(401);
  });

  it("refuses a staff session cookie and no cookie with 401", async () => {
    expect((await call(me, req("GET", "/me"))).status).toBe(401);
    expect((await call(me, req("GET", "/me", { cookie: `sd_portal=${admin.token}` }))).status).toBe(401);
  });

  it("refuses a write from another origin (403) or not as JSON (415)", async () => {
    const { cookie } = await signedUp();
    const tunnel = await call(createStoreRoute, req("POST", "/stores", { body: NEW_STORE, cookie, headers: { origin: "https://evil.tunnels.storedesk.net" } }));
    expect(tunnel.status).toBe(403);
    expect(tunnel.body.error.code).toBe("CSRF_REJECTED");
    const noOrigin = new Request(`${ORIGIN}/api/v1/portal/stores`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify(NEW_STORE) });
    expect((await call(createStoreRoute, noOrigin)).status).toBe(403);
    const form = await call(createStoreRoute, req("POST", "/stores", { body: NEW_STORE, cookie, headers: { "content-type": "text/plain" } }));
    expect(form.status).toBe(415);
    const sameOrigin = new Request(`${ORIGIN}/api/v1/portal/stores`, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", cookie },
      body: JSON.stringify(NEW_STORE)
    });
    expect((await call(createStoreRoute, sameOrigin)).status).toBe(201);
    expect(await TenantStoreModel.countDocuments({})).toBe(1);
  });

  it("limits password resets to 3 an hour per address, the same for any address", async () => {
    for (const email of ["dana@pine.test", "nobody@pine.test"]) {
      for (let i = 0; i < 3; i += 1) expect((await call(passwordReset, req("POST", "/password-reset", { body: { email } }))).status).toBe(202);
      expect((await call(passwordReset, req("POST", "/password-reset", { body: { email } }))).status).toBe(429);
    }
  });

  it("limits verify attempts per network, and a made-up token costs no hash", async () => {
    for (let i = 0; i < 20; i += 1) {
      expect((await call(verify, req("POST", "/signup/verify", { body: { token: `nope-${i}`, password: PASSWORD } }))).body.error.code).toBe("TOKEN_INVALID");
    }
    const limited = await call(verify, req("POST", "/signup/verify", { body: { token: "nope", password: PASSWORD } }));
    expect(limited.status).toBe(429);
  });

  it("password reset answers 202 for any address", async () => {
    await signedUp();
    const known = await call(passwordReset, req("POST", "/password-reset", { body: { email: "dana@pine.test" } }));
    const unknown = await call(passwordReset, req("POST", "/password-reset", { body: { email: "nobody@pine.test" } }));
    expect(known.status).toBe(202);
    expect(unknown.body).toEqual(known.body);
    expect(mail.sendPasswordReset).toHaveBeenCalledTimes(1);
  });
});

describe("portal stores", () => {
  it("creates an unlicensed store with no tunnel, owned by the person, audited as them", async () => {
    const { cookie, appUserId } = await signedUp();
    const res = await newStore(cookie);
    expect(res.status).toBe(201);
    expect(res.body.store).toEqual({
      storeId: expect.stringMatching(/^store_/),
      name: "Pine St",
      city: "Macon",
      state: "GA",
      products: { storedesk: true, lottery: true },
      licence: { state: "none" }
    });
    const store = await TenantStoreModel.findOne({ storeId: res.body.store.storeId }).lean();
    expect(store).toMatchObject({ createdVia: "portal", address: "9 Pine St, Macon, GA 31201", contactEmail: "dana@pine.test" });
    expect(store!.addressParts).toMatchObject(NEW_STORE.address);
    expect(store!.tunnelUrl).toBeUndefined();
    expect(vi.mocked(provisionCloudflareTunnel)).not.toHaveBeenCalled();
    expect(await LicenseModel.countDocuments({})).toBe(0);
    expect(await OrganizationModel.countDocuments({ organizationId: store!.organizationId })).toBe(1);
    expect(await UserAssignmentModel.findOne({ appUserId }).lean()).toMatchObject({ role: "org_admin", createdByAdminId: "portal", status: "active" });
    expect((await lastAudit("store.create"))!.actorType).toBe("app_user");
    expectNoSecrets(res.body);
  });

  it("caps an account at 3 stores with 409 STORE_LIMIT", async () => {
    const { cookie } = await signedUp();
    for (let i = 0; i < 3; i += 1) expect((await newStore(cookie, { ...NEW_STORE, name: `Store ${i}` })).status).toBe(201);
    const res = await newStore(cookie, { ...NEW_STORE, name: "Store 4" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("STORE_LIMIT");
  });

  it("never lets two creates at once pass the cap", async () => {
    const { cookie } = await signedUp();
    for (let i = 0; i < 2; i += 1) expect((await newStore(cookie, { ...NEW_STORE, name: `Store ${i}` })).status).toBe(201);
    const racing = await Promise.all([1, 2, 3].map((i) => newStore(cookie, { ...NEW_STORE, name: `Race ${i}` })));
    expect(racing.filter((res) => res.status === 201)).toHaveLength(1);
    expect(racing.every((res) => res.status === 201 || res.status === 409)).toBe(true);
    expect(await TenantStoreModel.countDocuments({})).toBe(3);
    // The lock is released: the next try gets the cap, not "in progress".
    expect((await newStore(cookie, { ...NEW_STORE, name: "Later" })).body.error.code).toBe("STORE_LIMIT");
  });

  it("lists only the person's own stores, and answers 404 for another owner's", async () => {
    const dana = await signedUp("dana@pine.test", "Dana");
    const eve = await signedUp("eve@oak.test", "Eve");
    const danas = (await newStore(dana.cookie)).body.store.storeId;
    await newStore(eve.cookie, { ...NEW_STORE, name: "Oak St" });

    const mine = await call(me, req("GET", "/me", { cookie: dana.cookie }));
    expect(mine.body.stores.map((store: { name: string }) => store.name)).toEqual(["Pine St"]);

    for (const res of [
      await call(getStore, req("GET", `/stores/${danas}`, { cookie: eve.cookie }), { storeId: danas }),
      await call(patchStore, req("PATCH", `/stores/${danas}`, { body: { name: "Mine now" }, cookie: eve.cookie }), { storeId: danas }),
      await call(licenceRequest, req("POST", `/stores/${danas}/licence-request`, { body: { plan: "standard", term: "1y" }, cookie: eve.cookie }), { storeId: danas }),
      await call(setupKeyRoute, req("POST", `/stores/${danas}/setup-key`, { cookie: eve.cookie }), { storeId: danas }),
      await call(getStore, req("GET", "/stores/store_nope", { cookie: eve.cookie }), { storeId: "store_nope" })
    ]) {
      expect(res.status).toBe(404);
    }
    expect((await TenantStoreModel.findOne({ storeId: danas }).lean())!.name).toBe("Pine St");
  });

  it("reads and edits the store's details", async () => {
    const { cookie } = await signedUp();
    const storeId = (await newStore(cookie)).body.store.storeId;
    const detail = await call(getStore, req("GET", `/stores/${storeId}`, { cookie }), { storeId });
    expect(detail.status).toBe(200);
    expect(detail.body).toMatchObject({
      address: NEW_STORE.address,
      timeZone: "America/New_York",
      licence: { state: "none" },
      usage: { pcs: [], people: 1, phoneLink: "not_set_up" },
      setupKeyAvailable: false
    });
    const patched = await call(
      patchStore,
      req("PATCH", `/stores/${storeId}`, { body: { name: "Pine Street", timeZone: "America/Chicago", address: { ...NEW_STORE.address, city: "Atlanta" } }, cookie }),
      { storeId }
    );
    expect(patched.status).toBe(200);
    expect(patched.body).toMatchObject({ name: "Pine Street", city: "Atlanta", timeZone: "America/Chicago" });
    const store = await TenantStoreModel.findOne({ storeId }).lean();
    expect(store!.address).toBe("9 Pine St, Atlanta, GA 31201");
    expect(store!.settingsVersion).toBe(2);
    expect((await lastAudit("store.update"))!.actorType).toBe("app_user");
  });
});

describe("licence request, setup key and the grant", () => {
  it("requests once (201, then 409), the grant closes it and makes the tunnel, then the key is the owner's", async () => {
    const { cookie } = await signedUp();
    const storeId = (await newStore(cookie)).body.store.storeId;

    const early = await call(setupKeyRoute, req("POST", `/stores/${storeId}/setup-key`, { cookie }), { storeId });
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe("STORE_UNLICENSED");

    const asked = await call(licenceRequest, req("POST", `/stores/${storeId}/licence-request`, { body: { plan: "standard", term: "1y", note: "Opening soon" }, cookie }), { storeId });
    expect(asked.status).toBe(201);
    expect(asked.body.licence.state).toBe("requested");
    expect(asked.body.licenceRequest).toMatchObject({ plan: "standard", term: "1y", note: "Opening soon" });
    expect((await lastAudit("portal.licence_requested"))!.actorType).toBe("app_user");
    expect(mail.sendLicenceRequested).toHaveBeenCalledTimes(1);

    const twice = await call(licenceRequest, req("POST", `/stores/${storeId}/licence-request`, { body: { plan: "custom", term: "5y" }, cookie }), { storeId });
    expect(twice.status).toBe(409);

    // The admin sees it, then grants it.
    const listed = (await listAllStores()).find((store) => store.storeId === storeId)!;
    expect(listed.createdVia).toBe("portal");
    expect(listed.licenseRequest).toMatchObject({ plan: "standard", term: "1y", note: "Opening soon" });
    const board = await dashboard();
    expect(board.attention[0]).toMatchObject({ kind: "license_requested", storeId, licenseRequest: { plan: "standard", term: "1y" } });

    process.env.CLOUDFLARE_API_TOKEN = "cf-test-token";
    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-account";
    await upsertStoreLicense(admin, storeId, { plan: "standard", entitlementDays: 365 });
    const granted = await TenantStoreModel.findOne({ storeId }).lean();
    expect(granted!.licenseRequest!.closedAt).toBeTruthy();
    expect(granted!.tunnelUrl).toBe("https://pine.tunnels.example");
    // Named from the store's id, never from the name a stranger typed.
    expect(vi.mocked(provisionCloudflareTunnel).mock.calls[0][1]).toMatch(/^st-[a-f0-9]{10}$/);
    expect(vi.mocked(provisionCloudflareTunnel)).toHaveBeenCalledTimes(1);
    expect((await listAllStores()).find((store) => store.storeId === storeId)!.licenseRequest).toBeNull();
    expect(await auditActions({ action: "store.license_request.close" })).toHaveLength(1);

    const detail = await call(getStore, req("GET", `/stores/${storeId}`, { cookie }), { storeId });
    expect(detail.body.licence.state).toBe("active");
    expect(detail.body.setupKeyAvailable).toBe(true);
    expect(detail.body.usage.phoneLink).toBe("on");
    expect(detail.body.licenceRequest).toBeUndefined();
    expectNoSecrets(detail.body);

    const active = await call(licenceRequest, req("POST", `/stores/${storeId}/licence-request`, { body: { plan: "standard", term: "1y" }, cookie }), { storeId });
    expect(active.status).toBe(409);

    const key = await call(setupKeyRoute, req("POST", `/stores/${storeId}/setup-key`, { cookie }), { storeId });
    expect(key.status).toBe(200);
    expect(Object.keys(key.body)).toEqual(["setupKey"]);
    expect(key.body.setupKey).toMatch(/^set_[a-f0-9]{32}\./);
    expect((await lastAudit("setup_key.issue"))!.actorType).toBe("app_user");

    const again = await call(setupKeyRoute, req("POST", `/stores/${storeId}/setup-key`, { cookie }), { storeId });
    expect(again.body.setupKey).toBe(key.body.setupKey);
    expect((await lastAudit("setup_key.reveal"))!.actorType).toBe("app_user");
  });

  it("Retry tunnel names a portal store by its id too", async () => {
    const { cookie } = await signedUp();
    const storeId = (await newStore(cookie)).body.store.storeId;
    process.env.CLOUDFLARE_API_TOKEN = "cf-test-token";
    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-account";
    await retryStoreTunnel(admin, storeId, {});
    expect(vi.mocked(provisionCloudflareTunnel).mock.calls[0][1]).toMatch(/^st-[a-f0-9]{10}$/);
  });

  it("a granted licence with no request still leaves nothing open, and no secret in me", async () => {
    const { cookie } = await signedUp();
    const storeId = (await newStore(cookie)).body.store.storeId;
    await upsertStoreLicense(admin, storeId, { plan: "standard", entitlementDays: 365 });
    const res = await call(me, req("GET", "/me", { cookie }));
    expect(res.body.stores[0].licence.state).toBe("active");
    expectNoSecrets(res.body);
    expectNoSecrets(safeJson(res.body));
  });
});

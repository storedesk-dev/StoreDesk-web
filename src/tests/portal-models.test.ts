import { describe, expect, it } from "vitest";
import { setupMemoryMongo } from "./helpers/mongo";
import { normalizeStoreSettings } from "@/lib/store-settings";
import {
  AuditEventModel,
  LoginThrottleModel,
  PortalSessionModel,
  PortalSignupModel,
  TenantStoreModel
} from "@/models/ControlPlane";

/** The customer portal's data (docs/design/portal-build-2026-11.md, "Data"): shapes, secrets and indexes. */

setupMemoryMongo();

const hour = 60 * 60_000;

async function indexNamed(model: { collection: { indexes(): Promise<Array<Record<string, unknown>>> } }, key: Record<string, number>) {
  const indexes = await model.collection.indexes();
  return indexes.find((index) => JSON.stringify(index.key) === JSON.stringify(key));
}

function store(storeId: string, extra: Record<string, unknown> = {}) {
  return { organizationId: "org_1", storeId, name: storeId, ...extra };
}

describe("PortalSignup", () => {
  it("lower-cases the email, keeps one row per address, hides the token hash and keeps no password", async () => {
    await PortalSignupModel.create({
      email: "  Dana@Pine-St.Test ",
      name: "Dana",
      // Not a field any more (the password is chosen at verify); strict mode drops it.
      passwordHash: "argon",
      tokenHash: "t1",
      expiresAt: new Date(Date.now() + 24 * hour),
      createdIp: "203.0.113.9"
    });
    const row = await PortalSignupModel.findOne({ email: "dana@pine-st.test" }).lean();
    expect(row).toMatchObject({ email: "dana@pine-st.test", name: "Dana", createdIp: "203.0.113.9" });
    expect(row).not.toHaveProperty("passwordHash");
    expect(row).not.toHaveProperty("tokenHash");
    expect(row?.createdAt).toBeInstanceOf(Date);

    // Looked up by the token hash even though it is not selected.
    expect(await PortalSignupModel.countDocuments({ tokenHash: "t1" })).toBe(1);
    const withSecrets = await PortalSignupModel.findOne({ tokenHash: "t1" }).select("+tokenHash").lean();
    expect(withSecrets).toMatchObject({ tokenHash: "t1" });
    const raw = await PortalSignupModel.collection.findOne({ email: "dana@pine-st.test" });
    expect(raw).not.toHaveProperty("passwordHash");
    expect(PortalSignupModel.schema.path("passwordHash")).toBeUndefined();

    await expect(
      PortalSignupModel.create({ email: "DANA@pine-st.test", name: "D", tokenHash: "t2", expiresAt: new Date() })
    ).rejects.toMatchObject({ code: 11000 });
    await expect(
      PortalSignupModel.create({ email: "other@pine-st.test", name: "O", tokenHash: "t1", expiresAt: new Date() })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("expires at expiresAt through a TTL index", async () => {
    await PortalSignupModel.init();
    expect(await indexNamed(PortalSignupModel, { expiresAt: 1 })).toMatchObject({ expireAfterSeconds: 0 });
    expect(await indexNamed(PortalSignupModel, { email: 1 })).toMatchObject({ unique: true });
    expect(await indexNamed(PortalSignupModel, { tokenHash: 1 })).toMatchObject({ unique: true });
  });
});

describe("PortalSession", () => {
  it("has a unique session id, a hidden secret hash, an appUserId index and a TTL", async () => {
    await PortalSessionModel.create({
      sessionId: "pps_1",
      secretHash: "h",
      appUserId: "appu_1",
      expiresAt: new Date(Date.now() + 14 * 24 * hour),
      ip: "203.0.113.9",
      userAgent: "test"
    });
    const row = await PortalSessionModel.findOne({ sessionId: "pps_1" }).lean();
    expect(row).toMatchObject({ appUserId: "appu_1", ip: "203.0.113.9", userAgent: "test" });
    expect(row).not.toHaveProperty("secretHash");
    await expect(
      PortalSessionModel.create({ sessionId: "pps_1", secretHash: "h2", appUserId: "appu_2", expiresAt: new Date() })
    ).rejects.toMatchObject({ code: 11000 });

    expect(await indexNamed(PortalSessionModel, { expiresAt: 1 })).toMatchObject({ expireAfterSeconds: 0 });
    expect(await indexNamed(PortalSessionModel, { appUserId: 1 })).toBeTruthy();
    expect(await indexNamed(PortalSessionModel, { sessionId: 1 })).toMatchObject({ unique: true });
  });
});

describe("Store.licenseRequest and createdVia", () => {
  it("defaults createdVia to admin and has no licence request until one is made", async () => {
    await TenantStoreModel.create(store("store_a"));
    const row = await TenantStoreModel.findOne({ storeId: "store_a" }).lean();
    expect(row?.createdVia).toBe("admin");
    expect(row).not.toHaveProperty("licenseRequest");
  });

  it("validates plan, term, createdVia and the 500-character note", async () => {
    const request = { requestedAt: new Date(), requestedBy: "appu_1", plan: "standard", term: "1y", note: "x".repeat(500) };
    await expect(TenantStoreModel.create(store("store_ok", { createdVia: "portal", licenseRequest: request }))).resolves.toBeTruthy();
    await expect(TenantStoreModel.create(store("store_b", { licenseRequest: { ...request, note: "x".repeat(501) } }))).rejects.toThrow(/note/);
    await expect(TenantStoreModel.create(store("store_c", { licenseRequest: { ...request, plan: "gold" } }))).rejects.toThrow(/plan/);
    await expect(TenantStoreModel.create(store("store_d", { licenseRequest: { ...request, term: "2y" } }))).rejects.toThrow(/term/);
    await expect(TenantStoreModel.create(store("store_e", { createdVia: "api" }))).rejects.toThrow(/createdVia/);
    await expect(TenantStoreModel.create(store("store_f", { licenseRequest: { plan: "custom", term: "other" } }))).rejects.toThrow(/requestedAt/);
  });

  it("keeps an optional address in parts, with a two-letter upper-case state", async () => {
    await TenantStoreModel.create(store("store_p", { addressParts: { line1: " 9 Pine St ", city: "Macon", state: "ga", zip: "31201" } }));
    const row = await TenantStoreModel.findOne({ storeId: "store_p" }).lean();
    expect(row?.addressParts).toEqual({ line1: "9 Pine St", city: "Macon", state: "GA", zip: "31201" });
    await expect(TenantStoreModel.create(store("store_q", { addressParts: { state: "Georgia" } }))).rejects.toThrow(/state/);
    expect((await TenantStoreModel.create(store("store_r"))).toObject()).not.toHaveProperty("addressParts");
  });

  it("keeps a Lottery-only store's StoreDesk switch off, and reads a missing one as on", async () => {
    await TenantStoreModel.create([
      store("store_lottery_only", { settings: { storedesk: { appEnabled: false }, capabilities: { lottery: true } } }),
      store("store_default")
    ]);
    const only = await TenantStoreModel.findOne({ storeId: "store_lottery_only" }).lean();
    expect(only?.settings?.storedesk).toEqual({ appEnabled: false });
    expect(normalizeStoreSettings(only?.settings).storedesk).toEqual({ appEnabled: false });
    const plain = await TenantStoreModel.findOne({ storeId: "store_default" }).lean();
    expect(plain?.settings?.storedesk).toEqual({ appEnabled: true });

    // Older documents have no such path at all.
    await TenantStoreModel.collection.insertOne({ ...store("store_legacy"), settings: { timeZone: null } });
    const legacy = await TenantStoreModel.findOne({ storeId: "store_legacy" }).lean();
    expect(legacy?.settings?.storedesk).toBeUndefined();
    expect(normalizeStoreSettings(legacy?.settings).storedesk).toEqual({ appEnabled: true });

    // Writing the whole settings object back keeps false (no default overwrites it).
    await TenantStoreModel.updateOne({ storeId: "store_lottery_only" }, { $set: { settings: normalizeStoreSettings(only?.settings) } });
    expect((await TenantStoreModel.findOne({ storeId: "store_lottery_only" }).lean())?.settings?.storedesk).toEqual({ appEnabled: false });
  });

  it("finds open requests, oldest first, through the partial index", async () => {
    const at = (minutes: number) => new Date(Date.now() - minutes * 60_000);
    await TenantStoreModel.create([
      store("store_new", { licenseRequest: { requestedAt: at(5), requestedBy: "appu_1", plan: "standard", term: "1y" } }),
      store("store_old", { licenseRequest: { requestedAt: at(50), requestedBy: "appu_2", plan: "custom", term: "other", note: "Two PCs" } }),
      store("store_closed", { licenseRequest: { requestedAt: at(90), requestedBy: "appu_3", plan: "standard", term: "5y", closedAt: at(1) } }),
      store("store_none")
    ]);
    const filter = { "licenseRequest.requestedAt": { $exists: true }, "licenseRequest.closedAt": null };
    const open = await TenantStoreModel.find(filter).sort({ "licenseRequest.requestedAt": 1 }).lean();
    expect(open.map((row) => row.storeId)).toEqual(["store_old", "store_new"]);

    const index = await indexNamed(TenantStoreModel, { "licenseRequest.closedAt": 1, "licenseRequest.requestedAt": 1 });
    expect(index).toMatchObject({
      name: "open_license_requests",
      partialFilterExpression: { "licenseRequest.requestedAt": { $exists: true } }
    });
    const plan = await TenantStoreModel.find(filter).sort({ "licenseRequest.requestedAt": 1 }).explain("queryPlanner");
    expect(JSON.stringify(plan)).toContain("open_license_requests");
  });
});

describe("throttle and audit indexes", () => {
  it("counts portal sign-ups in LoginThrottle under their own keys", async () => {
    const expiresAt = new Date(Date.now() + hour);
    await LoginThrottleModel.create([
      { key: "portal-signup:ip:abc", count: 1, expiresAt },
      { key: "portal-signup:email:def", count: 1, expiresAt }
    ]);
    expect(await LoginThrottleModel.countDocuments({ key: /^portal-signup:/ })).toBe(2);
    expect(await indexNamed(LoginThrottleModel, { expiresAt: 1 })).toMatchObject({ expireAfterSeconds: 0 });
  });

  it("indexes the audit list's sort, with and without a store", async () => {
    await AuditEventModel.init();
    expect(await indexNamed(AuditEventModel, { occurredAt: -1, _id: -1 })).toBeTruthy();
    expect(await indexNamed(AuditEventModel, { storeId: 1, occurredAt: -1, _id: -1 })).toBeTruthy();
    expect(await indexNamed(AuditEventModel, { storeId: 1, occurredAt: -1 })).toBeUndefined();
  });
});

import { describe, expect, it, vi } from "vitest";
import { setupMemoryMongo } from "./helpers/mongo";
import { call, request } from "./helpers/api";
import { seedDevData } from "@/lib/dev-seed";
import { POST as login } from "@/app/api/admin/login/route";
import { POST as enroll } from "@/app/api/v1/app-auth/enroll/route";
import { normalizeStoreSettings } from "@/lib/store-settings";
import { coveringLicense } from "@/lib/licenses";
import {
  AppUserModel,
  LicenseModel,
  OrganizationModel,
  SetupKeyModel,
  TenantStoreModel,
  UserAssignmentModel
} from "@/models/ControlPlane";

vi.mock("@/lib/store-notify", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/store-notify")>()),
  scheduleNotify: vi.fn(),
  scheduleAppUserNotify: vi.fn()
}));

/** `npm run dev:local`'s sample data, built through the same calls the admin routes use. */

setupMemoryMongo();

describe("seedDevData", () => {
  it("seeds an admin, a master-license and a store-wise organization, four roles and both kinds of user", async () => {
    delete process.env.CLOUDFLARE_API_TOKEN;
    const seed = await seedDevData({ adminPassword: "local-admin-pass", userPassword: "local-user-pass" });
    expect(seed.admin).toEqual({ email: "admin@storedesk.local", password: "local-admin-pass" });

    const signIn = await call(
      login,
      request("POST", "/api/admin/login", { body: { email: seed.admin.email, password: seed.admin.password } })
    );
    expect(signIn.status).toBe(200);

    const org = await OrganizationModel.findOne({ slug: "example-retail" }).lean();
    expect((org?.roles as Array<{ roleId: string }>).map((role) => role.roleId)).toEqual([
      "org_admin",
      "store_manager",
      "cashier",
      "viewer"
    ]);

    expect(org?.licensing).toBeUndefined();
    const corner = await OrganizationModel.findOne({ slug: "corner-mart" }).lean();
    expect(corner).toMatchObject({ name: "Corner Mart Group" });
    expect(corner?.licensing).toBeUndefined();

    // Four licenses, one per licensed store, and none of any other kind.
    const licenses = await LicenseModel.find({}).lean();
    expect(licenses).toHaveLength(4);
    expect(licenses.every((license) => license.scope === "store" && license.storeId)).toBe(true);

    const byName = async (prefix: string) => (await TenantStoreModel.findOne({ name: new RegExp(`^${prefix}`) }).lean())!;
    const main = await byName("Store 42");
    const elm = await byName("Store 17");
    const hwy = await byName("Store 88");
    const five = await byName("Store 5 ");
    const six = await byName("Store 6 ");
    // Each store's covering license is its own, and no two stores share one.
    const covering = new Map<string, string>();
    for (const store of [main, elm, hwy, five]) {
      const license = await coveringLicense(store);
      expect(license?.storeId).toBe(store.storeId);
      covering.set(String(store.storeId), String(license?.licenseId));
    }
    expect(new Set(covering.values()).size).toBe(4);
    expect(await coveringLicense(six)).toBeNull();
    expect(seed.stores.map((store) => store.license)).toEqual([
      `own license ${(await coveringLicense(main))?.licenseNumber}`,
      `own license ${(await coveringLicense(elm))?.licenseNumber}`,
      `own license ${(await coveringLicense(hwy))?.licenseNumber}`,
      `own license ${(await coveringLicense(five))?.licenseNumber}`,
      "Unlicensed",
      "Unlicensed, licence requested (standard, 1 year)"
    ]);
    expect(seed.organizations.map((entry) => entry.slug)).toEqual(["example-retail", "corner-mart", "pine-st"]);
    expect(normalizeStoreSettings(main.settings).capabilities).toEqual({ fuel: true, lottery: true, coam: false, ebt: true, moneyOrder: true, prepaidGift: false });
    expect(normalizeStoreSettings(main.settings).integrations.googleSheets).toMatchObject({ enabled: true, spreadsheetId: null });
    expect(normalizeStoreSettings(elm.settings).capabilities).toEqual({ fuel: null, lottery: null, coam: null, ebt: null, moneyOrder: null, prepaidGift: null });
    expect((await TenantStoreModel.find({}).lean()).every((store) => store.tunnelStatus === "not_configured" && !store.tunnelUrl)).toBe(true);

    const users = await AppUserModel.find({}).lean();
    expect(users.map((user) => user.status).sort()).toEqual(["active", "active", "active", "pending_enrollment"]);
    expect(users.filter((user) => user.loginType === "managed")).toHaveLength(2);
    expect(await UserAssignmentModel.countDocuments({ status: "active" })).toBe(6);
    // The owner reaches all three Example Retail stores, one explicit row each (D-22).
    const ownerRows = await UserAssignmentModel.find({ role: "org_admin", status: "active", organizationId: org?.organizationId }).lean();
    expect(ownerRows.map((row) => String(row.storeId)).sort()).toEqual([main.storeId, elm.storeId, hwy.storeId].sort());
    expect(await SetupKeyModel.countDocuments({ status: "shown" })).toBe(1);

    // The portal-made store: unlicensed, an open request, owned by an email login that proved its address.
    const nine = await byName("Store 9 ");
    expect(await coveringLicense(nine)).toBeNull();
    expect(nine.createdVia).toBe("portal");
    expect(nine.addressParts).toEqual({ line1: "9 Pine St", city: "Macon", state: "GA", zip: "31201" });
    expect(main.addressParts).toBeUndefined();
    expect(main.createdVia).toBe("admin");
    const portalOwner = await AppUserModel.findOne({ email: seed.portal.email }).lean();
    expect(portalOwner).toMatchObject({ status: "active", loginType: "email", createdByAdminId: "portal" });
    expect(portalOwner?.emailVerifiedAt).toBeInstanceOf(Date);
    expect(nine.licenseRequest).toMatchObject({
      requestedBy: portalOwner?.appUserId,
      plan: "standard",
      term: "1y",
      note: "Opening next month"
    });
    expect(nine.licenseRequest?.closedAt).toBeUndefined();
    expect(seed.portal).toMatchObject({ storeId: nine.storeId, store: "Store 9 · Pine St", password: "local-user-pass" });
    const nineRows = await UserAssignmentModel.find({ storeId: nine.storeId, status: "active" }).lean();
    expect(nineRows.map((row) => [row.appUserId, row.role, row.createdByAdminId])).toEqual([[portalOwner?.appUserId, "org_admin", "portal"]]);
    const open = await TenantStoreModel.find({ "licenseRequest.requestedAt": { $exists: true }, "licenseRequest.closedAt": null })
      .sort({ "licenseRequest.requestedAt": 1 })
      .lean();
    expect(open.map((store) => store.storeId)).toEqual([nine.storeId]);

    const invited = seed.users.find((user) => user.kind === "invite")!;
    const enrolled = await call(
      enroll,
      request("POST", "/api/v1/app-auth/enroll", {
        body: { enrollmentCredential: invited.invitationCode, password: "a-new-password", deviceName: "web", audience: "desktop" }
      })
    );
    expect(enrolled.status).toBe(201);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { setupMemoryMongo } from "./helpers/mongo";
import { call, createAdmin, request, seedOrganization, type TestAdmin } from "./helpers/api";
import { GET as list } from "@/app/api/v1/admin/audit/route";
import { publicId } from "@/lib/control-plane-security";
import { auditSummary, humanizeAction } from "@/lib/audit";
import { AppUserModel, AuditEventModel, InternalAdminModel } from "@/models/ControlPlane";

vi.mock("@/lib/store-notify", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/store-notify")>()),
  scheduleNotify: vi.fn(),
  scheduleAppUserNotify: vi.fn()
}));
vi.mock("@/lib/cloudflare", () => ({
  provisionCloudflareTunnel: vi.fn(async () => null),
  deleteCloudflareTunnel: vi.fn(async () => true)
}));

/** GET /api/v1/admin/audit: every store's activity, filtered and paged, labels only. */

setupMemoryMongo();

let admin: TestAdmin;
let storeA: string;
let storeB: string;
let orgA: string;

type Entry = { id: string; at: string; actorEmail: string | null; action: string; storeId: string | null; storeName: string | null; summary: string };

/** An event at a fixed time, written straight to the collection (metadata deliberately unscrubbed). */
async function event(input: {
  at: string;
  action: string;
  storeId?: string;
  actorType?: "internal_admin" | "app_user" | "worker" | "system";
  actorId?: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
}) {
  const auditEventId = publicId("aud");
  await AuditEventModel.create({
    auditEventId,
    organizationId: orgA,
    storeId: input.storeId,
    actorType: input.actorType ?? "internal_admin",
    actorId: input.actorId ?? admin.adminId,
    action: input.action,
    targetType: input.targetType ?? "store",
    targetId: input.targetId ?? input.storeId ?? "none",
    correlationId: publicId("corr"),
    metadata: input.metadata ?? {},
    occurredAt: new Date(input.at)
  });
  return auditEventId;
}

const get = (query = "", token: string | null = admin.token) =>
  call(list, request("GET", `/api/v1/admin/audit${query}`, { token: token ?? undefined }));

beforeEach(async () => {
  admin = await createAdmin();
  const a = await seedOrganization(admin, { storeName: "Store A" });
  const b = await seedOrganization(admin, { slug: "other-retail", name: "Other Retail", storeName: "Store B" });
  orgA = a.organization.organizationId;
  storeA = a.store.storeId;
  storeB = b.store.storeId;
  // The seeding above wrote its own events "now"; these sit in the past so they order predictably.
  await AuditEventModel.deleteMany({});
});

describe("GET /api/v1/admin/audit — guard", () => {
  it("answers 401 without a session and 403 for an inactive admin", async () => {
    expect((await get("", null)).status).toBe(401);
    expect((await get("", "sess_nope.secret")).status).toBe(401);
    await InternalAdminModel.updateOne({ adminId: admin.adminId }, { $set: { status: "disabled" } });
    const res = await get();
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("AUTHORIZATION_DENIED");
  });
});

describe("GET /api/v1/admin/audit — list", () => {
  it("lists every store newest first with store names, actor e-mail and a summary", async () => {
    await event({ at: "2026-11-01T10:00:00Z", action: "store.create", storeId: storeA });
    await event({ at: "2026-11-02T10:00:00Z", action: "store.settings.update", storeId: storeB });
    await event({ at: "2026-11-03T10:00:00Z", action: "edge.access_sync", storeId: storeA, actorType: "worker", actorId: "winst_1", targetType: "worker_installation", targetId: "winst_1" });

    const res = await get();
    expect(res.status).toBe(200);
    expect(res.body.nextCursor).toBeNull();
    const entries = res.body.entries as Entry[];
    // Store pulls are left out unless asked for.
    expect(entries.map((entry) => entry.action)).toEqual(["store.settings.update", "store.create"]);
    expect(entries[0]).toEqual({
      id: expect.stringMatching(/^aud_/),
      at: "2026-11-02T10:00:00.000Z",
      actorEmail: admin.email,
      action: "store.settings.update",
      storeId: storeB,
      storeName: "Store B",
      summary: "Changed the store's features on Store B"
    });

    const pulls = await get("?action=edge.access_sync");
    expect(pulls.body.entries).toHaveLength(1);
    expect(pulls.body.entries[0]).toMatchObject({ actorEmail: null, storeName: "Store A", summary: "Store PC fetched who can sign in on Store A" });
  });

  it("filters by store, exact action, time range and actor e-mail", async () => {
    const appUserId = publicId("usr");
    await AppUserModel.create({ appUserId, email: "Clerk.Jones@Example.invalid", status: "active", createdByAdminId: admin.adminId });
    await event({ at: "2026-11-01T10:00:00Z", action: "store.create", storeId: storeA });
    await event({ at: "2026-11-02T10:00:00Z", action: "store.settings.update", storeId: storeA });
    await event({ at: "2026-11-03T10:00:00Z", action: "store.settings.update", storeId: storeB });
    await event({ at: "2026-11-04T10:00:00Z", action: "user.enroll", actorType: "app_user", actorId: appUserId, targetType: "app_user", targetId: appUserId });

    const byStore = await get(`?storeId=${storeA}`);
    expect(byStore.body.entries.map((entry: Entry) => entry.action)).toEqual(["store.settings.update", "store.create"]);
    expect(byStore.body.entries.every((entry: Entry) => entry.storeId === storeA)).toBe(true);

    const byAction = await get("?action=store.settings.update");
    expect(byAction.body.entries.map((entry: Entry) => entry.storeName)).toEqual(["Store B", "Store A"]);
    expect((await get("?action=store.settings")).body.entries).toHaveLength(0);

    const range = await get("?from=2026-11-02&to=2026-11-03");
    expect(range.body.entries.map((entry: Entry) => entry.at)).toEqual(["2026-11-03T10:00:00.000Z", "2026-11-02T10:00:00.000Z"]);
    const narrow = await get(`?from=${encodeURIComponent("2026-11-02T09:00:00Z")}&to=${encodeURIComponent("2026-11-02T11:00:00+00:00")}`);
    expect(narrow.body.entries).toHaveLength(1);

    const byClerk = await get("?actor=CLERK.jones");
    expect(byClerk.body.entries).toHaveLength(1);
    expect(byClerk.body.entries[0]).toMatchObject({ actorEmail: "clerk.jones@example.invalid", action: "user.enroll", storeId: null, storeName: null });
    expect((await get("?actor=admin@")).body.entries).toHaveLength(3);
    // A regex character is matched literally.
    expect((await get("?actor=.*")).body.entries).toHaveLength(0);
  });

  it("pages with an opaque cursor, including across events at the same instant", async () => {
    const at = ["2026-11-05T10:00:00Z", "2026-11-04T10:00:00Z", "2026-11-04T10:00:00Z", "2026-11-04T10:00:00Z", "2026-11-01T10:00:00Z"];
    const ids: string[] = [];
    for (const time of [...at].reverse()) ids.unshift(await event({ at: time, action: "store.settings.update", storeId: storeA }));

    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = await get(`?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
      expect(res.status).toBe(200);
      seen.push(...res.body.entries.map((entry: Entry) => entry.id));
      cursor = res.body.nextCursor;
      pages += 1;
    } while (cursor && pages < 10);
    expect(pages).toBe(3);
    expect(seen).toEqual(ids);

    // The cursor carries the store filter's results too.
    const first = await get(`?storeId=${storeA}&limit=4`);
    const rest = await get(`?storeId=${storeA}&limit=4&cursor=${encodeURIComponent(first.body.nextCursor)}`);
    expect([...first.body.entries, ...rest.body.entries].map((entry: Entry) => entry.id)).toEqual(ids);
    expect(rest.body.nextCursor).toBeNull();
  });

  it("answers 400 for bad dates, a bad range, a bad limit or cursor, and 404 for an unknown store", async () => {
    for (const query of ["?from=yesterday", "?to=2026-13-40", "?from=2026-11-05&to=2026-11-01", "?limit=0", "?limit=201", "?limit=ten", "?cursor=nope", `?cursor=${Buffer.from('{"t":"x","i":"y"}').toString("base64url")}`]) {
      const res = await get(query);
      expect(res.status, query).toBe(400);
      expect(res.body.error.code).toBe("REQUEST_INVALID");
    }
    expect((await get("?storeId=store_nope")).status).toBe(404);
    expect((await get("?limit=200")).status).toBe(200);
  });

  it("returns only the contract's fields: no metadata, so no secret reaches the page", async () => {
    await event({
      at: "2026-11-01T10:00:00Z",
      action: "store.tunnel.provision",
      storeId: storeA,
      metadata: {
        cloudflareToken: "cf-tunnel-token-SECRET",
        workerCredential: "wcred_abc.SECRET",
        relayKey: "relay-SECRET",
        posPassword: "register-SECRET",
        setupKey: "sk_live_SECRET",
        note: "plain value that is not a field of the list either"
      }
    });
    const res = await get();
    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(["entries", "nextCursor"]);
    expect(Object.keys(res.body.entries[0]).sort()).toEqual(["action", "actorEmail", "at", "id", "storeId", "storeName", "summary"]);
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/SECRET|wcred_|metadata|plain value/);
  });

  describe("summary words", () => {
    const at = new Date("2026-11-01T00:00:00Z");
    const none = { storeName: null, targetEmail: null };

    it("says what happened in plain words, never the actor, the code or an id", () => {
      expect(auditSummary({ action: "admin.login", actorId: "adm_abc", targetId: "adm_abc", occurredAt: at }, none)).toBe("Signed in");
      expect(
        auditSummary(
          { action: "license.create", occurredAt: at, targetId: "lic_123", metadata: { plan: "standard", entitlementExpiresAt: "2027-11-01T00:00:00Z" } },
          { storeName: "Store 42 · Main St", targetEmail: null }
        )
      ).toBe("Granted a licence (1 year) on Store 42 · Main St");
      expect(auditSummary({ action: "setup_key.issue", targetId: "set_abc", occurredAt: at }, none)).toBe("Made a new setup key");
      expect(auditSummary({ action: "store.tunnel.rotate", occurredAt: at }, none)).toBe("Reset the phone link");
      expect(auditSummary({ action: "installation.replace", occurredAt: at }, none)).toBe("Moved to a new PC");
      expect(auditSummary({ action: "portal.licence_requested", occurredAt: at, metadata: { plan: "standard", term: "5y" } }, none)).toBe(
        "Asked for a licence (Standard, 5 years)"
      );
      expect(auditSummary({ action: "user.create", occurredAt: at, targetId: "appu_1" }, { storeName: null, targetEmail: "dana@pine.test" })).toBe(
        "Added dana@pine.test"
      );
    });

    it("humanises an action nobody has words for yet", () => {
      expect(humanizeAction("store.widget_thing.frob")).toBe("Store widget thing frob");
      expect(auditSummary({ action: "store.widget_thing.frob", occurredAt: at, targetId: "x_1" }, none)).toBe("Store widget thing frob");
    });

    it("leaves ids and metadata out of every summary in the list", async () => {
      await event({ at: "2026-11-04T10:00:00Z", action: "setup_key.reveal", storeId: storeA, targetType: "setup_key", targetId: "set_secretish" });
      const res = await get();
      for (const entry of res.body.entries as Entry[]) {
        expect(entry.summary).not.toMatch(/(adm|set|store|winst|lic|appu|org)_[a-z0-9]/);
        expect(entry.summary).not.toContain(entry.action);
      }
    });
  });
});

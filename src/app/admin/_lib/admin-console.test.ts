import { describe, expect, it, vi } from "vitest";
import { ApiError, auditQuery, type AppUser, type AttentionItem, type Store } from "./api";
import { needsAttention, requestItems, requestSummary, withRequests } from "./attention";
import { NO_FILTERS, auditParams, rangeProblem } from "./audit-filters";
import { phoneLinkState, storeTitle } from "./display";
import { dayEndIso, dayStartIso, daysLeftLabel, daysUntil, formatDate, formatDateTime } from "./format";
import { createStoreChain, recordTag, type NewStoreClient, type NewStoreInput } from "./new-store";
import { peopleAt } from "./people";
import { STORE_TABS, resolveStoreTab, storeHref } from "./store-tabs";

describe("resolveStoreTab", () => {
  it("opens today's tabs as they are", () => {
    for (const t of STORE_TABS) expect(resolveStoreTab(t.key)).toBe(t.key);
  });

  it("maps the old tab names, and the organization page's, to today's", () => {
    expect(resolveStoreTab("license")).toBe("setup");
    expect(resolveStoreTab("licenses")).toBe("setup");
    expect(resolveStoreTab("subscription")).toBe("setup");
    expect(resolveStoreTab("pc")).toBe("setup");
    expect(resolveStoreTab("integrations")).toBe("features");
    expect(resolveStoreTab("roles")).toBe("people");
    expect(resolveStoreTab("access")).toBe("people");
    expect(resolveStoreTab("users")).toBe("people");
    expect(resolveStoreTab("stores")).toBe("overview");
  });

  it("opens Overview for nothing or anything unknown", () => {
    expect(resolveStoreTab(null)).toBe("overview");
    expect(resolveStoreTab("")).toBe("overview");
    expect(resolveStoreTab("billing")).toBe("overview");
  });

  it("links to a tab, leaving Overview off the address", () => {
    expect(storeHref("store_1")).toBe("/admin/stores/store_1");
    expect(storeHref("store_1", "overview")).toBe("/admin/stores/store_1");
    expect(storeHref("st 1", "people")).toBe("/admin/stores/st%201?tab=people");
  });
});

describe("needsAttention", () => {
  const item = (kind: AttentionItem["kind"], storeId: string): AttentionItem => ({
    kind,
    organizationId: "org",
    organizationName: "Org",
    storeId,
    storeName: storeId
  });

  it("puts licence requests first, then no licence, ending, phone link, PC, and drops offline PCs", () => {
    const out = needsAttention([
      item("pc_not_activated", "a"),
      item("store_offline", "b"),
      item("tunnel_failed", "c"),
      item("license_ending", "d"),
      item("store_unlicensed", "e"),
      item("license_requested", "f"),
      item("tunnel_down", "g")
    ]);
    expect(out.map((i) => `${i.kind}:${i.storeId}`)).toEqual([
      "license_requested:f",
      "store_unlicensed:e",
      "license_ending:d",
      "tunnel_failed:c",
      "tunnel_down:g",
      "pc_not_activated:a"
    ]);
  });

  it("keeps the dashboard's order within a kind", () => {
    const out = needsAttention([item("store_unlicensed", "z"), item("store_unlicensed", "a")]);
    expect(out.map((i) => i.storeId)).toEqual(["z", "a"]);
  });

  it("does not list a store with an open request a second time as having no licence", () => {
    const out = needsAttention([item("store_unlicensed", "a"), item("license_requested", "a"), item("store_unlicensed", "b")]);
    expect(out.map((i) => `${i.kind}:${i.storeId}`)).toEqual(["license_requested:a", "store_unlicensed:b"]);
  });
});

describe("licence requests", () => {
  const store = (storeId: string, licenseRequest?: Store["licenseRequest"]): Store => ({
    storeId,
    organizationId: "org",
    name: storeId,
    status: "pending",
    licenseId: null,
    license: null,
    licenseRequest
  });
  const asked = (at: string, extra: Partial<NonNullable<Store["licenseRequest"]>> = {}) => ({
    requestedAt: at,
    requestedBy: "appu_1",
    plan: "standard" as const,
    term: "1y" as const,
    ...extra
  });

  it("lists open requests from the stores read, oldest first", () => {
    const items = requestItems([
      store("new", asked("2026-11-20T00:00:00Z")),
      store("none"),
      store("closed", asked("2026-11-01T00:00:00Z", { closedAt: "2026-11-02T00:00:00Z" })),
      store("old", asked("2026-11-10T00:00:00Z"))
    ]);
    expect(items.map((i) => [i.kind, i.storeId, i.at])).toEqual([
      ["license_requested", "old", "2026-11-10T00:00:00Z"],
      ["license_requested", "new", "2026-11-20T00:00:00Z"]
    ]);
  });

  it("adds only the requests the dashboard did not already send", () => {
    const sent: AttentionItem = { kind: "license_requested", organizationId: "org", organizationName: "", storeId: "a" };
    const merged = withRequests([sent], requestItems([store("a", asked("2026-11-10T00:00:00Z")), store("b", asked("2026-11-11T00:00:00Z"))]));
    expect(merged.map((i) => i.storeId)).toEqual(["a", "b"]);
  });

  it("says what was asked for in plain words", () => {
    expect(requestSummary({ plan: "standard", term: "1y" })).toBe("Standard, 1 year");
    expect(requestSummary({ plan: "custom", term: "5y" })).toBe("Custom, 5 years");
    expect(requestSummary({ plan: "standard", term: "other" })).toBe("Standard, another length");
  });
});

describe("audit filters", () => {
  it("leaves empty filters out of the query", () => {
    expect(auditQuery({})).toBe("");
    expect(auditQuery({ storeId: "store_1", action: " ", actor: null, cursor: "c2" })).toBe("?storeId=store_1&cursor=c2");
    expect(auditQuery({ actor: "a@b.com", from: "2026-11-01T05:00:00.000Z" })).toBe("?from=2026-11-01T05%3A00%3A00.000Z&actor=a%40b.com");
  });

  it("turns local days into the start and end of that day", () => {
    const start = new Date(dayStartIso("2026-11-27")!);
    const end = new Date(dayEndIso("2026-11-27")!);
    expect([start.getFullYear(), start.getMonth(), start.getDate(), start.getHours(), start.getMinutes()]).toEqual([2026, 10, 27, 0, 0]);
    expect([end.getDate(), end.getHours(), end.getMinutes(), end.getSeconds(), end.getMilliseconds()]).toEqual([27, 23, 59, 59, 999]);
    expect(dayStartIso("27/11/2026")).toBeNull();
  });

  it("asks for the store tab's store whatever the store filter says", () => {
    const params = auditParams({ ...NO_FILTERS, storeId: "other", from: "2026-11-01", actor: "rakesh" }, "store_1");
    expect(params).toMatchObject({ storeId: "store_1", from: dayStartIso("2026-11-01"), to: null, actor: "rakesh", action: null });
    expect(auditParams(NO_FILTERS)).toEqual({ storeId: null, from: null, to: null, actor: null, action: null });
  });

  it("flags a start date after the end date", () => {
    expect(rangeProblem({ from: "2026-11-02", to: "2026-11-01" })).toMatch(/after/);
    expect(rangeProblem({ from: "2026-11-01", to: "2026-11-01" })).toBeNull();
    expect(rangeProblem({ from: "2026-11-02", to: "" })).toBeNull();
  });
});

describe("peopleAt", () => {
  const user = (email: string, assignments: AppUser["assignments"]): AppUser => ({ appUserId: email, email, status: "active", assignments });

  it("keeps people with an active assignment to this store, by login", () => {
    const out = peopleAt(
      [
        user("zed@x.com", [{ assignmentId: "1", storeId: "s1", role: "cashier", status: "active" }]),
        user("gone@x.com", [{ assignmentId: "2", storeId: "s1", role: "cashier", status: "revoked" }]),
        user("other@x.com", [{ assignmentId: "3", storeId: "s2", role: "viewer", status: "active" }]),
        user("amy@x.com", [
          { assignmentId: "4", storeId: "s2", role: "viewer", status: "active" },
          { assignmentId: "5", storeId: "s1", role: "store_manager", status: "active" }
        ])
      ],
      "s1"
    );
    expect(out.map((p) => [p.user.email, p.assignment.role])).toEqual([
      ["amy@x.com", "store_manager"],
      ["zed@x.com", "cashier"]
    ]);
  });
});

describe("recordTag", () => {
  it("starts from the store's name, then adds a short ending", () => {
    expect(recordTag("Main Street Fuel", 0)).toBe("main-street-fuel");
    expect(recordTag("Main Street Fuel", 2, () => "ab12")).toBe("main-street-fuel-ab12");
  });

  it("stays short enough for the ending and never comes back empty", () => {
    const tag = recordTag("A very long store name that goes on and on past the limit", 1, () => "zz99");
    expect(tag.length).toBeLessThanOrEqual(40);
    expect(tag.endsWith("-zz99")).toBe(true);
    expect(recordTag("!!!", 0)).toBe("store");
  });
});

describe("createStoreChain", () => {
  const input: NewStoreInput = { name: "Main Street", timeZone: "America/Chicago", licence: { plan: "standard", entitlementDays: 365 } };
  const key = { setupKey: "SDK-1" } as unknown as Awaited<ReturnType<NewStoreClient["issueSetupKey"]>>;

  function client(overrides: Partial<Record<keyof NewStoreClient, ReturnType<typeof vi.fn>>> = {}) {
    return {
      createOrganization: vi.fn().mockResolvedValue({ organization: { organizationId: "org_1" } }),
      createStore: vi.fn().mockResolvedValue({ store: { storeId: "store_1" } }),
      issueSetupKey: vi.fn().mockResolvedValue(key),
      ...overrides
    };
  }

  it("makes the record, the store with its licence, and the setup key", async () => {
    const c = client();
    const seen: unknown[] = [];
    const out = await createStoreChain(c as unknown as NewStoreClient, input, {}, (p) => seen.push(p));
    expect(out).toMatchObject({ organizationId: "org_1", storeId: "store_1", setupKey: key });
    expect(c.createStore).toHaveBeenCalledWith("org_1", expect.objectContaining({ name: "Main Street", storeLicense: input.licence }));
    expect(c.issueSetupKey).toHaveBeenCalledWith("store_1", "show");
    expect(seen).toHaveLength(3);
  });

  it("tries another tag when the first is taken", async () => {
    const taken = new ApiError(409, "SLUG_TAKEN", "Taken");
    const c = client({
      createOrganization: vi.fn().mockRejectedValueOnce(taken).mockResolvedValueOnce({ organization: { organizationId: "org_2" } })
    });
    const out = await createStoreChain(c as unknown as NewStoreClient, input, {});
    expect(out.organizationId).toBe("org_2");
    const tags = c.createOrganization.mock.calls.map((call) => (call[0] as { slug: string }).slug);
    expect(tags[0]).toBe("main-street");
    expect(tags[1]).toMatch(/^main-street-[a-z0-9]{4}$/);
  });

  it("stops after four taken tags, and on any other error at once", async () => {
    const taken = new ApiError(409, "SLUG_TAKEN", "Taken");
    const c = client({ createOrganization: vi.fn().mockRejectedValue(taken) });
    await expect(createStoreChain(c as unknown as NewStoreClient, input, {})).rejects.toBe(taken);
    expect(c.createOrganization).toHaveBeenCalledTimes(4);

    const down = new ApiError(500, "HTTP_500", "Down");
    const d = client({ createOrganization: vi.fn().mockRejectedValue(down) });
    await expect(createStoreChain(d as unknown as NewStoreClient, input, {})).rejects.toBe(down);
    expect(d.createOrganization).toHaveBeenCalledTimes(1);
  });

  it("resumes after a failed store step without making a second record", async () => {
    const c = client({ createStore: vi.fn().mockRejectedValueOnce(new ApiError(500, "HTTP_500", "Down")).mockResolvedValue({ store: { storeId: "store_1" } }) });
    let kept = {};
    await expect(createStoreChain(c as unknown as NewStoreClient, input, {}, (p) => (kept = p))).rejects.toThrow("Down");
    expect(kept).toEqual({ organizationId: "org_1" });

    const out = await createStoreChain(c as unknown as NewStoreClient, input, kept);
    expect(c.createOrganization).toHaveBeenCalledTimes(1);
    expect(c.createStore).toHaveBeenCalledTimes(2);
    expect(out).toMatchObject({ organizationId: "org_1", storeId: "store_1", setupKey: key });
  });

  it("returns a setup key failure as a problem, with the store kept", async () => {
    const c = client({ issueSetupKey: vi.fn().mockRejectedValue(new ApiError(409, "NO_TUNNEL", "The phone link isn't ready.")) });
    const out = await createStoreChain(c as unknown as NewStoreClient, { ...input, deliver: "email" }, {});
    expect(out).toMatchObject({ organizationId: "org_1", storeId: "store_1", keyProblem: "The phone link isn't ready." });
    expect(out.setupKey).toBeUndefined();
    expect(c.issueSetupKey).toHaveBeenCalledWith("store_1", "email");

    const again = await createStoreChain(c as unknown as NewStoreClient, input, out);
    expect(c.createStore).toHaveBeenCalledTimes(1);
    expect(again.keyProblem).toBeDefined();
  });
});

describe("storeTitle", () => {
  it("adds the number only when the name doesn't already say it", () => {
    expect(storeTitle({ name: "Bay Rd", storeNumber: "6" })).toBe("Store 6 · Bay Rd");
    expect(storeTitle({ name: "Store 6 · Bay Rd", storeNumber: "6" })).toBe("Store 6 · Bay Rd");
    expect(storeTitle({ name: "store 42 Main St", storeNumber: "42" })).toBe("store 42 Main St");
    expect(storeTitle({ name: "Store #42", storeNumber: "42" })).toBe("Store #42");
    expect(storeTitle({ name: "42 Main St", storeNumber: "42" })).toBe("42 Main St");
  });

  it("is not fooled by a longer number or a missing one", () => {
    expect(storeTitle({ name: "Store 420 · Elm", storeNumber: "42" })).toBe("Store 42 · Store 420 · Elm");
    expect(storeTitle({ name: "Bay Rd", storeNumber: null })).toBe("Bay Rd");
    expect(storeTitle({ name: "Bay Rd", storeNumber: " " })).toBe("Bay Rd");
    expect(storeTitle({ name: "Store A1 Plaza", storeNumber: "A1" })).toBe("Store A1 Plaza");
  });
});

describe("phoneLinkState", () => {
  const online = { status: "online" as const, since: "2026-11-27T10:00:00Z" };
  const offline = { status: "offline" as const, since: "2026-11-27T09:00:00Z" };

  it("says only 'not set up here' where Cloudflare isn't configured, whatever the live state", () => {
    expect(phoneLinkState({ status: "not_configured" }, online).kind).toBe("not_here");
    expect(phoneLinkState({ status: "not_configured", rotationRequired: true }, offline).kind).toBe("not_here");
  });

  it("shows the setup problem before the live state", () => {
    expect(phoneLinkState(null, online).kind).toBe("none");
    expect(phoneLinkState({ status: "missing" }, online).kind).toBe("none");
    expect(phoneLinkState({ status: "ok", rotationRequired: true }, online).kind).toBe("reset");
    expect(phoneLinkState({ status: "failed" }, online).kind).toBe("failing");
  });

  it("shows the live state once the link is set up", () => {
    expect(phoneLinkState({ status: "ok" }, online)).toEqual({ kind: "working", since: online.since });
    expect(phoneLinkState({ status: "ok" }, offline)).toEqual({ kind: "down", since: offline.since });
    expect(phoneLinkState({ status: "ok" }, { status: "unknown", since: null }).kind).toBe("ready");
    expect(phoneLinkState({ status: "ok" }).kind).toBe("ready");
  });
});

describe("licence dates (UTC calendar days)", () => {
  it("shows the UTC day whatever the operator's time zone", () => {
    expect(formatDate("2026-01-01T00:00:00Z")).toBe("Jan 1, 2026");
    expect(formatDate("2026-12-31T23:59:59Z")).toBe("Dec 31, 2026");
    expect(formatDate(null)).toBe("—");
    expect(formatDate("not a date")).toBe("—");
  });

  it("counts calendar days in UTC, the end day itself being 0", () => {
    const now = new Date("2026-11-27T23:30:00Z");
    expect(daysUntil("2026-11-27T00:00:00Z", now)).toBe(0);
    expect(daysUntil("2026-11-28T00:00:00Z", now)).toBe(1);
    expect(daysUntil("2026-12-27T00:00:00Z", now)).toBe(30);
    expect(daysUntil("2026-11-26T23:59:59Z", now)).toBe(-1);
    expect(daysUntil(null, now)).toBeNull();
  });

  it("labels days left", () => {
    const soon = new Date(Date.now() + 3 * 86_400_000).toISOString();
    expect(daysLeftLabel(soon)).toBe("3 days left");
    expect(daysLeftLabel(new Date().toISOString())).toBe("ends today");
  });

  it("keeps event times in local time", () => {
    const at = new Date(2026, 0, 1, 9, 5);
    expect(formatDateTime(at)).toBe("2026-01-01 09:05");
  });
});

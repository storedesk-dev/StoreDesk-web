import { afterEach, describe, expect, it, vi } from "vitest";
import { portalHref, safeNext, signInHref } from "./href";
import {
  NETWORK_MESSAGE,
  PortalApiError,
  createStore,
  getMe,
  isNotFound,
  isUnauthorized,
  messageFor,
  requestLicence,
  revealSetupKey,
  signIn,
  signOut,
  signUp,
  updateStore,
  verifySignup
} from "./api";
import {
  defaultTimeZone,
  formatLicenceDay,
  licenceChip,
  passwordHint,
  pcsSummary,
  peopleSummary,
  productsFor,
  productsLabel,
  relativeTime,
  validateStoreForm
} from "./format";

describe("portal links", () => {
  it("writes bare paths", () => {
    expect(portalHref("/stores/new")).toBe("/stores/new");
  });

  it("keeps only same-site paths for next", () => {
    expect(safeNext("/stores/abc")).toBe("/stores/abc");
    expect(safeNext("//evil.example")).toBeNull();
    expect(safeNext("https://evil.example")).toBeNull();
    expect(safeNext("/\\evil.example")).toBeNull();
    expect(safeNext("")).toBeNull();
    expect(safeNext(null)).toBeNull();
  });

  it("refuses next values a browser would turn into another site", () => {
    for (const next of [
      "/%09/evil.example",
      "/\t/evil.example",
      "/\t/evil",
      "/\n//evil",
      "/\r//evil",
      "/%0a/evil",
      "https:evil",
      "https:/evil",
      "/%2F%2Fevil",
      "/%2f%2fevil",
      "/%5C%5Cevil",
      "/.//evil.example",
      "/./\\evil.example",
      "javascript:alert(1)"
    ]) {
      expect(safeNext(next), JSON.stringify(next)).toBeNull();
    }
  });

  it("keeps the query and hash of a same-site path", () => {
    expect(safeNext("/stores/s1?tab=usage#pcs")).toBe("/stores/s1?tab=usage#pcs");
    expect(safeNext("/stores/a%20b")).toBe("/stores/a%20b");
  });

  it("builds the sign-in link with next", () => {
    expect(signInHref("/stores/s1")).toBe("/sign-in?next=%2Fstores%2Fs1");
    // A raw space is normalised to %20 first, so the query carries %2520 and decodes back to /stores/a%20b.
    expect(signInHref("/stores/a b")).toBe("/sign-in?next=%2Fstores%2Fa%2520b");
    expect(signInHref("/")).toBe("/sign-in");
    expect(signInHref("//evil.example")).toBe("/sign-in");
  });
});

describe("portal wording", () => {
  it("labels every licence state", () => {
    expect(licenceChip({ state: "none" })).toEqual({ label: "No licence yet", tone: "neutral" });
    expect(licenceChip({ state: "requested" })).toEqual({ label: "Licence requested", tone: "info" });
    expect(licenceChip({ state: "active" })).toEqual({ label: "Active", tone: "info" });
    expect(licenceChip({ state: "active", endsAt: "2027-06-15T12:00:00Z" }).label).toBe("Active until Jun 15, 2027");
    expect(licenceChip({ state: "active", endsAt: "2027-01-01T00:00:00Z" }).label).toBe("Active until Jan 1, 2027");
    expect(licenceChip({ state: "ending_soon" }).tone).toBe("warn");
    expect(licenceChip({ state: "expired" })).toEqual({ label: "Expired", tone: "bad" });
    expect(licenceChip({ state: "suspended" })).toEqual({ label: "Suspended", tone: "bad" });
  });

  it("reads licence dates as calendar days in UTC", () => {
    expect(formatLicenceDay("2026-01-01T00:00:00Z")).toBe("Jan 1, 2026");
    expect(formatLicenceDay("2026-12-31T23:59:59Z")).toBe("Dec 31, 2026");
    expect(formatLicenceDay(undefined)).toBe("");
    expect(formatLicenceDay("not a date")).toBe("");
  });

  it("counts PCs and people", () => {
    expect(pcsSummary(2, 3)).toBe("2 of 3 PCs");
    expect(pcsSummary(1, 1)).toBe("1 of 1 PC");
    expect(pcsSummary(2)).toBe("2 PCs");
    expect(peopleSummary(1)).toBe("1 person has access");
    expect(peopleSummary(4)).toBe("4 people have access");
  });

  it("maps the product choice", () => {
    expect(productsFor("both")).toEqual({ storedesk: true, lottery: true });
    expect(productsFor("lottery")).toEqual({ storedesk: false, lottery: true });
    expect(productsLabel({ storedesk: true, lottery: false })).toBe("StoreDesk");
    expect(productsLabel({ storedesk: true, lottery: true })).toBe("StoreDesk and StoreDesk Lottery");
  });

  it("says how long ago", () => {
    const now = Date.parse("2026-11-27T12:00:00Z");
    expect(relativeTime(undefined, now)).toBe("Never");
    expect(relativeTime("2026-11-27T11:59:30Z", now)).toBe("just now");
    expect(relativeTime("2026-11-27T11:55:00Z", now)).toBe("5 minutes ago");
    expect(relativeTime("2026-11-24T12:00:00Z", now)).toBe("3 days ago");
  });
});

describe("portal forms", () => {
  const good = { name: "Main St", line1: "1 Main St", city: "Austin", state: "TX", zip: "78701", timeZone: "America/Chicago" };

  it("accepts a complete store and flags each missing field", () => {
    expect(validateStoreForm(good)).toEqual({});
    const errors = validateStoreForm({ name: " ", line1: "", city: "", state: "", zip: "123", timeZone: "" });
    expect(Object.keys(errors).sort()).toEqual(["city", "line1", "name", "state", "timeZone", "zip"]);
    expect(validateStoreForm({ ...good, zip: "78701-1234" })).toEqual({});
  });

  it("defaults the time zone only for a US zone", () => {
    expect(defaultTimeZone("America/Chicago")).toBe("America/Chicago");
    expect(defaultTimeZone("US/Pacific")).toBe("America/Los_Angeles");
    expect(defaultTimeZone("Europe/London")).toBe("");
    expect(defaultTimeZone(undefined)).toBe("");
  });

  it("gives a plain password hint", () => {
    expect(passwordHint("").ok).toBe(false);
    expect(passwordHint("abcdefghi")).toEqual({ text: "1 more character to go.", ok: false });
    expect(passwordHint("abcdefghij")).toEqual({ text: "Good. Longer is even better.", ok: true });
    expect(passwordHint("a long sentence here").text).toBe("Strong password.");
  });
});

describe("portal API client", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stub(status: number, body?: unknown) {
    const fetchMock = vi.fn(async () =>
      status === 204 ? new Response(null, { status }) : new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  const call = (fetchMock: ReturnType<typeof stub>) => {
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    return { url, init, headers: init.headers as Record<string, string> };
  };

  it("GETs without a body", async () => {
    const fetchMock = stub(200, { user: { name: "A", email: "a@x.co" }, stores: [] });
    await expect(getMe()).resolves.toEqual({ user: { name: "A", email: "a@x.co" }, stores: [] });
    const { url, init } = call(fetchMock);
    expect(url).toBe("/api/v1/portal/me");
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(init.credentials).toBe("same-origin");
    expect(init.cache).toBe("no-store");
  });

  it("sends JSON on every change, {} when empty", async () => {
    const fetchMock = stub(204);
    await expect(signOut()).resolves.toBeUndefined();
    const { url, init, headers } = call(fetchMock);
    expect(url).toBe("/api/v1/portal/sign-out");
    expect(init.method).toBe("POST");
    expect(headers["Content-Type"]).toBe("application/json");
    expect(init.body).toBe("{}");
  });

  it("unwraps the store and the setup key", async () => {
    let fetchMock = stub(201, { store: { storeId: "s1" } });
    const store = await createStore({
      name: "A",
      address: { line1: "1", city: "c", state: "TX", zip: "78701" },
      timeZone: "America/Chicago",
      products: { storedesk: true, lottery: false }
    });
    expect(store.storeId).toBe("s1");
    expect(JSON.parse(call(fetchMock).init.body as string).products).toEqual({ storedesk: true, lottery: false });

    fetchMock = stub(200, { setupKey: "KEY-1" });
    await expect(revealSetupKey("s/1")).resolves.toBe("KEY-1");
    expect(call(fetchMock).url).toBe("/api/v1/portal/stores/s%2F1/setup-key");
    expect(call(fetchMock).init.body).toBe("{}");
  });

  it("signs up with name and email only, and sets the password on verify", async () => {
    let fetchMock = stub(202, { ok: true });
    await signUp({ name: "A", email: "a@x.co" });
    expect(call(fetchMock).url).toBe("/api/v1/portal/signup");
    expect(JSON.parse(call(fetchMock).init.body as string)).toEqual({ name: "A", email: "a@x.co" });

    fetchMock = stub(200, { ok: true });
    await verifySignup({ token: "t1", password: "a long sentence" });
    expect(call(fetchMock).url).toBe("/api/v1/portal/signup/verify");
    expect(JSON.parse(call(fetchMock).init.body as string)).toEqual({ token: "t1", password: "a long sentence" });
  });

  it("PATCHes the store and posts the licence request", async () => {
    let fetchMock = stub(200, {});
    await updateStore("s1", { name: "B" });
    expect(call(fetchMock).init.method).toBe("PATCH");
    expect(call(fetchMock).init.body).toBe('{"name":"B"}');

    fetchMock = stub(200, {});
    await requestLicence("s1", { plan: "standard", term: "1y" });
    expect(call(fetchMock).url).toBe("/api/v1/portal/stores/s1/licence-request");
  });

  it("throws the status and code of a failure", async () => {
    stub(401, { error: { code: "LOGIN_INVALID", message: "nope" } });
    const error = await signIn({ email: "a@x.co", password: "x" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PortalApiError);
    expect(error).toMatchObject({ status: 401, code: "LOGIN_INVALID" });
    expect(isUnauthorized(error)).toBe(true);
    expect(messageFor(error)).toBe("That email and password don't match.");
  });

  it("names a failure with no body by its status", async () => {
    // 404 with no JSON body: res.json() fails, so the code falls back to HTTP_404.
    vi.stubGlobal("fetch", vi.fn(async () => new Response("not json", { status: 404 })));
    const error = await getMe().catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 404, code: "HTTP_404" });
    expect(isNotFound(error)).toBe(true);
  });

  it("turns a network failure into status 0", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("offline"))));
    const error = await getMe().catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 0, code: "NETWORK" });
    expect(messageFor(error)).toBe(NETWORK_MESSAGE);
  });

  it("checks code, then the screen's words, then the 400 message, then the status", () => {
    expect(messageFor(new PortalApiError(409, "STORE_LIMIT", "x"), { 409: "screen" })).toMatch(/already have 3 stores/);
    expect(messageFor(new PortalApiError(409, "CONFLICT", "x"), { 409: "screen" })).toBe("screen");
    expect(messageFor(new PortalApiError(400, "BAD", "Enter a ZIP code."))).toBe("Enter a ZIP code.");
    expect(messageFor(new PortalApiError(503, "X", ""))).toBe("Something went wrong on our side. Try again in a minute.");
    expect(messageFor(new Error("other"))).toBe(NETWORK_MESSAGE);
  });
});

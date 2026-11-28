/**
 * Typed client for the customer portal API, `/api/v1/portal/*`
 * (docs/design/portal-build-2026-11.md, "API").
 *
 * Every fetch the portal makes goes through this module, so the request and answer shapes live in
 * one place and can be diffed against the route handlers. Failures arrive as `{error:{code,message}}`
 * and are thrown as `PortalApiError`; `messageFor` turns one into words for the screen.
 *
 * Every change is sent as JSON (with a body, even an empty one): the portal refuses a state-changing
 * request of any other content type, which is half of its CSRF check. The cookie is httpOnly, so
 * nothing here reads or stores a session.
 */

// ── Shapes ───────────────────────────────────────────────────────────────────

export type LicenceState = "none" | "requested" | "active" | "ending_soon" | "expired" | "suspended";

export type Products = { storedesk: boolean; lottery: boolean };

export type Address = { line1: string; city: string; state: string; zip: string };

export type StoreCard = {
  storeId: string;
  name: string;
  city: string;
  state: string;
  products: Products;
  licence: { state: LicenceState; endsAt?: string };
};

export type LicencePlan = "standard" | "custom";
export type LicenceTerm = "1y" | "5y" | "other";

export type StoreDetail = Omit<StoreCard, "licence"> & {
  address: Address;
  timeZone: string;
  licence: {
    state: LicenceState;
    number?: string;
    plan?: string;
    startsAt?: string;
    endsAt?: string;
    maxPcs?: number;
    offlineGraceDays?: number;
  };
  licenceRequest?: { requestedAt: string; plan: string; term: string; note?: string };
  usage: {
    pcs: { name: string; product: "storedesk" | "lottery"; status: string; lastSeenAt?: string; version?: string }[];
    pcsAllowed?: number;
    people: number;
    phoneLink: "on" | "off" | "not_set_up";
  };
  setupKeyAvailable: boolean;
};

export type Me = { user: { name: string; email: string }; stores: StoreCard[] };

export type NewStore = { name: string; address: Address; timeZone: string; products: Products };
export type StorePatch = { name?: string; address?: Address; timeZone?: string };
export type LicenceRequest = { plan: LicencePlan; term: LicenceTerm; note?: string };

// ── Errors ───────────────────────────────────────────────────────────────────

/** `status` 0 means the request never got an answer (offline, DNS, the server down). */
export class PortalApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "PortalApiError";
  }
}

export const NETWORK_MESSAGE = "Couldn't reach StoreDesk. Check your internet connection and try again.";

/** Words for the codes the portal answers with. A code missing here falls back to its status. */
const CODE_MESSAGES: Record<string, string> = {
  STORE_LIMIT: "You already have 3 stores, the most one account can have. Contact us to add another.",
  STORE_UNLICENSED: "This store needs an active licence before you can set up a PC.",
  TOKEN_INVALID: "This link has expired or was already used. Sign up again to get a new one.",
  LOGIN_INVALID: "That email and password don't match.",
  LOGIN_RATE_LIMITED: "Too many tries. Wait 15 minutes and try again.",
  ACCOUNT_DISABLED: "This account is turned off. Contact us if that's a mistake.",
  ACCOUNT_NOT_SET_UP: "Finish setting up this account from your invitation email first."
};

function statusMessage(status: number): string {
  if (status === 0) return NETWORK_MESSAGE;
  if (status === 401) return "Please sign in again.";
  if (status === 403) return "You can't do that.";
  if (status === 404) return "We couldn't find that.";
  if (status === 409) return "That's already done.";
  if (status === 429) return "Too many tries. Wait a few minutes and try again.";
  if (status >= 500) return "Something went wrong on our side. Try again in a minute.";
  return "Check what you entered and try again.";
}

/**
 * The sentence to show for a failed call. `byStatus` lets a screen say something more exact for its
 * own case, e.g. a 404 on the store page or a 409 on the licence request. A known code wins over
 * both; otherwise a 400 shows the server's own message, which names the field that was wrong.
 */
export function messageFor(error: unknown, byStatus: Partial<Record<number, string>> = {}): string {
  if (!(error instanceof PortalApiError)) return NETWORK_MESSAGE;
  if (CODE_MESSAGES[error.code]) return CODE_MESSAGES[error.code];
  if (byStatus[error.status]) return byStatus[error.status] as string;
  if (error.status === 400 && error.message) return error.message;
  return statusMessage(error.status);
}

export const isUnauthorized = (error: unknown): boolean => error instanceof PortalApiError && error.status === 401;
export const isNotFound = (error: unknown): boolean => error instanceof PortalApiError && error.status === 404;

// ── Transport ────────────────────────────────────────────────────────────────

const BASE = "/api/v1/portal";

async function request<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: method === "GET" ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: method === "GET" ? undefined : JSON.stringify(body ?? {})
    });
  } catch {
    throw new PortalApiError(0, "NETWORK", NETWORK_MESSAGE);
  }

  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const error = (data as { error?: { code?: unknown; message?: unknown } } | null)?.error;
    const code = typeof error?.code === "string" ? error.code : `HTTP_${res.status}`;
    const message = typeof error?.message === "string" ? error.message : statusMessage(res.status);
    throw new PortalApiError(res.status, code, message);
  }
  return data as T;
}

// ── Calls (one per route in the contract) ───────────────────────────────────

/** `POST /signup` — 202 for a new and a known address alike. No password: it is set on the confirm step. */
export const signUp = (input: { name: string; email: string }) => request<{ ok: true }>("POST", "/signup", input);

/**
 * `POST /signup/verify` — the password is chosen here, by whoever holds the emailed link, so nobody
 * can sign up with another person's address and set its password. Sets the session cookie.
 */
export const verifySignup = (input: { token: string; password: string }) =>
  request<{ ok: true }>("POST", "/signup/verify", input);

/** `POST /sign-in` — sets the session cookie. */
export const signIn = (input: { email: string; password: string }) => request<unknown>("POST", "/sign-in", input);

/** `POST /sign-out` — 204; the cookie is cleared. */
export const signOut = () => request<void>("POST", "/sign-out");

/** `POST /password-reset` — 202 whether or not there is an account. */
export const requestPasswordReset = (email: string) => request<{ ok: true }>("POST", "/password-reset", { email });

/** `GET /me` */
export const getMe = () => request<Me>("GET", "/me");

/** `POST /stores` — 201 `{ store }`; 409 `STORE_LIMIT` past 3. */
export const createStore = async (input: NewStore) => (await request<{ store: StoreCard }>("POST", "/stores", input)).store;

const storePath = (storeId: string) => `/stores/${encodeURIComponent(storeId)}`;

/** `GET /stores/{storeId}` — 404 for a store that isn't yours. */
export const getStore = (storeId: string) => request<StoreDetail>("GET", storePath(storeId));

/** `PATCH /stores/{storeId}` */
export const updateStore = (storeId: string, patch: StorePatch) => request<StoreDetail>("PATCH", storePath(storeId), patch);

/** `POST /stores/{storeId}/licence-request` — 409 when a licence is active or a request is open. */
export const requestLicence = (storeId: string, input: LicenceRequest) =>
  request<StoreDetail>("POST", `${storePath(storeId)}/licence-request`, input);

/** `POST /stores/{storeId}/setup-key` — 409 `STORE_UNLICENSED` without an active licence. */
export const revealSetupKey = async (storeId: string) =>
  (await request<{ setupKey: string }>("POST", `${storePath(storeId)}/setup-key`)).setupKey;

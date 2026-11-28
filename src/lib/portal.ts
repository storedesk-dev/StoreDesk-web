import { randomInt } from "node:crypto";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import {
  AppUserModel,
  LICENSE_REQUEST_NOTE_MAX,
  LICENSE_REQUEST_PLANS,
  LICENSE_REQUEST_TERMS,
  LoginThrottleModel,
  LotteryPcModel,
  OrganizationModel,
  PortalSignupModel,
  TenantStoreModel,
  UserAssignmentModel,
  WorkerInstallationModel
} from "@/models/ControlPlane";
import {
  ControlPlaneError,
  publicId,
  randomSecret,
  sha256
} from "@/lib/control-plane-security";
import {
  EmailSchema,
  PORTAL_ACTOR,
  countAttempt,
  createAccountFromSignup,
  normalizeEmail,
  requestPasswordReset,
  signIn
} from "@/lib/accounts";
import { writeAudit } from "@/lib/audit";
import {
  getEmailProvider,
  isEmailConfigured,
  passwordResetEmail,
  portalExistingAccountEmail,
  portalVerifyEmail
} from "@/lib/email-provider";
import { renderText as renderPlain } from "@/lib/email-theme";
import { coveringLicense, expireLapsedLicenses, isEntitled, licenseProblem, openLicenseRequest } from "@/lib/licenses";
import { productFilter, productOf, STOREDESK } from "@/lib/products";
import { remoteStatuses } from "@/lib/remote-status";
import { ORG_ADMIN_ROLE_ID } from "@/lib/roles";
import { suggestSlug, ORG_SLUG } from "@/lib/organizations";
import { insertStore } from "@/lib/tenant-stores";
import { defaultStoreSettings, isValidTimeZone, normalizeStoreSettings, readSettingsVersion } from "@/lib/store-settings";
import { mintReusableKey, readOpenStoreKey } from "@/lib/store-setup-key";
import { PENDING, loadContext, whyBlocked } from "@/lib/setup";
import { scheduleNotify } from "@/lib/store-notify";
import { createPortalSession, ownedStoreIds, portalOrigin, type PortalAuth, type PortalUser } from "@/lib/portal-auth";
import { templateRoles } from "@/lib/role-templates";
import { SITE } from "@/lib/site";

/**
 * The customer portal at portal.storedesk.net (docs/design/portal-build-2026-11.md): a store owner
 * signs up, adds up to three stores, applies for a licence and, once we grant it, reads the setup
 * key for the store PC.
 *
 * What it never answers with: the tunnel token, a worker credential, the relay key, the register
 * password, or anything about a store the person does not own. The setup key leaves only through
 * `portalSetupKey`, on an explicit request, audited. Every write is audited with the owner as actor
 * (`actorType: "app_user"`); rows the portal makes carry `createdByAdminId: "portal"`.
 */

type Doc = Record<string, unknown>;

const text = (value: unknown): string => (typeof value === "string" ? value : value == null ? "" : String(value));
const iso = (value: unknown): string | undefined => {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
export const SIGNUP_PER_IP_PER_HOUR = 10;
export const SIGNUP_PER_EMAIL_PER_HOUR = 3;
const SIGNUP_LINK_HOURS = 24;
/** The most stores one account may own (409 STORE_LIMIT past it). */
export const PORTAL_STORE_LIMIT = 3;
const ENDING_SOON_MS = 30 * DAY_MS;
/** A StoreDesk PC counts as a PC once it has been activated. */
const LIVE_INSTALL = ["active", "degraded", "updating", "rollback", "suspended"];

// ── Shapes (src/app/portal/_lib/api.ts reads exactly these) ─────────────────

export type LicenceState = "none" | "requested" | "active" | "ending_soon" | "expired" | "suspended";
export type Address = { line1: string; city: string; state: string; zip: string };
export type Products = { storedesk: boolean; lottery: boolean };

export type StoreCard = {
  storeId: string;
  name: string;
  city: string;
  state: string;
  products: Products;
  licence: { state: LicenceState; endsAt?: string };
};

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

// ── Schemas ──────────────────────────────────────────────────────────────────

export const PORTAL_PASSWORD_MIN = 10;
const PortalPasswordSchema = z.string().min(PORTAL_PASSWORD_MIN, `password: at least ${PORTAL_PASSWORD_MIN} characters`).max(200);
const NameSchema = z.string().trim().min(1).max(100);

/** No password at sign-up: it is chosen on the verify page, so nobody can plant one on a pending address. */
export const SignupSchema = z.object({ name: NameSchema, email: EmailSchema });
export const VerifySchema = z.object({ token: z.string().trim().min(1).max(200), password: PortalPasswordSchema });
export const SignInSchema = z.object({ email: EmailSchema, password: z.string().min(1).max(200) });
export const PasswordResetSchema = z.object({ email: EmailSchema });

const AddressSchema = z.object({
  line1: z.string().trim().min(1).max(200),
  city: z.string().trim().min(1).max(100),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Use the two-letter state code"),
  zip: z
    .string()
    .trim()
    .regex(/^\d{5}(-\d{4})?$/, "Use a 5-digit ZIP code")
});
const TimeZoneSchema = z.string().trim().refine(isValidTimeZone, "Unknown time zone");

export const NewStoreSchema = z
  .object({
    name: NameSchema,
    address: AddressSchema,
    timeZone: TimeZoneSchema,
    products: z.object({ storedesk: z.boolean(), lottery: z.boolean() })
  })
  .refine((body) => body.products.storedesk || body.products.lottery, {
    message: "Choose StoreDesk, StoreDesk Lottery or both",
    path: ["products"]
  });

export const StorePatchSchema = z
  .object({ name: NameSchema.optional(), address: AddressSchema.optional(), timeZone: TimeZoneSchema.optional() })
  .strict()
  .refine((body) => Object.keys(body).length > 0, { message: "Nothing to change" });

export const LicenceRequestSchema = z
  .object({
    plan: z.enum(LICENSE_REQUEST_PLANS),
    term: z.enum(LICENSE_REQUEST_TERMS),
    note: z
      .string()
      .trim()
      .max(LICENSE_REQUEST_NOTE_MAX)
      .optional()
      .transform((value) => value || undefined)
  })
  .strict();

// ── Sign-up, sign-in, password ───────────────────────────────────────────────

const ipHash = (ip: string) => sha256(ip).slice(0, 16);

/**
 * A limit counted in MongoDB, so every instance sees the same number (the in-memory limiter only
 * sees its own). The key is hashed; 429 with `code` once `limit` is passed within `windowMs`.
 */
export async function portalLimit(scope: string, who: string, limit: number, windowMs: number, code: string, message: string) {
  await connectDb();
  if ((await countAttempt(`portal-${scope}:${sha256(who)}`, new Date(), windowMs)) > limit) {
    throw new ControlPlaneError(429, code, message, true);
  }
}

/** Mail that must not reveal anything to the caller: failures are swallowed, and in development the text is logged. */
async function deliver(label: string, send: () => Promise<unknown>, devText: () => string): Promise<void> {
  if (isEmailConfigured()) {
    await send().catch((error) => {
      console.error(`[portal] ${label} email not sent:`, error instanceof Error ? error.message : error);
    });
  } else if (process.env.NODE_ENV !== "production") {
    // Outside production only: a developer has no other way to finish the flow.
    console.info(`[portal] ${label}`, devText());
  }
}

/**
 * `POST /signup`. Always the same answer (202), whether or not the address has an account, so the
 * form can't be used to find out who does. Limited per network (10 an hour) and per address (3 an
 * hour) in MongoDB, counted before anything else. A repeat for an address still pending just sends
 * a fresh link (the old one stops working); no password is taken here, so there is nothing to replace.
 */
export async function portalSignup(body: z.output<typeof SignupSchema>, ip: string): Promise<void> {
  await connectDb();
  const email = normalizeEmail(body.email);
  const now = new Date();
  const [ipCount, emailCount] = await Promise.all([
    countAttempt(`portal-signup:ip:${sha256(ip)}`, now, HOUR_MS),
    countAttempt(`portal-signup:email:${sha256(email)}`, now, HOUR_MS)
  ]);
  if (ipCount > SIGNUP_PER_IP_PER_HOUR || emailCount > SIGNUP_PER_EMAIL_PER_HOUR) {
    throw new ControlPlaneError(429, "SIGNUP_RATE_LIMITED", "Too many sign-ups. Wait an hour and try again.", true);
  }

  const existing = (await AppUserModel.findOne({ email }).select("appUserId name").lean()) as Doc | null;
  if (existing) {
    // Never touch the existing login; just tell the owner of the address.
    const message = {
      to: email,
      name: existing.name ? text(existing.name) : null,
      signInUrl: `${portalOrigin()}/sign-in`,
      resetUrl: `${portalOrigin()}/forgot-password`
    };
    await deliver(
      "existing account",
      () => getEmailProvider().sendPortalExistingAccount(message),
      () => renderPlain(portalExistingAccountEmail(message))
    );
    return;
  }

  const token = randomSecret(32);
  const update = {
    $set: {
      name: body.name,
      tokenHash: sha256(token),
      expiresAt: new Date(now.getTime() + SIGNUP_LINK_HOURS * HOUR_MS),
      createdIp: ipHash(ip)
    }
  };
  for (let attempt = 0; ; attempt += 1) {
    try {
      await PortalSignupModel.updateOne({ email }, update, { upsert: true, runValidators: true });
      break;
    } catch (error) {
      // Two sign-ups for one address raced to insert; the second one updates.
      if ((error as { code?: number }).code === 11000 && attempt === 0) continue;
      throw error;
    }
  }
  // No name in it: whoever filled the form typed that, and the address is not proved yet.
  const message = { to: email, url: `${portalOrigin()}/verify?token=${encodeURIComponent(token)}` };
  await deliver("verify", () => getEmailProvider().sendPortalVerify(message), () => renderPlain(portalVerifyEmail(message)));
}

/**
 * `POST /signup/verify` `{ token, password }`: the account is made with the password chosen now and
 * a session started. 400 TOKEN_INVALID for a used or expired link.
 */
export async function portalVerify(body: z.output<typeof VerifySchema>, req: Request) {
  const account = await createAccountFromSignup(sha256(body.token.trim()), body.password);
  const session = await createPortalSession(account.appUserId, req);
  return { account, session };
}

/** `POST /sign-in`: the app sign-in (same throttle, same one answer for a wrong email or password). */
export async function portalSignIn(body: z.output<typeof SignInSchema>, ip: string, req: Request) {
  const result = await signIn({ email: body.email, password: body.password, ip });
  const session = await createPortalSession(result.user.appUserId, req);
  return { user: { name: result.user.name ?? "", email: result.user.email }, session };
}

/**
 * `POST /password-reset`: the app reset, always 202. The emailed link goes to the existing
 * storedesk.net/reset-password page (the portal has none of its own).
 */
export async function portalPasswordReset(email: string): Promise<void> {
  const started = await requestPasswordReset(email);
  if (!started) return;
  const message = { email: started.email, name: started.name, credential: started.credential };
  await deliver("password reset", () => getEmailProvider().sendPasswordReset(message), () => passwordResetEmail(message));
}

// ── Views ────────────────────────────────────────────────────────────────────

/** The address in parts; older stores have only the one line, which is parsed when it can be. */
export function addressOf(store: Doc): Address {
  const parts = (store.addressParts ?? null) as Doc | null;
  if (parts && (parts.line1 || parts.city)) {
    return { line1: text(parts.line1), city: text(parts.city), state: text(parts.state), zip: text(parts.zip) };
  }
  const line = text(store.address).trim();
  const match = /^(.*?),\s*([^,]+?),\s*([A-Za-z]{2})\s+(\d{5}(?:-\d{4})?)$/.exec(line);
  if (match) return { line1: match[1].trim(), city: match[2].trim(), state: match[3].toUpperCase(), zip: match[4] };
  return { line1: line, city: "", state: "", zip: "" };
}

export function addressLine(address: Address): string {
  return `${address.line1}, ${address.city}, ${address.state} ${address.zip}`;
}

function productsOf(store: Doc): Products {
  const settings = normalizeStoreSettings(store.settings);
  return { storedesk: settings.storedesk.appEnabled, lottery: settings.capabilities.lottery === true };
}

function licenceStateOf(store: Doc, license: Doc | null, now = Date.now()): LicenceState {
  if (license && isEntitled(license, new Date(now))) {
    const ends = new Date(String(license.entitlementExpiresAt)).getTime();
    return ends - now <= ENDING_SOON_MS ? "ending_soon" : "active";
  }
  if (openLicenseRequest(store)) return "requested";
  if (license?.status === "suspended") return "suspended";
  if (license) return "expired";
  return "none";
}

function storeCard(store: Doc, license: Doc | null): StoreCard {
  const address = addressOf(store);
  const state = licenceStateOf(store, license);
  const endsAt = license && state !== "requested" ? iso(license.entitlementExpiresAt) : undefined;
  return {
    storeId: text(store.storeId),
    name: text(store.name),
    city: address.city,
    state: address.state,
    products: productsOf(store),
    licence: { state, ...(endsAt ? { endsAt } : {}) }
  };
}

async function storeDetail(store: Doc): Promise<StoreDetail> {
  const storeId = text(store.storeId);
  await expireLapsedLicenses({ storeId });
  const license = await coveringLicense(store);
  const card = storeCard(store, license);
  const request = openLicenseRequest(store);

  const [installations, lotteryPcs, people, remote] = (await Promise.all([
    WorkerInstallationModel.find({ storeId, ...productFilter(STOREDESK), status: { $in: LIVE_INSTALL } })
      .select("workerName product status lastSeenAt workerVersion createdAt")
      .sort({ createdAt: 1 })
      .lean(),
    LotteryPcModel.find({ storeId, status: "active" }).select("pcName status lastSeenAt appVersion").lean(),
    UserAssignmentModel.distinct("appUserId", { storeId, status: "active" }),
    remoteStatuses([store])
  ])) as [Doc[], Doc[], unknown[], Awaited<ReturnType<typeof remoteStatuses>>];

  const pcs: StoreDetail["usage"]["pcs"] = [
    ...installations.map((row) => ({
      name: text(row.workerName) || "StoreDesk PC",
      product: productOf(row as { product?: unknown }),
      status: text(row.status),
      ...(iso(row.lastSeenAt) ? { lastSeenAt: iso(row.lastSeenAt) } : {}),
      ...(row.workerVersion ? { version: text(row.workerVersion) } : {})
    })),
    ...lotteryPcs.map((row) => ({
      name: text(row.pcName) || "Lottery PC",
      product: "lottery" as const,
      status: text(row.status),
      ...(iso(row.lastSeenAt) ? { lastSeenAt: iso(row.lastSeenAt) } : {}),
      ...(row.appVersion ? { version: text(row.appVersion) } : {})
    }))
  ];

  const phoneLink: StoreDetail["usage"]["phoneLink"] = !store.tunnelUrl
    ? "not_set_up"
    : remote.get(storeId)?.status === "offline"
      ? "off"
      : "on";

  const entitled = card.licence.state === "active" || card.licence.state === "ending_soon";
  return {
    ...card,
    address: addressOf(store),
    timeZone: normalizeStoreSettings(store.settings).timeZone ?? "",
    licence: {
      state: card.licence.state,
      ...(license
        ? {
            number: text(license.licenseNumber),
            plan: text(license.plan),
            startsAt: iso(license.startsAt),
            endsAt: iso(license.entitlementExpiresAt),
            maxPcs: Number(license.maxPcsPerStore ?? 1),
            offlineGraceDays: typeof license.offlineGraceDays === "number" ? license.offlineGraceDays : 7
          }
        : {})
    },
    ...(request
      ? { licenceRequest: { requestedAt: request.requestedAt, plan: request.plan, term: request.term, ...(request.note ? { note: request.note } : {}) } }
      : {}),
    usage: {
      pcs,
      ...(license ? { pcsAllowed: Number(license.maxPcsPerStore ?? 1) } : {}),
      people: people.length,
      phoneLink
    },
    setupKeyAvailable: entitled && store.status === "active"
  };
}

async function reload(storeId: string): Promise<Doc> {
  return (await TenantStoreModel.findOne({ storeId }).lean()) as Doc;
}

/** `GET /me`: the person and the stores they own. */
export async function portalMe(user: PortalUser): Promise<{ user: { name: string; email: string }; stores: StoreCard[] }> {
  const ids = await ownedStoreIds(user.appUserId);
  if (ids.length) await expireLapsedLicenses({ storeId: { $in: ids } });
  const stores = ids.length ? ((await TenantStoreModel.find({ storeId: { $in: ids } }).sort({ name: 1 }).lean()) as Doc[]) : [];
  const cards = await Promise.all(stores.map(async (store) => storeCard(store, await coveringLicense(store))));
  return { user: { name: user.name, email: user.email }, stores: cards };
}

export async function portalStore(store: Doc): Promise<StoreDetail> {
  return storeDetail(store);
}

// ── Writes ───────────────────────────────────────────────────────────────────

const actor = (user: PortalUser) => ({ actorType: "app_user" as const, actorId: user.appUserId });

const SLUG_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
function slugFor(name: string): string {
  const base = suggestSlug(name).slice(0, 32).replace(/-+$/g, "") || "store";
  let suffix = "";
  for (let i = 0; i < 6; i += 1) suffix += SLUG_ALPHABET[randomInt(SLUG_ALPHABET.length)];
  return `${base}-${suffix}`;
}

/** The hidden organization record a store still sits under (D-22 hides it; S6 removes it). */
async function createHiddenOrganization(user: PortalUser, name: string): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const slug = slugFor(name);
    if (!ORG_SLUG.test(slug)) continue;
    const organizationId = publicId("org");
    try {
      await OrganizationModel.create({
        organizationId,
        name,
        slug,
        billingEmail: user.email,
        status: "active",
        roles: templateRoles(new Date())
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) continue;
      throw error;
    }
    await writeAudit({
      ...actor(user),
      organizationId,
      action: "organization.create",
      targetType: "organization",
      targetId: organizationId,
      metadata: { name, slug, createdVia: "portal" }
    });
    return organizationId;
  }
  throw new ControlPlaneError(503, "STORE_CREATE_BUSY", "Couldn't create the store just now. Try again.", true);
}

const STORE_LOCK_MS = 30_000;

/**
 * One store creation at a time per person, so two at once can't both pass the cap. A row in the
 * throttle collection under `portal-store-lock:<appUserId>`: taken when absent or expired, else the
 * insert hits the unique key. Released when the create ends, either way.
 */
async function withStoreLock<T>(appUserId: string, run: () => Promise<T>): Promise<T> {
  const key = `portal-store-lock:${appUserId}`;
  const now = new Date();
  // Whose lock it is: a create that outlived its 30 s must not release the one that took over.
  const nonce = randomSecret(16);
  try {
    await LoginThrottleModel.collection.findOneAndUpdate(
      { key, expiresAt: { $lte: now } },
      { $set: { count: 1, nonce, expiresAt: new Date(now.getTime() + STORE_LOCK_MS) } },
      { upsert: true }
    );
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      throw new ControlPlaneError(409, "STORE_CREATE_IN_PROGRESS", "A store is already being added. Wait a moment and try again.", true);
    }
    throw error;
  }
  try {
    return await run();
  } finally {
    await LoginThrottleModel.collection.deleteOne({ key, nonce }).catch(() => undefined);
  }
}

/**
 * `POST /stores`: a new store, owned by the person. Unlicensed, and no Cloudflare tunnel — that is
 * made when we grant the licence (lib/licenses.ts). At most three per account.
 */
export async function createPortalStore(user: PortalUser, body: z.output<typeof NewStoreSchema>): Promise<StoreCard> {
  await connectDb();
  return withStoreLock(user.appUserId, () => createStoreLocked(user, body));
}

async function createStoreLocked(user: PortalUser, body: z.output<typeof NewStoreSchema>): Promise<StoreCard> {
  if ((await ownedStoreIds(user.appUserId)).length >= PORTAL_STORE_LIMIT) {
    throw new ControlPlaneError(
      409,
      "STORE_LIMIT",
      `You already have ${PORTAL_STORE_LIMIT} stores, the most one account can have. Contact us to add another.`
    );
  }
  const organizationId = await createHiddenOrganization(user, body.name);
  const storeId = publicId("store");
  const defaults = defaultStoreSettings();
  await insertStore({
    organizationId,
    storeId,
    name: body.name,
    address: addressLine(body.address),
    addressParts: body.address,
    contactEmail: user.email,
    settings: {
      ...defaults,
      timeZone: body.timeZone,
      capabilities: { ...defaults.capabilities, lottery: body.products.lottery },
      storedesk: { appEnabled: body.products.storedesk }
    },
    createdVia: "portal"
  });
  await writeAudit({
    ...actor(user),
    organizationId,
    storeId,
    action: "store.create",
    targetType: "store",
    targetId: storeId,
    metadata: { name: body.name, createdVia: "portal", products: body.products }
  });

  const assignmentId = publicId("assign");
  await UserAssignmentModel.create({
    assignmentId,
    appUserId: user.appUserId,
    organizationId,
    storeId,
    role: ORG_ADMIN_ROLE_ID,
    scopes: ["relay:request"],
    status: "active",
    createdByAdminId: PORTAL_ACTOR
  });
  await writeAudit({
    ...actor(user),
    organizationId,
    storeId,
    action: "assignment.create",
    targetType: "user_assignment",
    targetId: assignmentId,
    metadata: { appUserId: user.appUserId, storeId, role: ORG_ADMIN_ROLE_ID, createdVia: "portal" }
  });
  // No PC yet, so there is no store server to notify.
  return storeCard(await reload(storeId), null);
}

/** `PATCH /stores/{id}`: name, address, time zone. The store's PC hears of it at its next access pull. */
export async function updatePortalStore(
  auth: PortalAuth & { store: Doc },
  body: z.output<typeof StorePatchSchema>
): Promise<StoreDetail> {
  const { store } = auth;
  const storeId = text(store.storeId);
  const organizationId = text(store.organizationId);
  const set: Doc = {};
  const changed: string[] = [];
  if (body.name !== undefined && body.name !== store.name) {
    set.name = body.name;
    changed.push("name");
  }
  if (body.address) {
    const line = addressLine(body.address);
    const before = addressOf(store);
    if (line !== store.address || JSON.stringify(before) !== JSON.stringify(body.address)) {
      set.address = line;
      set.addressParts = body.address;
      changed.push("address");
    }
  }
  if (body.timeZone !== undefined && body.timeZone !== normalizeStoreSettings(store.settings).timeZone) {
    set["settings.timeZone"] = body.timeZone;
    set.settingsVersion = readSettingsVersion(store) + 1;
    changed.push("timeZone");
  }
  if (changed.length) {
    await TenantStoreModel.updateOne({ storeId }, { $set: set }, { runValidators: true });
    await writeAudit({
      ...actor(auth),
      organizationId,
      storeId,
      action: "store.update",
      targetType: "store",
      targetId: storeId,
      metadata: { changed, via: "portal" }
    });
    scheduleNotify({
      organizationId,
      storeId,
      reason: changed.includes("timeZone") ? "store.settings.update" : "store.update"
    });
  }
  return storeDetail(await reload(storeId));
}

/**
 * `POST /stores/{id}/licence-request`: the owner asks for a licence. 409 when one is in force or a
 * request is already open; the open check and the write are one update, so two presses make one
 * request. Audited `portal.licence_requested`; the team is emailed when mail is configured.
 */
export async function requestPortalLicence(
  auth: PortalAuth & { store: Doc },
  body: z.output<typeof LicenceRequestSchema>
): Promise<StoreDetail> {
  const { store } = auth;
  const storeId = text(store.storeId);
  const organizationId = text(store.organizationId);
  await expireLapsedLicenses({ storeId });
  if (isEntitled(await coveringLicense(store))) {
    throw new ControlPlaneError(409, "LICENSE_ACTIVE", "This store already has an active licence.");
  }
  const requestedAt = new Date();
  const written = await TenantStoreModel.updateOne(
    {
      storeId,
      $or: [{ "licenseRequest.requestedAt": { $exists: false } }, { "licenseRequest.closedAt": { $ne: null } }]
    },
    {
      $set: {
        licenseRequest: {
          requestedAt,
          requestedBy: auth.appUserId,
          plan: body.plan,
          term: body.term,
          ...(body.note ? { note: body.note } : {})
        }
      }
    },
    { runValidators: true }
  );
  if (!written.modifiedCount) {
    throw new ControlPlaneError(409, "LICENSE_REQUEST_OPEN", "You've already asked for a licence for this store. We'll be in touch.");
  }
  await writeAudit({
    ...actor(auth),
    organizationId,
    storeId,
    action: "portal.licence_requested",
    targetType: "store",
    targetId: storeId,
    metadata: { plan: body.plan, term: body.term, ...(body.note ? { note: body.note } : {}) }
  });
  if (isEmailConfigured()) {
    await getEmailProvider()
      .sendLicenceRequested({
        to: SITE.email,
        storeName: text(store.name),
        storeId,
        ownerName: auth.name,
        ownerEmail: auth.email,
        plan: body.plan,
        term: body.term,
        note: body.note ?? null
      })
      .catch((error) => {
        console.error("[portal] licence request email not sent:", error instanceof Error ? error.message : error);
      });
  }
  return storeDetail(await reload(storeId));
}

/** What an owner reads when no key can be issued yet; the staff wording names admin buttons. */
const OWNER_BLOCKED: Record<string, string> = {
  STORE_SUSPENDED: "This store is turned off. Contact StoreDesk.",
  TUNNEL_ROTATION_REQUIRED: "We're getting this store ready for a new PC. Try again in a few minutes, or contact StoreDesk.",
  TUNNEL_REQUIRED: "We're still setting up this store's phone link. Try again in a few minutes, or contact StoreDesk.",
  INSTALLATION_LIMIT_REACHED: "This store already has all the PCs its licence allows. Contact StoreDesk to replace one."
};

/**
 * `POST /stores/{id}/setup-key`: the store's setup key, for its owner, only while the store is
 * licensed. The open reusable key when there is one (audited `setup_key.reveal`); otherwise a new
 * one is issued under the same checks as the admin's issue (audited `setup_key.issue`). 10 a minute
 * per person.
 */
export async function portalSetupKey(auth: PortalAuth & { store: Doc }): Promise<{ setupKey: string }> {
  await portalLimit("setup-key", auth.appUserId, 10, 60_000, "RATE_LIMITED", "Too many tries. Wait a minute and try again.");
  const storeId = text(auth.store.storeId);
  const ctx = await loadContext(storeId);
  const organizationId = text(ctx.store.organizationId);
  if (licenseProblem(ctx.license)) {
    throw new ControlPlaneError(409, "STORE_UNLICENSED", "This store needs an active licence before you can set up a PC.");
  }
  if (ctx.store.status !== "active") {
    throw new ControlPlaneError(409, "STORE_SUSPENDED", OWNER_BLOCKED.STORE_SUSPENDED);
  }

  const open = await readOpenStoreKey(organizationId, storeId);
  if (open) {
    await writeAudit({
      ...actor(auth),
      organizationId,
      storeId,
      workerInstallationId: open.workerInstallationId,
      action: "setup_key.reveal",
      targetType: "setup_key",
      targetId: open.keyId,
      metadata: { via: "portal" }
    });
    return { setupKey: open.setupKey };
  }

  const blocked = whyBlocked(ctx);
  if (blocked) {
    throw new ControlPlaneError(409, blocked.code, OWNER_BLOCKED[blocked.code] ?? "A setup key can't be made for this store right now. Contact StoreDesk.");
  }

  let installation = ctx.installations.find((row) => PENDING.includes(text(row.status))) ?? null;
  if (!installation) {
    const workerInstallationId = publicId("winst");
    installation = (
      await WorkerInstallationModel.create({
        organizationId,
        storeId,
        workerInstallationId,
        workerName: `${text(ctx.store.name)} PC`,
        contactEmail: auth.email,
        storeNumberSnapshot: ctx.store.storeNumber,
        addressSnapshot: ctx.store.address,
        status: "awaiting_activation"
      })
    ).toObject() as Doc;
    await writeAudit({
      ...actor(auth),
      organizationId,
      storeId,
      workerInstallationId,
      action: "installation.create",
      targetType: "worker_installation",
      targetId: workerInstallationId,
      metadata: { via: "portal" }
    });
  }
  const workerInstallationId = text(installation.workerInstallationId);
  const minted = await mintReusableKey({
    organizationId,
    storeId,
    workerInstallationId,
    contactEmail: auth.email,
    status: "shown",
    deliveryReason: "portal_show"
  });
  await writeAudit({
    ...actor(auth),
    organizationId,
    storeId,
    workerInstallationId,
    action: "setup_key.issue",
    targetType: "setup_key",
    targetId: minted.keyId,
    metadata: { deliver: "show", via: "portal", reusable: true, readable: minted.readable }
  });
  return { setupKey: minted.plaintext };
}

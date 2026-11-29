import { Schema, model, models } from "mongoose";

const id = { type: String, required: true, index: true } as const;
const tenant = { organizationId: id };
const timestamps = { timestamps: true, versionKey: false } as const;

/** Web-only operator identity. Never an Organization customer login. */
const InternalAdminSchema = new Schema(
  {
    adminId: { ...id, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    status: { type: String, enum: ["active", "disabled"], default: "active" },
    lastLoginAt: Date
  },
  timestamps
);

const AdminSessionSchema = new Schema(
  {
    sessionId: { ...id, unique: true },
    adminId: id,
    secretHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: Date,
    lastSeenAt: Date
  },
  timestamps
);

const OrganizationSchema = new Schema(
  {
    organizationId: { ...id, unique: true },
    name: { type: String, required: true, trim: true },
    /**
     * The org tag phones type. New and edited slugs must match ORG_SLUG in
     * lib/organizations.ts; older slugs that don't keep working for lookup.
     */
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    billingEmail: { type: String, lowercase: true, trim: true },
    // `pending` only for records written by older builds; admins set active | suspended.
    status: { type: String, enum: ["pending", "active", "suspended"], default: "active" },
    roles: { type: Schema.Types.Mixed, default: [] },
    /**
     * How the organization is licensed (lib/licenses.ts): `master` — one master
     * license covers every store — or `storeWise` — each store has its own
     * license or none. Set on create; older records get it from the migration.
     */
    licensing: {
      mode: { type: String, enum: ["master", "storeWise"] }
    }
  },
  timestamps
);

const SubscriptionSchema = new Schema(
  {
    ...tenant,
    subscriptionId: { ...id, unique: true },
    plan: { type: String, enum: ["trial", "standard", "custom"], required: true },
    /** `expired` is written by a check on read once `entitlementExpiresAt` has passed. */
    status: {
      type: String,
      enum: ["trialing", "active", "suspended", "cancelled", "expired"],
      required: true
    },
    startsAt: { type: Date, required: true },
    supportEndsAt: { type: Date, required: true },
    entitlementExpiresAt: { type: Date, required: true },
    offlineGraceDays: { type: Number, min: 0, max: 30, default: 7 },
    /** Counts the stores on this subscription. */
    maxStores: { type: Number, min: 1, required: true },
    /** Per store. */
    maxWorkerInstallations: { type: Number, min: 1, required: true }
  },
  timestamps
);

/**
 * Licenses (docs/design/control-plane-admin.md, "Licenses"). In a master-mode
 * organization its one organization license (the master) covers every store;
 * in a store-wise one each store license covers its one store. Which license
 * covers a store is derived from the mode (lib/licenses.ts), never stored.
 */
const LicenseSchema = new Schema(
  {
    ...tenant,
    licenseId: { ...id, unique: true },
    /** Readable, shown on screens and in the audit: SD-ORG-XXXXXX / SD-STR-XXXXXX. */
    licenseNumber: { type: String, required: true, unique: true },
    scope: { type: String, enum: ["organization", "store"], required: true },
    /** Required when scope is "store". */
    storeId: { type: String, index: true },
    /**
     * `trial` (and status `trialing`) stay in the enums only so a record written before D-23 still
     * loads and validates; nothing writes them now — there is no trial, and the startup migration
     * (`migrateNoTrial`) turns them into standard / active. Staff input is checked in lib/licenses.ts.
     */
    plan: { type: String, enum: ["trial", "standard", "custom"], required: true },
    /** `expired` is written by a check on read once `entitlementExpiresAt` has passed. */
    status: {
      type: String,
      enum: ["trialing", "active", "suspended", "cancelled", "expired"],
      required: true
    },
    startsAt: { type: Date, required: true },
    entitlementExpiresAt: { type: Date, required: true },
    offlineGraceDays: { type: Number, min: 0, max: 30, default: 7 },
    maxPcsPerStore: { type: Number, min: 1, default: 1 },
    notes: { type: String, trim: true, maxlength: 1000 },
    /**
     * `org:<organizationId>` or `store:<storeId>` while the license is not
     * cancelled, unset once it is. Its unique index is what allows at most one
     * non-cancelled organization license per organization and one
     * non-cancelled store license per store.
     */
    coverageKey: { type: String },
    migratedFromSubscription: { type: Boolean }
  },
  timestamps
);
LicenseSchema.index(
  { coverageKey: 1 },
  { unique: true, partialFilterExpression: { coverageKey: { $type: "string" } } }
);

/**
 * Structured store settings (docs/design/control-plane-admin.md). Older
 * records have none of these paths; lib/store-settings.ts reads a missing
 * value as its default.
 */
const StoreSettingsSchema = new Schema(
  {
    // true / false once the owner or an admin answers; null until then ("not
    // answered"), which every consumer reads as present (StoreCapabilitySet).
    capabilities: {
      lottery: { type: Boolean, default: null },
      coam: { type: Boolean, default: null },
      fuel: { type: Boolean, default: null },
      ebt: { type: Boolean, default: null },
      moneyOrder: { type: Boolean, default: null },
      prepaidGift: { type: Boolean, default: null }
    },
    // Whether the store runs StoreDesk Desktop and the StoreDesk Service. On unless the owner
    // chose "Lottery only" in the portal; a missing value reads as on (normalizeStoreSettings).
    storedesk: {
      appEnabled: { type: Boolean, default: true }
    },
    // Whether the store's service takes these figures from the register's reports, and whether
    // it warns about a card/cash mix-up. Not supported yet (owner, 2026-11-28): admin-only, off
    // unless StoreDesk staff turn one on. Older documents have no path; a missing value reads as
    // false (normalizeStoreSettings).
    reportMapping: {
      lotterySalesFromRegister: { type: Boolean, default: false },
      lotteryPayoutFromRegister: { type: Boolean, default: false },
      ebtFromRegister: { type: Boolean, default: false },
      checksFromRegister: { type: Boolean, default: false },
      driveOffsFromRegister: { type: Boolean, default: false },
      cardFlagWarning: { type: Boolean, default: false }
    },
    lottery: {
      // The recording choices are "Coming soon"; null until one ships.
      setupMode: { type: String, default: null },
      // Whether this store may run the StoreDesk Lottery app. Separate from the `lottery`
      // capability, which only says the store sells lottery: a store can sell it and keep its
      // own book. Only a store with this on can set a lottery PC up.
      // Retired 2026-09-23: "Has lottery" is the only switch (D-24). Kept on the schema so an
      // existing document with the field still loads; nothing reads it.
      appEnabled: { type: Boolean, default: false, select: false }
    },
    integrations: {
      googleSheets: {
        enabled: { type: Boolean, default: false },
        spreadsheetUrl: { type: String, default: null },
        spreadsheetId: { type: String, default: null },
        sheetName: { type: String, default: null },
        headerRow: { type: Number, min: 1, max: 1000, default: 1 }
      },
      gtc: {
        status: { type: String, enum: ["coming_soon"], default: "coming_soon" }
      }
    },
    timeZone: { type: String, default: null }
  },
  { _id: false }
);

/**
 * A store owner's "Apply for a licence" from the customer portal. One per store, at most one open:
 * staff grant the licence in the admin, which closes it (`closedAt`) or clears it. Open means
 * `requestedAt` set and `closedAt` missing.
 */
export const LICENSE_REQUEST_PLANS = ["standard", "custom"] as const;
export const LICENSE_REQUEST_TERMS = ["1y", "5y", "other"] as const;
export const LICENSE_REQUEST_NOTE_MAX = 500;
const LicenseRequestSchema = new Schema(
  {
    requestedAt: { type: Date, required: true },
    /** The appUserId of the owner who asked. */
    requestedBy: { type: String, required: true },
    plan: { type: String, enum: LICENSE_REQUEST_PLANS, required: true },
    term: { type: String, enum: LICENSE_REQUEST_TERMS, required: true },
    note: { type: String, trim: true, maxlength: LICENSE_REQUEST_NOTE_MAX },
    closedAt: Date
  },
  { _id: false }
);

/** The address in parts, from the portal's form. `address` stays the one-line form; the portal writes both. */
const AddressPartsSchema = new Schema(
  {
    line1: { type: String, trim: true },
    city: { type: String, trim: true },
    /** Two-letter US state, upper-cased. */
    state: { type: String, trim: true, uppercase: true, match: /^[A-Z]{2}$/ },
    zip: { type: String, trim: true }
  },
  { _id: false }
);

const TenantStoreSchema = new Schema(
  {
    ...tenant,
    storeId: { ...id, unique: true },
    // No license link: coverage follows from the organization's licensing mode
    // (lib/licenses.ts). The migration removes the older licenseId / subscriptionId.
    name: { type: String, required: true, trim: true },
    storeNumber: { type: String, trim: true },
    address: { type: String, trim: true },
    /** Missing on stores made before the portal, and on admin-made stores. */
    addressParts: { type: AddressPartsSchema, default: undefined },
    contactEmail: { type: String, lowercase: true, trim: true },
    status: { type: String, enum: ["pending", "active", "suspended", "closed"], default: "active" },
    settings: { type: StoreSettingsSchema, default: () => ({}) },
    /** +1 on every settings change; a missing value reads as 1. */
    /** Bumped on every change the lottery cloud needs to know about; the push carries it. */
    projectionVersion: { type: Number, default: 1 },
    /** The version the cloud has actually taken. Behind means the hourly reconcile re-pushes. */
    projectionPushedVersion: { type: Number, default: 0 },
    settingsVersion: { type: Number, min: 1, default: 1 },
    /** The store's roles. They hang off the store, like everything else it owns (D-22). */
    roles: { type: [Schema.Types.Mixed], default: undefined },
    tunnelUrl: { type: String, trim: true },
    /** Hostname label the tunnel was (or will be) created under. */
    tunnelLabel: { type: String, trim: true },
    /** Last provisioning outcome; a store with a tunnelUrl reads as provisioned. */
    tunnelStatus: { type: String, enum: ["provisioned", "not_configured", "failed"] },
    tunnelError: { type: String },
    tunnelUpdatedAt: Date,
    /** Cloudflare ids saved when provisioning succeeded; delete and rotate go by these, never by name. */
    tunnelId: { type: String },
    tunnelDnsRecordId: { type: String },
    /**
     * An internal admin allowed the *next* activation to replace the PC that
     * is running now (lib/store-setup-key.ts, `allowPcReplacement`). Without
     * it, a setup key redeemed while a PC is live is refused
     * `PC_ALREADY_ACTIVE`: a key somebody once saw must not silently take the
     * store over. Set for 24 h, spent by the activation that uses it.
     */
    replacementAllowedUntil: Date,
    replacementAllowedByAdminId: { type: String },
    /** The PC was replaced and the tunnel secret is not rotated yet: no setup key until it is. */
    tunnelRotationRequired: { type: Boolean },
    tunnelRotatedAt: Date,
    /** Set when the store's tunnel was deleted; the config sync then answers `tunnel.state: "deleted"`. */
    tunnelDeletedAt: Date,
    /**
     * Last observed remote reachability (lib/remote-status.ts) and since when,
     * for a `since` when Cloudflare gives no timestamp. Unknown is not stored.
     */
    remoteStatus: { type: String, enum: ["online", "offline"] },
    remoteStatusSince: Date,
    /**
     * Register connection only (`posIntegration`, `posIpAddress`,
     * `posUsername`), built by the server — no route accepts a client-supplied
     * configJson, and it never carries roles or the register password.
     */
    configJson: { type: String },
    // Bearer credential for the store hostname. Never selected by default —
    // read it explicitly (`.select("+cloudflareToken")`) at the two places
    // that are allowed to: the audited admin reveal, and edge config sync.
    cloudflareToken: { type: String, trim: true, select: false },
    /**
     * Verifone Commander password, AES-256-GCM encrypted (see lib/store-secrets).
     * Set from the control plane or pushed up by the Worker; delivered only to
     * the authenticated Worker, never to a browser or a phone, and never inside
     * configJson — that blob reaches every signed-in client of the store.
     */
    posPasswordCipher: { type: String, select: false },
    /** Where the store was made. Missing on older records, which read as `admin`. */
    createdVia: { type: String, enum: ["admin", "portal"], default: "admin" },
    /** Missing when the owner never asked from the portal. */
    licenseRequest: { type: LicenseRequestSchema, default: undefined }
  },
  timestamps
);
/**
 * The admin's *Needs attention*: open licence requests, oldest first. Query with
 * `{ "licenseRequest.requestedAt": { $exists: true }, "licenseRequest.closedAt": null }` and sort
 * `{ "licenseRequest.requestedAt": 1 }`. A partial filter cannot say "closedAt missing"
 * (`$exists: false` is refused), so closedAt leads the key instead.
 */
TenantStoreSchema.index(
  { "licenseRequest.closedAt": 1, "licenseRequest.requestedAt": 1 },
  { partialFilterExpression: { "licenseRequest.requestedAt": { $exists: true } }, name: "open_license_requests" }
);

const WorkerInstallationSchema = new Schema(
  {
    ...tenant,
    workerInstallationId: { ...id, unique: true },
    storeId: { type: String, index: true },
    /**
     * Which product this PC runs. StoreDesk and StoreDesk Lottery are separate products with
     * separate installations: a store can have one, the other or both, and a lottery PC must never
     * count against StoreDesk's PC allowance or block its activation. Rows written before the
     * lottery app existed have no value and read as "storedesk" (PRODUCTS in lib/products.ts).
     */
    product: { type: String, enum: ["storedesk", "lottery"], default: "storedesk", index: true },
    /** Older builds only; entitlement comes from the store's covering license. */
    subscriptionId: { type: String },
    workerName: { type: String, required: true, trim: true },
    contactEmail: { type: String, required: true, lowercase: true, trim: true },
    storeNumberSnapshot: String,
    addressSnapshot: String,
    status: {
      type: String,
      enum: [
        "not_installed",
        "installed",
        "awaiting_activation",
        "active",
        "degraded",
        "suspended",
        "updating",
        "rollback",
        // Only lottery installations, retired by D-26: a lottery PC signs in with a person now.
        "revoked"
      ],
      default: "awaiting_activation"
    },
    revokedAt: Date,
    platform: { type: String, enum: ["windows", "macos", "linux"] },
    workerVersion: String,
    electronVersion: String,
    workerCredentialId: String,
    eulaAcceptanceId: String,
    activatedAt: Date,
    firstBootstrapCompletedAt: Date,
    bootstrapVersion: String,
    lastSeenAt: Date,
    lanUrl: { type: String, trim: true }
  },
  timestamps
);
WorkerInstallationSchema.index({ organizationId: 1, storeId: 1 });

const SetupKeySchema = new Schema(
  {
    ...tenant,
    keyId: { ...id, unique: true },
    secretHash: { type: String, required: true, select: false },
    storeId: { type: String, index: true },
    workerInstallationId: { type: String, index: true },
    /** Older builds only; redeem checks the store's covering license. */
    subscriptionId: { type: String },
    contactEmail: { type: String, required: true, lowercase: true, trim: true },
    /**
     * `shown`: handed to the admin once, on screen. `sent` / `delivery_failed`:
     * e-mailed to the store contact (the admin still sees it once). `queued`
     * is only on records written by older builds.
     */
    status: {
      type: String,
      enum: ["queued", "shown", "sent", "delivery_failed", "consumed", "expired", "revoked"],
      default: "shown"
    },
    /**
     * Reusable store key (owner decision 2026-09-17, "Replace PC"): it never
     * expires and is not used up. Redeeming it activates a PC for the same
     * installation and replaces whichever PC held it (old credential revoked,
     * tunnel secret rotated). Valid until an admin rotates it. False on the
     * single-use keys older builds issued.
     */
    reusable: { type: Boolean, default: false },
    /**
     * The key's secret sealed with STORE_SECRET_KEY (lib/store-secrets.ts), so
     * an authorised admin, or the store's own PC, can read the key again.
     * `select: false`, and named so safeJson() scrubs it. Missing when
     * STORE_SECRET_KEY was not configured at issue: the key works but can't be
     * shown again until it is rotated.
     */
    sealedSecret: { type: String, select: false },
    /** Single-use keys only; reusable keys never expire. */
    expiresAt: {
      type: Date,
      required(this: { reusable?: boolean }) {
        return !this.reusable;
      },
      index: true
    },
    /** The first redeem. */
    consumedAt: Date,
    /** Reusable keys: the latest redeem and how many activations the key has made. */
    lastRedeemedAt: Date,
    redeemCount: { type: Number, default: 0 },
    revokedAt: Date,
    /** Why an admin or a migration revoked it, e.g. `d26_lottery_sign_in`. */
    revokedReason: { type: String },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 8 },
    deliveryProvider: String,
    deliveryMessageId: String,
    deliveryError: String,
    deliveryReason: { type: String, required: true },
    idempotencyKey: { type: String, required: true },
    /** Absent on the successor a redeem mints: no admin issued it, the activation did. */
    createdByAdminId: { type: String, trim: true }
  },
  timestamps
);
SetupKeySchema.index({ workerInstallationId: 1, idempotencyKey: 1 }, { unique: true });

const EulaAcceptanceSchema = new Schema(
  {
    ...tenant,
    eulaAcceptanceId: { ...id, unique: true },
    storeId: id,
    workerInstallationId: { type: String, index: true },
    contactEmail: { type: String, required: true, lowercase: true, trim: true },
    eulaVersion: { type: String, required: true },
    documentSha256: { type: String, required: true },
    privacyVersion: { type: String, required: true },
    systemAcknowledgementVersion: { type: String, required: true },
    osAcknowledged: { type: Boolean, required: true },
    privacyAcknowledged: { type: Boolean, required: true },
    localDataAcknowledged: { type: Boolean, required: true },
    acceptedAt: { type: Date, required: true },
    redeemedAt: { type: Date, required: true },
    correlationId: id,
    source: { type: String, required: true },
    userAgent: String,
    ipHash: String
  },
  { ...timestamps, strict: "throw" }
);

const WorkerCredentialSchema = new Schema(
  {
    ...tenant,
    credentialId: { ...id, unique: true },
    secretHash: { type: String, required: true, select: false },
    /**
     * Per-installation HMAC key. Web signs client session tokens with it; the
     * Worker verifies them offline. Rotating the credential rotates this key,
     * which invalidates every outstanding session for the store.
     */
    relayKey: { type: String, required: true, select: false },
    keyId: { type: String, required: true },
    storeId: id,
    workerInstallationId: id,
    status: { type: String, enum: ["active", "overlap", "revoked"], default: "active" },
    issuedAt: { type: Date, required: true },
    expiresAt: Date,
    overlapEndsAt: Date,
    revokedAt: Date,
    revokedReason: { type: String }
  },
  timestamps
);
WorkerCredentialSchema.index(
  { workerInstallationId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "active" } }
);

/**
 * Electron/Mobile product identity — cannot access Web admin. No organization
 * field: a login belongs to organizations through its assignments.
 */
const AppUserSchema = new Schema(
  {
    appUserId: { ...id, unique: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, trim: true },
    /**
     * argon2id. `select: false` and scrubbed by safeJson(); it leaves the
     * control plane only in GET /api/v1/edge/sync/access, to the store
     * servers the user is assigned to.
     */
    passwordHash: { type: String, select: false },
    passwordChangedAt: Date,
    status: { type: String, enum: ["pending_enrollment", "active", "disabled"], default: "pending_enrollment" },
    /**
     * `email`: invited, sets their own password at /enroll. `managed`: login
     * and password set by a StoreDesk admin; only an admin changes it. Missing
     * on older records, which read as `email`.
     */
    loginType: { type: String, enum: ["email", "managed"], default: "email" },
    passwordSetBy: { type: String, enum: ["user", "admin"] },
    /**
     * The organization whose admin created this login. Only that organization
     * may set its password or change its status, and only while no other
     * organization has it (lib/users.ts). Missing on older records.
     */
    createdInOrganizationId: { type: String, index: true },
    /** Proved the address is theirs. Email is the identity (D-18), so it is worth proving once. */
    emailVerifiedAt: Date,
    /** A password reset in flight: single use, an hour, and only the hash is kept. */
    resetSecretHash: { type: String, select: false },
    resetExpiresAt: Date,
    resetConsumedAt: Date,
    verificationSecretHash: { type: String, select: false },
    verificationExpiresAt: Date,
    enrollmentSecretHash: { type: String, select: false },
    enrollmentExpiresAt: Date,
    enrollmentConsumedAt: Date,
    lastLoginAt: Date,
    createdByAdminId: id
  },
  timestamps
);

/**
 * Scope: one store (`storeId`) or the whole organization (no `storeId`).
 * `workerInstallationId` is only on records written by older builds; no route
 * creates an installation-scoped assignment any more. `role` must be one of
 * the organization's role ids (checked by lib/users.ts).
 */
const UserAssignmentSchema = new Schema(
  {
    assignmentId: { ...id, unique: true },
    appUserId: id,
    organizationId: id,
    /** The store this is access to. There is nothing above a store to grant (D-22). */
    storeId: { type: String, required: true, index: true },
    workerInstallationId: { type: String, index: true },
    role: { type: String, required: true },
    scopes: { type: [String], default: ["relay:request"] },
    status: { type: String, enum: ["active", "revoked"], default: "active" },
    revokedAt: Date,
    createdByAdminId: id
  },
  timestamps
);
UserAssignmentSchema.index({ appUserId: 1, storeId: 1, workerInstallationId: 1 }, { unique: true });

const AuditEventSchema = new Schema(
  {
    ...tenant,
    auditEventId: { ...id, unique: true },
    storeId: String,
    workerInstallationId: String,
    actorType: {
      type: String,
      enum: ["internal_admin", "app_user", "worker", "system"],
      required: true
    },
    actorId: { type: String, required: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String, required: true },
    reason: String,
    correlationId: id,
    metadata: { type: Schema.Types.Mixed, default: {} },
    occurredAt: { type: Date, required: true }
  },
  timestamps
);
AuditEventSchema.index({ organizationId: 1, occurredAt: -1 });
// GET /api/v1/admin/audit pages by occurredAt desc, _id desc, across every store or for one.
AuditEventSchema.index({ occurredAt: -1, _id: -1 });
AuditEventSchema.index({ storeId: 1, occurredAt: -1, _id: -1 });

/**
 * Fixed-window counters shared by every server instance, one row per `key`. A TTL index drops a
 * window once it ends. Keys in use (the prefix is the scope; the rest is a SHA-256):
 * - `admin-login:…` staff sign-in failures (lib/admin-auth.ts);
 * - `app-login:ip:…`, `app-login:email:…` app and portal sign-in (lib/accounts.ts);
 * - `portal-signup:ip:…` (10 an hour) and `portal-signup:email:…` (3 an hour), portal sign-up.
 */
const LoginThrottleSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true, default: 0 },
    expiresAt: { type: Date, required: true }
  },
  { versionKey: false }
);
LoginThrottleSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/**
 * A customer-portal sign-up waiting for its emailed link. No AppUser exists until the link is
 * used; verifying creates it, with the password chosen at that step, and deletes this row. No
 * password is kept here. One pending row per address (upsert on email); the TTL index drops it at
 * `expiresAt` (24 h). Only the token's hash is kept.
 */
const PortalSignupSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    /** SHA-256 of the emailed token. Unique: the verify route looks the row up by it. */
    tokenHash: { type: String, required: true, unique: true, select: false },
    expiresAt: { type: Date, required: true },
    createdIp: { type: String }
  },
  timestamps
);
PortalSignupSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/**
 * A signed-in store owner at the customer portal: cookie `pps_<sessionId>.<secret>`, only the
 * SHA-256 of the secret kept. Separate from the staff `AdminSession`. The TTL index drops it at
 * `expiresAt` (14 days, slid forward at most once a day).
 */
const PortalSessionSchema = new Schema(
  {
    sessionId: { ...id, unique: true },
    secretHash: { type: String, required: true, select: false },
    appUserId: id,
    expiresAt: { type: Date, required: true },
    lastSeenAt: Date,
    ip: { type: String },
    userAgent: { type: String }
  },
  timestamps
);
PortalSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/**
 * Support codes (lib/support-codes.ts): StoreDesk staff issue one for a store;
 * that store's PC redeems it once, within 30 minutes, to unlock troubleshooting
 * at a stuck sign-in. Only the SHA-256 of the code is stored.
 */
const SupportCodeSchema = new Schema(
  {
    ...tenant,
    supportCodeId: { ...id, unique: true },
    storeId: id,
    codeHash: { type: String, required: true, unique: true, select: false },
    /** `expired` is not stored: it is `active` past `expiresAt`. */
    status: { type: String, enum: ["active", "used", "revoked"], default: "active" },
    expiresAt: { type: Date, required: true },
    issuedByAdminId: id,
    /** The staff member's name (or e-mail), as the store PC is told. */
    issuedBy: { type: String, required: true },
    usedAt: Date,
    usedByInstallationId: String,
    revokedAt: Date,
    revokedByAdminId: String
  },
  timestamps
);

/**
 * The PC that runs StoreDesk Lottery for a store (D-26). A person binds it by signing in with email
 * and password; there is no setup key, claim or device credential. One `active` row per store and
 * one per PC. The rest are history: `replaced` when another PC took over, `unbound` when someone
 * switched store or an admin released it.
 */
const LotteryPcSchema = new Schema(
  {
    /** The id the PC made for itself (uuid). An identifier, never a secret. */
    pcId: { type: String, required: true, index: true },
    storeId: id,
    organizationId: { type: String, index: true },
    pcName: { type: String, required: true, trim: true },
    status: { type: String, enum: ["active", "replaced", "unbound"], default: "active" },
    boundAt: { type: Date, required: true },
    /** The person who bound it (appUserId), and their email for the admin card. */
    boundBy: { type: String, required: true },
    boundByEmail: { type: String, lowercase: true, trim: true },
    /** How it was bound: the picker, or the first online sign-in of a PC set up before D-26. */
    boundVia: { type: String, enum: ["picker", "legacy"], default: "picker" },
    replacedBy: { type: String },
    endedAt: Date,
    endedBy: { type: String },
    lastSeenAt: Date,
    appVersion: { type: String, trim: true }
  },
  timestamps
);
LotteryPcSchema.index({ storeId: 1 }, { unique: true, partialFilterExpression: { status: "active" }, name: "one_active_per_store" });
LotteryPcSchema.index({ pcId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: "active" }, name: "one_active_per_pc" });

/**
 * A person's refresh credential on one lottery PC: `lrt_<familyId>.<secret>`. One document per
 * family; every use rotates it, and only the SHA-256 of the current secret and of the last few
 * generations is kept. Presenting an older generation revokes the family (it was copied).
 */
const LotteryRefreshCredentialSchema = new Schema(
  {
    familyId: { ...id, unique: true },
    generation: { type: Number, required: true, default: 1 },
    hash: { type: String, required: true, select: false },
    /** Hashes of the generations before this one, newest last, to tell reuse from a bad guess. */
    previousHashes: { type: [String], default: [], select: false },
    appUserId: id,
    storeId: id,
    /** Set for a lottery PC. A phone family (lottery-cloud P5) has a deviceId instead. */
    pcId: { type: String, index: true, default: null },
    deviceId: { type: String, default: null },
    app: { type: String, enum: ["lottery", "mobile"], default: "lottery" },
    status: { type: String, enum: ["active", "revoked"], default: "active" },
    lastUsedAt: Date,
    idleExpiresAt: { type: Date, required: true },
    absoluteExpiresAt: { type: Date, required: true },
    revokedAt: Date,
    revokedReason: { type: String },
    /** absoluteExpiresAt + 30 days: the TTL index drops the row then. */
    purgeAt: { type: Date, required: true }
  },
  timestamps
);
LotteryRefreshCredentialSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });
LotteryRefreshCredentialSchema.index({ appUserId: 1, status: 1 });

/**
 * Proof that a person's password was checked a moment ago, for the store picker's bind. Five
 * minutes, once, tied to the person and the PC. Only its SHA-256 is stored; the TTL drops it.
 */
const LotterySignInTicketSchema = new Schema(
  {
    hash: { type: String, required: true, unique: true },
    appUserId: { type: String, required: true },
    pcId: { type: String, required: true },
    storeIds: { type: [String], default: [] },
    expiresAt: { type: Date, required: true },
    usedAt: Date
  },
  { timestamps: true, versionKey: false }
);
LotterySignInTicketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 });

export const LotteryPcModel = models.LotteryPc || model("LotteryPc", LotteryPcSchema);
export const LotteryRefreshCredentialModel =
  models.LotteryRefreshCredential || model("LotteryRefreshCredential", LotteryRefreshCredentialSchema);
export const LotterySignInTicketModel =
  models.LotterySignInTicket || model("LotterySignInTicket", LotterySignInTicketSchema);
export const PortalSignupModel = models.PortalSignup || model("PortalSignup", PortalSignupSchema);
export const PortalSessionModel = models.PortalSession || model("PortalSession", PortalSessionSchema);
export const SupportCodeModel = models.SupportCode || model("SupportCode", SupportCodeSchema);
export const LoginThrottleModel = models.LoginThrottle || model("LoginThrottle", LoginThrottleSchema);
export const InternalAdminModel =
  models.InternalAdmin || model("InternalAdmin", InternalAdminSchema);
export const AdminSessionModel =
  models.AdminSession || model("AdminSession", AdminSessionSchema);
export const OrganizationModel =
  models.ControlPlaneOrganization || model("ControlPlaneOrganization", OrganizationSchema);
/**
 * Subscriptions from older builds. Read only by the license migration
 * (lib/migrations.ts), which turns each into a license with the same id.
 */
export const LegacySubscriptionModel =
  models.ControlPlaneSubscription || model("ControlPlaneSubscription", SubscriptionSchema);
export const LicenseModel = models.ControlPlaneLicense || model("ControlPlaneLicense", LicenseSchema);
export const TenantStoreModel = models.ControlPlaneStore || model("ControlPlaneStore", TenantStoreSchema);
export const WorkerInstallationModel =
  models.WorkerInstallation || model("WorkerInstallation", WorkerInstallationSchema);
export const SetupKeyModel = models.SetupKey || model("SetupKey", SetupKeySchema);
export const EulaAcceptanceModel =
  models.EulaAcceptance || model("EulaAcceptance", EulaAcceptanceSchema);
export const WorkerCredentialModel =
  models.WorkerCredential || model("WorkerCredential", WorkerCredentialSchema);
export const AppUserModel = models.AppUser || model("AppUser", AppUserSchema);
export const UserAssignmentModel =
  models.UserAssignment || model("UserAssignment", UserAssignmentSchema);
export const AuditEventModel = models.AuditEvent || model("AuditEvent", AuditEventSchema);

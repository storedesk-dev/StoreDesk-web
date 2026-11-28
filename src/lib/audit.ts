import mongoose from "mongoose";
import { z } from "zod";
import {
  AppUserModel,
  AuditEventModel,
  InternalAdminModel,
  TenantStoreModel
} from "@/models/ControlPlane";
import { ControlPlaneError, publicId, safeJson } from "@/lib/control-plane-security";
import { notFound, parseValue } from "@/lib/http";
import type { InternalAdminActor } from "@/lib/admin-auth";

/**
 * Every mutation writes one audit event. Metadata goes through safeJson, so a
 * field named like a secret is dropped even if a caller passes one by mistake.
 */

export type AuditInput = {
  organizationId?: string;
  storeId?: string;
  workerInstallationId?: string;
  actorType: "internal_admin" | "app_user" | "worker" | "system";
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  reason?: string;
  correlationId?: string;
  metadata?: Record<string, unknown>;
};

export async function writeAudit(input: AuditInput): Promise<void> {
  await AuditEventModel.create({
    auditEventId: publicId("aud"),
    organizationId: input.organizationId || "org_system",
    storeId: input.storeId,
    workerInstallationId: input.workerInstallationId,
    actorType: input.actorType,
    actorId: input.actorId,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    reason: input.reason,
    correlationId: input.correlationId || publicId("corr"),
    metadata: safeJson(input.metadata || {}),
    occurredAt: new Date()
  });
}

/** An admin action: the actor is the signed-in staff member. */
export function auditAdmin(
  admin: InternalAdminActor,
  input: Omit<AuditInput, "actorType" | "actorId">
): Promise<void> {
  return writeAudit({ ...input, actorType: "internal_admin", actorId: admin.adminId });
}

// ── Every store's activity (GET /api/v1/admin/audit) ─────────────────────────

/** Store pulls are audited on every sync; the list leaves them out unless asked by `action`. */
const NOISY_ACTIONS = ["edge.access_sync"];

/** `2026-11-01`, or that with a time and an optional `Z` / `±hh:mm` offset. A date alone is UTC. */
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const isoDate = z
  .string()
  .trim()
  .refine((value) => ISO_DATE_TIME.test(value) && !Number.isNaN(Date.parse(value)), "use an ISO date or date-time");

/** Empty query values read as absent. */
const blankAsAbsent = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);

export const adminAuditQuerySchema = z
  .object({
    storeId: z.preprocess(blankAsAbsent, z.string().trim().max(100).optional()),
    from: z.preprocess(blankAsAbsent, isoDate.optional()),
    to: z.preprocess(blankAsAbsent, isoDate.optional()),
    action: z.preprocess(blankAsAbsent, z.string().trim().max(100).optional()),
    actor: z.preprocess(blankAsAbsent, z.string().trim().max(254).optional()),
    limit: z.preprocess(blankAsAbsent, z.coerce.number().int().min(1).max(200).default(50)),
    cursor: z.preprocess(blankAsAbsent, z.string().max(200).optional())
  })
  .transform((query) => ({
    ...query,
    fromDate: query.from ? new Date(query.from) : null,
    // A date alone in `to` covers that whole (UTC) day.
    toDate: query.to ? new Date(Date.parse(query.to) + (DATE_ONLY.test(query.to) ? DAY_MS - 1 : 0)) : null
  }))
  .refine((query) => !query.fromDate || !query.toDate || query.fromDate <= query.toDate, {
    message: "from must not be after to",
    path: ["from"]
  });

export type AdminAuditQuery = z.input<typeof adminAuditQuerySchema>;

export type AdminAuditEntry = {
  id: string;
  at: string;
  actorEmail: string | null;
  action: string;
  storeId: string | null;
  storeName: string | null;
  summary: string;
};

type AuditDoc = Record<string, unknown>;

/** The cursor is opaque to callers: base64url of the last row's time and database id. */
function encodeCursor(row: AuditDoc): string {
  const at = new Date(row.occurredAt as Date).getTime();
  return Buffer.from(JSON.stringify({ t: at, i: String(row._id) })).toString("base64url");
}

function decodeCursor(cursor: string): { at: Date; id: mongoose.Types.ObjectId } {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as { t?: unknown; i?: unknown };
    if (typeof parsed.t === "number" && Number.isFinite(parsed.t) && typeof parsed.i === "string" && mongoose.isValidObjectId(parsed.i)) {
      return { at: new Date(parsed.t), id: new mongoose.Types.ObjectId(parsed.i) };
    }
  } catch {
    // fall through
  }
  throw new ControlPlaneError(400, "REQUEST_INVALID", "cursor: not a cursor from this list");
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Every store's activity, newest first (by `occurredAt`, then id), for the
 * admin console. Only labels leave here: no metadata, so nothing a caller
 * once put in an event can reach the page. Names are looked up in one batch
 * per kind, never per row.
 */
export async function listAllAudit(raw: AdminAuditQuery): Promise<{ entries: AdminAuditEntry[]; nextCursor: string | null }> {
  const query = parseValue(raw, adminAuditQuerySchema);
  const and: AuditDoc[] = [];

  if (query.storeId) {
    if (!(await TenantStoreModel.exists({ storeId: query.storeId }))) throw notFound("Store");
    and.push({ storeId: query.storeId });
  }
  and.push({ action: query.action ?? { $nin: NOISY_ACTIONS } });
  if (query.fromDate || query.toDate) {
    const range: AuditDoc = {};
    if (query.fromDate) range.$gte = query.fromDate;
    if (query.toDate) range.$lte = query.toDate;
    and.push({ occurredAt: range });
  }
  if (query.actor) {
    const pattern = new RegExp(escapeRegex(query.actor), "i");
    const [admins, users] = (await Promise.all([
      InternalAdminModel.find({ email: pattern }).select("adminId").lean(),
      AppUserModel.find({ email: pattern }).select("appUserId").lean()
    ])) as [AuditDoc[], AuditDoc[]];
    and.push({
      $or: [
        { actorType: "internal_admin", actorId: { $in: admins.map((row) => String(row.adminId)) } },
        { actorType: "app_user", actorId: { $in: users.map((row) => String(row.appUserId)) } }
      ]
    });
  }
  if (query.cursor) {
    const { at, id } = decodeCursor(query.cursor);
    and.push({ $or: [{ occurredAt: { $lt: at } }, { occurredAt: at, _id: { $lt: id } }] });
  }

  const rows = (await AuditEventModel.find({ $and: and })
    .sort({ occurredAt: -1, _id: -1 })
    .limit(query.limit + 1)
    .select("auditEventId occurredAt actorType actorId action storeId targetType targetId")
    .lean()) as AuditDoc[];
  const page = rows.slice(0, query.limit);
  const entries = await describeAuditRows(page);
  return safeJson({
    entries,
    nextCursor: rows.length > query.limit ? encodeCursor(page[page.length - 1]) : null
  });
}

// ── Plain-words summaries ───────────────────────────────────────────────────

const DAY = 86_400_000;

/** "1 year", "5 years", "90 days": a licence's length from when it was granted to its end. */
function termWords(from: unknown, to: unknown): string | null {
  const start = new Date(from as Date).getTime();
  const end = new Date(String(to ?? "")).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  const days = Math.round((end - start) / DAY);
  const years = days / 365;
  if (days >= 360 && Math.abs(years - Math.round(years)) < 0.03) {
    const n = Math.round(years);
    return n === 1 ? "1 year" : `${n} years`;
  }
  return days === 1 ? "1 day" : `${days} days`;
}

const TERM_LABELS: Record<string, string> = { "1y": "1 year", "5y": "5 years", other: "another length" };

type Phrase = string | ((row: AuditDoc, meta: Record<string, unknown>, ctx: { targetEmail: string | null }) => string);

/**
 * What happened, in the words the admin console shows beside who did it and when. Never an id, a
 * key, a token or anything from metadata but a few known plain values (a status, a plan, a length).
 */
const ACTION_PHRASES: Record<string, Phrase> = {
  "admin.login": "Signed in",
  "admin.login_failed": "Sign-in failed",
  "app_user.login": "Signed in",
  "app_user.login_failed": "Sign-in failed",
  "app_user.password_reset_requested": "Asked to reset their password",
  "app_user.password_reset": "Reset their password",
  "app_user.email_verified": "Confirmed their email",
  "portal.signup_verified": "Created an account in the portal",
  "portal.licence_requested": (_row, meta) => {
    const plan = meta.plan === "custom" ? "Custom" : meta.plan === "standard" ? "Standard" : null;
    const term = TERM_LABELS[String(meta.term)] ?? null;
    const detail = [plan, term].filter(Boolean).join(", ");
    return detail ? `Asked for a licence (${detail})` : "Asked for a licence";
  },
  "organization.create": "Created the business record",
  "organization.update": "Changed the business details",
  "organization.delete": "Deleted the business record",
  "store.create": (_row, meta) => (meta.createdVia === "portal" ? "Added the store in the portal" : "Added the store"),
  "store.update": "Changed the store's details",
  "store.delete": "Deleted the store",
  "store.settings.update": "Changed the store's features",
  "store.license_request.close": "Closed the licence request",
  "store.tunnel.provision": (_row, meta) =>
    meta.status === "ok" ? "Set up the phone link" : meta.status === "failed" ? "Couldn't set up the phone link" : "Tried to set up the phone link",
  "store.tunnel.rotate": "Reset the phone link",
  "tunnel_token.reveal": "Viewed the phone link token",
  "license.create": (row, meta) => {
    const term = termWords(row.occurredAt, meta.entitlementExpiresAt);
    return term ? `Granted a licence (${term})` : "Granted a licence";
  },
  "license.renew": "Renewed the licence",
  "license.suspend": "Suspended the licence",
  "license.resume": "Resumed the licence",
  "license.cancel": "Cancelled the licence",
  "license.update": "Changed the licence",
  "setup_key.issue": "Made a new setup key",
  "setup_key.rotate": "Made a new setup key",
  "setup_key.reveal": "Viewed the setup key",
  "setup_key.redeem": "Set up the store PC",
  "setup_key.re_redeem": "Set up the store PC again",
  "installation.create": "Got ready for a new PC",
  "installation.replace": "Moved to a new PC",
  "installation.release": "Released the PC for a new one",
  "installation.replacement_allowed": "Allowed the next PC to replace this one",
  "installation.replaced_notice": "Told the owner the PC was replaced",
  "installation.revoke": "Turned off the PC",
  "pos_credentials.update": "Changed the register sign-in",
  "edge.access_sync": "Store PC fetched who can sign in",
  "support_code.issue": "Made a support code",
  "support_code.redeem": "Used a support code",
  "support_code.revoke": "Cancelled a support code",
  "role.create": "Added a role",
  "role.update": "Changed a role",
  "role.delete": "Deleted a role",
  "user.create": (_r, _m, ctx) => (ctx.targetEmail ? `Added ${ctx.targetEmail}` : "Added a person"),
  "user.invite": (_r, _m, ctx) => (ctx.targetEmail ? `Invited ${ctx.targetEmail}` : "Invited a person"),
  "user.update": (_r, _m, ctx) => (ctx.targetEmail ? `Changed ${ctx.targetEmail}` : "Changed a person"),
  "user.enroll": "Set their password from the invitation",
  "user.password_set": (_r, _m, ctx) => (ctx.targetEmail ? `Set the password for ${ctx.targetEmail}` : "Set a password"),
  "assignment.create": "Gave a person access",
  "assignment.change": "Changed a person's role",
  "assignment.update": "Changed a person's role",
  "assignment.revoke": "Removed a person's access",
  "lottery_pc.bound": "Set up the lottery PC",
  "lottery_pc.replaced": "Moved lottery to a new PC",
  "lottery_pc.released": "Released the lottery PC",
  "lottery_pc.unbound": "Released the lottery PC",
  "lottery.refresh_reused": "Stopped a copied lottery sign-in",
  "lottery.projection.reconciled": "Synced the lottery settings"
};

/** An action code nobody has written words for yet, made readable: "store.tunnel.provision" → "Store tunnel provision". */
export function humanizeAction(action: string): string {
  const words = action.replace(/[._]+/g, " ").trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : "Something changed";
}

/** The summary the audit list shows: the plain phrase, then "on <store>" when the row is about one. */
export function auditSummary(row: AuditDoc, ctx: { storeName: string | null; targetEmail: string | null }): string {
  const action = String(row.action ?? "");
  const meta = (row.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<string, unknown>;
  const phrase = ACTION_PHRASES[action];
  const text = typeof phrase === "function" ? phrase(row, meta, ctx) : (phrase ?? humanizeAction(action));
  return ctx.storeName ? `${text} on ${ctx.storeName}` : text;
}

/** Actor e-mail, store name and a one-line summary for each row, from one lookup per kind. */
async function describeAuditRows(rows: AuditDoc[]): Promise<AdminAuditEntry[]> {
  const adminIds = new Set<string>();
  const userIds = new Set<string>();
  const storeIds = new Set<string>();
  for (const row of rows) {
    if (row.actorType === "internal_admin") adminIds.add(String(row.actorId));
    if (row.actorType === "app_user") userIds.add(String(row.actorId));
    if (row.storeId) storeIds.add(String(row.storeId));
    if (row.targetType === "store") storeIds.add(String(row.targetId));
    if (row.targetType === "app_user") userIds.add(String(row.targetId));
  }
  const [admins, users, stores] = (await Promise.all([
    InternalAdminModel.find({ adminId: { $in: [...adminIds] } }).select("adminId email").lean(),
    AppUserModel.find({ appUserId: { $in: [...userIds] } }).select("appUserId email").lean(),
    TenantStoreModel.find({ storeId: { $in: [...storeIds] } }).select("storeId name").lean()
  ])) as AuditDoc[][];
  const adminEmail = new Map(admins.map((row) => [String(row.adminId), String(row.email)]));
  const userEmail = new Map(users.map((row) => [String(row.appUserId), String(row.email)]));
  const storeName = new Map(stores.map((row) => [String(row.storeId), String(row.name)]));

  return rows.map((row) => {
    const actorId = String(row.actorId);
    const targetId = String(row.targetId);
    const targetType = String(row.targetType);
    const action = String(row.action);
    const storeId = row.storeId ? String(row.storeId) : null;
    const actorEmail =
      row.actorType === "internal_admin"
        ? (adminEmail.get(actorId) ?? null)
        : row.actorType === "app_user"
          ? (userEmail.get(actorId) ?? null)
          : null;
    const rowStore = storeId ?? (targetType === "store" ? targetId : null);
    const rowStoreName = rowStore ? (storeName.get(rowStore) ?? null) : null;
    const targetEmail = targetType === "app_user" ? (userEmail.get(targetId) ?? null) : null;
    return {
      id: String(row.auditEventId),
      at: new Date(row.occurredAt as Date).toISOString(),
      actorEmail,
      action,
      storeId,
      storeName: storeId ? (storeName.get(storeId) ?? null) : null,
      summary: auditSummary(row, { storeName: rowStoreName, targetEmail })
    };
  });
}

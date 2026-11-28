import { callerIp } from "@/lib/control-plane-security";
import { jsonError, parseBody } from "@/lib/http";
import { assertPortalWrite, portalJson } from "@/lib/portal-auth";
import { PasswordResetSchema, portalLimit, portalPasswordReset } from "@/lib/portal";

/**
 * `POST /api/v1/portal/password-reset` `{ email }` — 202 `{ ok: true }` whether or not there is an
 * account. The link goes to storedesk.net/reset-password.
 */
export async function POST(req: Request) {
  try {
    assertPortalWrite(req);
    await portalLimit("password-reset:ip", callerIp(req), 20, 15 * 60_000, "RESET_RATE_LIMITED", "Too many tries. Wait 15 minutes and try again.");
    const body = await parseBody(req, PasswordResetSchema);
    // Per address too, so nobody can flood one mailbox from many networks. Same 429 for any address.
    await portalLimit("password-reset:email", body.email.trim().toLowerCase(), 3, 60 * 60_000, "RESET_RATE_LIMITED", "Too many tries. Wait an hour and try again.");
    await portalPasswordReset(body.email);
    return portalJson({ ok: true }, { status: 202 });
  } catch (error) {
    return jsonError(error);
  }
}

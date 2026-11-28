import { jsonError, parseBody } from "@/lib/http";
import { assertPortalWrite, portalJson, setPortalCookie } from "@/lib/portal-auth";
import { callerIp } from "@/lib/control-plane-security";
import { VerifySchema, portalLimit, portalVerify } from "@/lib/portal";

/**
 * `POST /api/v1/portal/signup/verify` `{ token, password }` (password ≥ 10) — makes the account from
 * the emailed link, with the password chosen now, and signs the person in (200 `{ ok: true }` + cookie). 400 TOKEN_INVALID for a used or expired link.
 */
export async function POST(req: Request) {
  try {
    assertPortalWrite(req);
    await portalLimit("verify:ip", callerIp(req), 20, 15 * 60_000, "VERIFY_RATE_LIMITED", "Too many tries. Wait 15 minutes and try again.");
    const body = await parseBody(req, VerifySchema, "TOKEN_INVALID");
    const { session } = await portalVerify(body, req);
    return setPortalCookie(portalJson({ ok: true }), session);
  } catch (error) {
    return jsonError(error);
  }
}

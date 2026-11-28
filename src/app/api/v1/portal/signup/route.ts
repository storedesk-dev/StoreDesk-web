import { callerIp } from "@/lib/control-plane-security";
import { jsonError, parseBody } from "@/lib/http";
import { assertPortalWrite, portalJson } from "@/lib/portal-auth";
import { SignupSchema, portalSignup } from "@/lib/portal";

/**
 * `POST /api/v1/portal/signup` `{ name, email }` (the password is chosen at verify) — 202 `{ ok: true }` for a new and a known
 * address alike (the email says which). 429 SIGNUP_RATE_LIMITED past 10 an hour per network or 3 per
 * address. Public, so its limits live in MongoDB.
 */
export async function POST(req: Request) {
  try {
    assertPortalWrite(req);
    const body = await parseBody(req, SignupSchema);
    await portalSignup(body, callerIp(req));
    return portalJson({ ok: true }, { status: 202 });
  } catch (error) {
    return jsonError(error);
  }
}

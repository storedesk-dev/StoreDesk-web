import { callerIp } from "@/lib/control-plane-security";
import { jsonError, parseBody } from "@/lib/http";
import { assertPortalWrite, portalJson, setPortalCookie } from "@/lib/portal-auth";
import { SignInSchema, portalLimit, portalSignIn } from "@/lib/portal";

/**
 * `POST /api/v1/portal/sign-in` `{ email, password }` — 200 `{ ok, user: { name, email } }` + cookie.
 * The app sign-in underneath: one LOGIN_INVALID for a wrong email or password, its DB lockout
 * (LOGIN_RATE_LIMITED), ACCOUNT_DISABLED, ACCOUNT_NOT_SET_UP.
 */
export async function POST(req: Request) {
  try {
    assertPortalWrite(req);
    const ip = callerIp(req);
    await portalLimit("sign-in:ip", ip, 40, 15 * 60_000, "LOGIN_RATE_LIMITED", "Too many sign-in attempts. Wait 15 minutes and try again.");
    const body = await parseBody(req, SignInSchema);
    const { user, session } = await portalSignIn(body, ip, req);
    return setPortalCookie(portalJson({ ok: true, user }), session);
  } catch (error) {
    return jsonError(error);
  }
}

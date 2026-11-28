import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { assertPortalWrite, clearPortalCookie, endPortalSession } from "@/lib/portal-auth";

/** `POST /api/v1/portal/sign-out` — 204; the session is deleted and the cookie cleared. */
export async function POST(req: Request) {
  try {
    assertPortalWrite(req);
    await endPortalSession(req);
    return clearPortalCookie(new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store, max-age=0" } }));
  } catch (error) {
    return jsonError(error);
  }
}

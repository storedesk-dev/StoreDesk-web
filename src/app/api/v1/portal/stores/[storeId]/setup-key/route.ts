import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { assertPortalWrite, requirePortalStore, setPortalCookie } from "@/lib/portal-auth";
import { portalSetupKey } from "@/lib/portal";

type Ctx = { params: Promise<{ storeId: string }> };

/**
 * `POST /api/v1/portal/stores/{storeId}/setup-key` — 200 `{ setupKey }`, the one portal answer that
 * carries a secret, for the store's owner while it is licensed. 409 STORE_UNLICENSED otherwise.
 * Audited. Not passed through safeJson, which would (rightly) drop a field named `setupKey`; the
 * body is built here and holds nothing else.
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    assertPortalWrite(req);
    const { storeId } = await ctx.params;
    const auth = await requirePortalStore(req, storeId);
    const { setupKey } = await portalSetupKey(auth);
    const res = NextResponse.json({ setupKey }, { headers: { "Cache-Control": "no-store, max-age=0" } });
    return auth.refreshed ? setPortalCookie(res, auth.refreshed) : res;
  } catch (error) {
    return jsonError(error);
  }
}

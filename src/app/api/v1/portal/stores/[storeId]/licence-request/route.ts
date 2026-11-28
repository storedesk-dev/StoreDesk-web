import { jsonError, parseBody } from "@/lib/http";
import { assertPortalWrite, portalJson, requirePortalStore } from "@/lib/portal-auth";
import { LicenceRequestSchema, requestPortalLicence } from "@/lib/portal";

type Ctx = { params: Promise<{ storeId: string }> };

/**
 * `POST /api/v1/portal/stores/{storeId}/licence-request` `{ plan, term, note? }` — 201 `StoreDetail`.
 * 409 LICENSE_ACTIVE (a licence is in force) or LICENSE_REQUEST_OPEN (already asked).
 */
export async function POST(req: Request, ctx: Ctx) {
  try {
    assertPortalWrite(req);
    const { storeId } = await ctx.params;
    const auth = await requirePortalStore(req, storeId);
    const body = await parseBody(req, LicenceRequestSchema);
    return portalJson(await requestPortalLicence(auth, body), { status: 201, auth });
  } catch (error) {
    return jsonError(error);
  }
}

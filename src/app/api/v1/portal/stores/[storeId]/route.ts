import { jsonError, parseBody } from "@/lib/http";
import { assertPortalWrite, portalJson, requirePortalStore } from "@/lib/portal-auth";
import { StorePatchSchema, portalStore, updatePortalStore } from "@/lib/portal";

type Ctx = { params: Promise<{ storeId: string }> };

/** `GET /api/v1/portal/stores/{storeId}` — `StoreDetail`; 404 for a store the person does not own. */
export async function GET(req: Request, ctx: Ctx) {
  try {
    const { storeId } = await ctx.params;
    const auth = await requirePortalStore(req, storeId);
    return portalJson(await portalStore(auth.store), { auth });
  } catch (error) {
    return jsonError(error);
  }
}

/** `PATCH /api/v1/portal/stores/{storeId}` `{ name?, address?, timeZone? }` — 200 `StoreDetail`. */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    assertPortalWrite(req);
    const { storeId } = await ctx.params;
    const auth = await requirePortalStore(req, storeId);
    const body = await parseBody(req, StorePatchSchema);
    return portalJson(await updatePortalStore(auth, body), { auth });
  } catch (error) {
    return jsonError(error);
  }
}

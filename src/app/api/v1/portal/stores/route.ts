import { jsonError, parseBody } from "@/lib/http";
import { assertPortalWrite, portalJson, requirePortalUser } from "@/lib/portal-auth";
import { NewStoreSchema, createPortalStore } from "@/lib/portal";

/**
 * `POST /api/v1/portal/stores` `{ name, address, timeZone, products }` — 201 `{ store: StoreCard }`.
 * Unlicensed, no tunnel yet; the person is its owner. 409 STORE_LIMIT past 3.
 */
export async function POST(req: Request) {
  try {
    assertPortalWrite(req);
    const auth = await requirePortalUser(req);
    const body = await parseBody(req, NewStoreSchema);
    return portalJson({ store: await createPortalStore(auth, body) }, { status: 201, auth });
  } catch (error) {
    return jsonError(error);
  }
}

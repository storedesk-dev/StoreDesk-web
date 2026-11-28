import { jsonError } from "@/lib/http";
import { portalJson, requirePortalUser } from "@/lib/portal-auth";
import { portalMe } from "@/lib/portal";

/** `GET /api/v1/portal/me` — `{ user: { name, email }, stores: StoreCard[] }`, only the stores the person owns. */
export async function GET(req: Request) {
  try {
    const auth = await requirePortalUser(req);
    return portalJson(await portalMe(auth), { auth });
  } catch (error) {
    return jsonError(error);
  }
}

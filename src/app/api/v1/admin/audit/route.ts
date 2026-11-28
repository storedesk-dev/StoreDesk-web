import { NextResponse } from "next/server";
import { requireInternalAdmin } from "@/lib/admin-auth";
import { jsonError } from "@/lib/http";
import { listAllAudit } from "@/lib/audit";

/**
 * Every store's activity, newest first, for the admin console's Activity page
 * and each store's Activity tab.
 *
 * Query: `storeId`, `from` / `to` (ISO date or date-time; a date alone in `to`
 * covers that UTC day), `action` (exact), `actor` (e-mail substring, any
 * case), `limit` (1–200, default 50), `cursor` (the previous `nextCursor`).
 * Store access pulls are left out unless `action=edge.access_sync`.
 *
 * 200 `{ entries: [{ id, at, actorEmail, action, storeId, storeName, summary }], nextCursor }`.
 */
export async function GET(req: Request) {
  try {
    await requireInternalAdmin(req);
    const params = new URL(req.url).searchParams;
    return NextResponse.json(
      await listAllAudit({
        storeId: params.get("storeId") ?? undefined,
        from: params.get("from") ?? undefined,
        to: params.get("to") ?? undefined,
        action: params.get("action") ?? undefined,
        actor: params.get("actor") ?? undefined,
        limit: params.get("limit") ?? undefined,
        cursor: params.get("cursor") ?? undefined
      })
    );
  } catch (error) {
    return jsonError(error);
  }
}

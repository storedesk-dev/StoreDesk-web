/** The activity log's filters (`_components/AuditLog.tsx`) and the request they make. */

import type { AuditListParams } from "./api";
import { dayEndIso, dayStartIso } from "./format";

export interface AuditFilters {
  from: string; // yyyy-mm-dd, local
  to: string; // yyyy-mm-dd, local
  storeId: string;
  actor: string;
  action: string;
}

export const NO_FILTERS: AuditFilters = { from: "", to: "", storeId: "", actor: "", action: "" };

/** The request for a set of filters: local days become ISO instants, `to` covering its whole day. */
export function auditParams(filters: AuditFilters, fixedStoreId?: string | null): AuditListParams {
  return {
    storeId: fixedStoreId || filters.storeId || null,
    from: filters.from ? dayStartIso(filters.from) : null,
    to: filters.to ? dayEndIso(filters.to) : null,
    actor: filters.actor || null,
    action: filters.action || null
  };
}

/** A from-day after the to-day can match nothing; say so instead of asking. */
export function rangeProblem(filters: Pick<AuditFilters, "from" | "to">): string | null {
  return filters.from && filters.to && filters.from > filters.to ? "The start date is after the end date." : null;
}

"use client";

import { AuditLog } from "../../../_components/AuditLog";
import type { StoreTabProps } from "./shared";

/** This store's activity: the shared log, fixed to the store. */
export function StoreActivityTab({ storeId }: StoreTabProps) {
  return <AuditLog storeId={storeId} />;
}

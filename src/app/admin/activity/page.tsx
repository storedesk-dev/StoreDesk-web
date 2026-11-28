"use client";

import { AuditLog } from "../_components/AuditLog";
import { PageHeader } from "../_components/ui";

/** Activity: every change across every store, newest first. */
export default function ActivityPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="Activity" subtitle="Every change made here, by stores and by their people, newest first." />
      <AuditLog />
    </div>
  );
}

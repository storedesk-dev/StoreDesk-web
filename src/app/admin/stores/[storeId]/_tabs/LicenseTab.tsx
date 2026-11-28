"use client";

import { useState } from "react";
import { useToast } from "@/components/ToastContext";
import { api, errorMessage, type NewLicenseInput } from "../../../_lib/api";
import { Button, Card, ErrorBanner, Notice, Spinner, useLoad } from "../../../_components/ui";
import { LicenseCard, NewLicenseFields, validNewLicense } from "../../../_components/license";
import type { StoreTabProps } from "./shared";

/**
 * Setup & PC · Licence. A licence covers this store and nothing else (D-22), so there is one to show:
 * renew, suspend, edit or cancel it, or issue one when the store has none.
 *
 * The list is still read per organization until S6 moves that route; only this store's own row can
 * match, because a coverage key names one store.
 */
export function LicenseTab({ storeId, store, refreshStore }: StoreTabProps) {
  const { toast } = useToast();
  const { data, error, loading, reload } = useLoad(() => api.listLicenses(store.organizationId), [store.organizationId]);
  const [newLicense, setNewLicense] = useState<NewLicenseInput>({ plan: "standard", entitlementDays: 365 });
  const [busy, setBusy] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);

  if (error) return <ErrorBanner error={error} onRetry={reload} />;
  if (loading && !data) return <Spinner />;

  const refresh = () => {
    void reload();
    refreshStore();
  };
  const own = data?.licenses.find((l) => l.storeId === storeId && l.status !== "cancelled") ?? null;
  if (own) return <LicenseCard orgId={store.organizationId} license={own} title="Licence" onChanged={refresh} showCovered={false} />;

  async function issue() {
    if (!validNewLicense(newLicense)) return;
    setBusy(true);
    setIssueError(null);
    try {
      const res = await api.upsertStoreLicense(storeId, newLicense);
      toast(`Licence ${res.license?.licenseNumber ?? ""} added to ${store.name}`, "success");
      refresh();
    } catch (e) {
      setIssueError(errorMessage(e, "Couldn't add the licence."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Licence" description="Every store has its own licence.">
      <form
        className="max-w-lg space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void issue();
        }}
      >
        <Notice tone="red">No licence. The store PC can&apos;t be set up and nobody can sign in until it has one.</Notice>
        <NewLicenseFields value={newLicense} onChange={setNewLicense} />
        {issueError ? <Notice tone="red">{issueError}</Notice> : null}
        <div className="flex justify-end">
          <Button type="submit" variant="primary" busy={busy} disabled={!validNewLicense(newLicense)}>
            Add licence
          </Button>
        </div>
      </form>
    </Card>
  );
}

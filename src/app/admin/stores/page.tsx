"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { api, type Store } from "../_lib/api";
import { storeMatches, unlicensedFirst } from "../_lib/attention";
import { formatDate, relativeTime, timeZoneLabel } from "../_lib/format";
import { storeHref } from "../_lib/store-tabs";
import { EmptyState, ErrorBanner, Input, Notice, PageHeader, Spinner, table, useLoad } from "../_components/ui";
import { PcChip, StoreLicenseChip, StoreStatusChip, TunnelChip, pcState } from "../_components/status";
import { storeTitle } from "../_lib/display";

/**
 * Stores: every store, flat and searchable (D-22). Stores with no licence come first, because
 * somebody is waiting on us (portal-and-admin.md §7). A table on a wide screen, cards on a phone.
 *
 * `?org=` narrows the list to the stores an old organization link pointed at; the organization
 * itself is never named on screen.
 */
export default function StoresPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <StoresList />
    </Suspense>
  );
}

function StoresList() {
  const search = useSearchParams();
  const groupFilter = search.get("org");
  const { data, error, loading, reload } = useLoad(() => api.listAllStores(), []);
  const [query, setQuery] = useState("");

  const all = useMemo(() => {
    const stores: Store[] = data?.stores ?? [];
    return unlicensedFirst(groupFilter ? stores.filter((s) => s.organizationId === groupFilter) : stores);
  }, [data, groupFilter]);
  const rows = useMemo(() => all.filter((s) => storeMatches(s, query)), [all, query]);

  return (
    <div className="space-y-4">
      <PageHeader title="Stores" subtitle="Every store. Stores with no licence come first." />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--emerald,#047857)]" aria-hidden />
          <Input
            type="search"
            className="pl-9"
            placeholder="Filter by name, number or address"
            aria-label="Filter stores by name, number or address"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {data ? (
          <span className="text-[13px] text-slate-600 sd-num">
            {rows.length} of {all.length}
          </span>
        ) : null}
      </div>

      {groupFilter ? (
        <Notice tone="blue">
          Showing the stores from an older link.{" "}
          <Link href="/admin/stores" className="font-semibold underline">
            Show every store
          </Link>
        </Notice>
      ) : null}

      {error ? (
        <ErrorBanner error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Spinner label="Loading stores" />
      ) : all.length === 0 ? (
        <EmptyState
          title="No stores yet"
          action={
            <Link href="/admin/stores/new" className="inline-flex h-11 lg:h-9 items-center rounded-md bg-[var(--emerald,#047857)] px-3.5 text-sm font-semibold text-white hover:bg-emerald-800">
              New store
            </Link>
          }
        >
          A store gets its own licence, its own people and one store PC.
        </EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState title={`No store matches “${query.trim()}”`}>Try the store number, or part of the address.</EmptyState>
      ) : (
        <>
          {/* Phones and tablets: one card per store. */}
          <ul className="space-y-2 lg:hidden" aria-label="Stores">
            {rows.map((store) => (
              <li key={store.storeId} className="rounded-lg border border-slate-200 bg-white p-3 shadow-[var(--shadow-card)]">
                <Link href={storeHref(store.storeId)} className="flex min-h-11 items-center font-semibold text-[var(--blue-ink)] hover:underline">
                  {storeTitle(store)}
                </Link>
                {store.address ? <p className="mt-0.5 truncate text-[13px] text-slate-600">{store.address}</p> : null}
                <dl className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 text-[13px]">
                  <dt className="text-slate-600">Licence</dt>
                  <dd><StoreLicenseChip license={store.license} /></dd>
                  <dt className="text-slate-600">Store PC</dt>
                  <dd><PcSummary store={store} /></dd>
                  <dt className="text-slate-600">Phone link</dt>
                  <dd><TunnelChip tunnel={store.tunnel} /></dd>
                </dl>
              </li>
            ))}
          </ul>

          {/* Wider screens: the table. */}
          <div className={`${table.wrap} hidden lg:block`}>
            <table className={table.table}>
              <caption className="sr-only">Every store</caption>
              <thead className={table.thead}>
                <tr>
                  <th scope="col" className={table.th}>Store</th>
                  <th scope="col" className={table.th}>Licence</th>
                  <th scope="col" className={table.th}>Store PC</th>
                  <th scope="col" className={table.th}>Phone link</th>
                  <th scope="col" className={table.th}>Time zone</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((store) => (
                  <tr key={store.storeId} className={table.tr}>
                    <td className={table.td}>
                      <Link href={storeHref(store.storeId)} className="inline-flex min-h-11 items-center font-semibold text-[var(--blue-ink)] hover:underline lg:min-h-0">
                        {storeTitle(store)}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-2">
                        {store.status !== "active" ? <StoreStatusChip status={store.status} /> : null}
                        {store.address ? <span className="truncate text-[12.5px] text-slate-600">{store.address}</span> : null}
                      </div>
                    </td>
                    <td className={table.td}>
                      <StoreLicenseChip license={store.license} />
                      {store.license?.entitlementExpiresAt ? (
                        <div className="sd-num mt-0.5 text-[12.5px] text-slate-600">ends {formatDate(store.license.entitlementExpiresAt)}</div>
                      ) : null}
                    </td>
                    <td className={table.td}><PcSummary store={store} /></td>
                    <td className={table.td}><TunnelChip tunnel={store.tunnel} /></td>
                    <td className={`${table.td} text-slate-700`}>{store.timeZone ? timeZoneLabel(store.timeZone) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function PcSummary({ store }: { store: Store }) {
  const state = pcState(store.installation);
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <PcChip installation={store.installation} />
      {store.installation?.lastSeenAt && (state === "online" || state === "offline") ? (
        <span className="sd-num text-[12.5px] text-slate-600">seen {relativeTime(store.installation.lastSeenAt)}</span>
      ) : null}
    </span>
  );
}

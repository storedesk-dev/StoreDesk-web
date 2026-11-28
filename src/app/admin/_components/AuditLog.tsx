"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { api, type AuditEntry } from "../_lib/api";
import { NO_FILTERS, auditParams, rangeProblem, type AuditFilters } from "../_lib/audit-filters";
import { formatDateTime, relativeTime } from "../_lib/format";
import { storeHref } from "../_lib/store-tabs";
import { Button, EmptyState, ErrorBanner, Input, Select, Spinner, cx, table } from "./ui";
import { actionLabel } from "./activity";

/**
 * The activity log (`GET /api/v1/admin/audit`): newest first, filtered by date range, store, who
 * and action, a page at a time. The Activity page shows every store; a store's Activity tab passes
 * `storeId` and the store filter goes away.
 */

const hasFilters = (f: AuditFilters) => Object.values(f).some(Boolean);

export function AuditLog({ storeId }: { storeId?: string }) {
  const [draft, setDraft] = useState<AuditFilters>(NO_FILTERS);
  const [filters, setFilters] = useState<AuditFilters>(NO_FILTERS);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [moreError, setMoreError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [seenActions, setSeenActions] = useState<string[]>([]);
  const seq = useRef(0);

  // Typing settles for a moment before the log is asked again.
  useEffect(() => {
    const t = setTimeout(() => setFilters(draft), 300);
    return () => clearTimeout(t);
  }, [draft]);

  const stores = useStoreChoices(!storeId);
  const problem = rangeProblem(filters);

  useEffect(() => {
    if (problem) return;
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    setMoreError(null);
    api
      .listAudit(auditParams(filters, storeId))
      .then((page) => {
        if (mine !== seq.current) return;
        setEntries(page.entries);
        setCursor(page.nextCursor);
        remember(page.entries);
      })
      .catch((e) => mine === seq.current && setError(e))
      .finally(() => mine === seq.current && setLoading(false));
  }, [filters, storeId, attempt, problem]);

  function remember(list: AuditEntry[]) {
    setSeenActions((prev) => {
      const next = new Set(prev);
      for (const e of list) next.add(e.action);
      return next.size === prev.length ? prev : [...next].sort();
    });
  }

  async function more() {
    if (!cursor) return;
    const mine = seq.current;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await api.listAudit({ ...auditParams(filters, storeId), cursor });
      if (mine !== seq.current) return;
      setEntries((prev) => [...prev, ...page.entries]);
      setCursor(page.nextCursor);
      remember(page.entries);
    } catch (e) {
      if (mine === seq.current) setMoreError(e);
    } finally {
      setLoadingMore(false);
    }
  }

  const set = (patch: Partial<AuditFilters>) => setDraft((d) => ({ ...d, ...patch }));
  // Phones: the filters fold away behind one button so the log starts on the first screen.
  const [showFilters, setShowFilters] = useState(false);
  const activeCount = Object.values(draft).filter(Boolean).length;
  const filtered = hasFilters(filters);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 md:hidden">
        <Button aria-expanded={showFilters} aria-controls="audit-filters" icon={<SlidersHorizontal className="h-4 w-4" />} onClick={() => setShowFilters((v) => !v)}>
          {showFilters ? "Hide filters" : "Filters"}
          {activeCount ? <span className="rounded-full bg-emerald-50 px-1.5 text-[11px] text-[var(--emerald,#047857)] sd-num">{activeCount}</span> : null}
        </Button>
      </div>
      <form
        id="audit-filters"
        role="search"
        aria-label="Filter activity"
        className={cx(
          "grid-cols-2 items-end gap-3 rounded-lg border border-slate-200 bg-white p-3 md:flex md:flex-wrap",
          showFilters ? "grid" : "hidden"
        )}
        onSubmit={(e) => {
          e.preventDefault();
          setFilters(draft);
        }}
      >
        <FilterField id="audit-from" label="From">
          <Input id="audit-from" type="date" className="w-full md:w-40" value={draft.from} max={draft.to || undefined} onChange={(e) => set({ from: e.target.value })} />
        </FilterField>
        <FilterField id="audit-to" label="To">
          <Input id="audit-to" type="date" className="w-full md:w-40" value={draft.to} min={draft.from || undefined} onChange={(e) => set({ to: e.target.value })} />
        </FilterField>
        {storeId ? null : (
          <FilterField id="audit-store" label="Store" wide>
            <Select id="audit-store" className="w-full md:w-56" value={draft.storeId} onChange={(e) => set({ storeId: e.target.value })}>
              <option value="">Every store</option>
              {stores.map((s) => (
                <option key={s.storeId} value={s.storeId}>
                  {s.label}
                </option>
              ))}
            </Select>
          </FilterField>
        )}
        <FilterField id="audit-actor" label="Who" wide>
          <Input
            id="audit-actor"
            type="search"
            className="w-full md:w-52"
            placeholder="Part of an e-mail"
            autoComplete="off"
            spellCheck={false}
            value={draft.actor}
            onChange={(e) => set({ actor: e.target.value })}
          />
        </FilterField>
        <FilterField id="audit-action" label="Action" wide>
          <Input
            id="audit-action"
            type="search"
            className="w-full font-mono text-[13px] md:w-56"
            placeholder="store.settings.update"
            autoComplete="off"
            spellCheck={false}
            list="audit-actions"
            value={draft.action}
            onChange={(e) => set({ action: e.target.value.trim() })}
          />
          <datalist id="audit-actions">
            {seenActions.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </FilterField>
        {hasFilters(draft) ? (
          <Button
            variant="ghost"
            className="col-span-2 md:col-span-1"
            icon={<X className="h-3.5 w-3.5" />}
            onClick={() => {
              setDraft(NO_FILTERS);
              setFilters(NO_FILTERS);
            }}
          >
            Clear
          </Button>
        ) : null}
      </form>

      {problem ? (
        <p role="alert" className="text-sm font-medium text-red-700">
          {problem}
        </p>
      ) : error ? (
        <ErrorBanner error={error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : loading && entries.length === 0 ? (
        <Spinner label="Loading activity" />
      ) : entries.length === 0 ? (
        <EmptyState title={filtered ? "Nothing matches these filters" : "No activity yet"}>
          {filtered ? "Widen the dates or clear a filter." : "Changes made here, by stores and by their people show up here."}
        </EmptyState>
      ) : (
        <>
          {/* Phones and tablets: one card per change. */}
          <ul className={cx("space-y-2 lg:hidden", loading && "opacity-60")} aria-label="Activity, newest first" aria-busy={loading}>
            {entries.map((e) => (
              <li key={e.id} className="rounded-lg border border-slate-200 bg-white px-3 pb-1 pt-2.5 shadow-[var(--shadow-card)]">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-[12.5px] text-slate-500">
                  <span className="sd-num" title={formatDateTime(e.at)}>
                    {formatDateTime(e.at)} · {relativeTime(e.at)}
                  </span>
                  {!storeId && e.storeId ? (
                    <Link href={storeHref(e.storeId, "activity")} className="inline-flex min-h-11 items-center font-semibold text-[var(--blue-ink)] hover:underline">
                      {e.storeName ?? e.storeId}
                    </Link>
                  ) : null}
                </div>
                {e.summary ? <p className="mt-0.5 text-sm">{e.summary}</p> : null}
                <div className="flex flex-wrap items-center gap-x-3">
                  {e.actorEmail ? (
                    <button type="button" className="inline-flex min-h-11 min-w-0 items-center break-all text-left text-[13px] hover:underline" title="Show only this person" onClick={() => set({ actor: e.actorEmail ?? "" })}>
                      {e.actorEmail}
                    </button>
                  ) : (
                    <span className="inline-flex min-h-11 items-center text-[13px] text-slate-500">Automatic</span>
                  )}
                  <button type="button" className="inline-flex min-h-11 min-w-0 items-center" title="Show only this action" onClick={() => set({ action: e.action })}>
                    {actionLabel(e.action)}
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className={`${table.wrap} hidden lg:block`} aria-busy={loading}>
            <table className={table.table}>
              <caption className="sr-only">Activity, newest first</caption>
              <thead className={table.thead}>
                <tr>
                  <th scope="col" className={table.th}>When</th>
                  <th scope="col" className={table.th}>Who</th>
                  <th scope="col" className={table.th}>What happened</th>
                  {storeId ? null : <th scope="col" className={table.th}>Store</th>}
                </tr>
              </thead>
              <tbody className={loading ? "opacity-60" : undefined}>
                {entries.map((e) => (
                  <tr key={e.id} className={table.tr}>
                    <td className={`${table.td} whitespace-nowrap text-slate-600`} title={formatDateTime(e.at)}>
                      <span className="sd-num">{formatDateTime(e.at)}</span>
                      <div className="text-[11.5px] text-slate-500">{relativeTime(e.at)}</div>
                    </td>
                    <td className={`${table.td} max-w-[16rem] truncate`}>
                      {e.actorEmail ? (
                        <button type="button" className="hover:underline" title="Show only this person" onClick={() => set({ actor: e.actorEmail ?? "" })}>
                          {e.actorEmail}
                        </button>
                      ) : (
                        <span className="text-slate-500" title="A store PC or StoreDesk itself, not a person">Automatic</span>
                      )}
                    </td>
                    <td className={table.td}>
                      {e.summary ? <div className="text-[13.5px]">{e.summary}</div> : null}
                      <button type="button" className="mt-0.5 hover:opacity-80" title="Show only this action" onClick={() => set({ action: e.action })}>
                        {actionLabel(e.action)}
                      </button>
                    </td>
                    {storeId ? null : (
                      <td className={`${table.td} max-w-[14rem] truncate`}>
                        {e.storeId ? (
                          <Link href={storeHref(e.storeId, "activity")} className="font-medium text-[var(--blue-ink)] hover:underline">
                            {e.storeName ?? e.storeId}
                          </Link>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {moreError ? <ErrorBanner error={moreError} onRetry={more} /> : null}
          <div className="flex items-center justify-between text-[13px] text-slate-500">
            <span className="sd-num">{entries.length} shown</span>
            {cursor ? (
              <Button busy={loadingMore} onClick={more}>
                Load older
              </Button>
            ) : (
              <span>That&apos;s everything.</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function FilterField({ id, label, wide, children }: { id: string; label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cx("flex min-w-0 flex-col gap-1", wide && "col-span-2 md:col-span-1")}>
      <label htmlFor={id} className="text-[12.5px] font-semibold text-slate-700">
        {label}
      </label>
      {children}
    </div>
  );
}

/** Every store, for the store filter. A failed read leaves the filter at "Every store". */
function useStoreChoices(enabled: boolean): Array<{ storeId: string; label: string }> {
  const [list, setList] = useState<Array<{ storeId: string; label: string }>>([]);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    api
      .listAllStores()
      .then((res) => {
        if (!live) return;
        setList(
          res.stores
            .map((s) => ({ storeId: s.storeId, label: s.storeNumber ? `${s.name} · #${s.storeNumber}` : s.name }))
            .sort((a, b) => a.label.localeCompare(b.label))
        );
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [enabled]);
  return list;
}

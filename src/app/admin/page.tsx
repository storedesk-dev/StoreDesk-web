"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CalendarClock, Inbox, KeyRound, Smartphone } from "lucide-react";
import { useToast } from "@/components/ToastContext";
import { api, errorMessage, type AttentionItem } from "./_lib/api";
import { attentionGroup, needsAttention, requestItems, requestSummary, withRequests, type AttentionGroup } from "./_lib/attention";
import { daysUntil, formatDate, relativeTime } from "./_lib/format";
import { storeHref } from "./_lib/store-tabs";
import { Button, Card, ErrorBanner, PageHeader, Spinner, useLoad } from "./_components/ui";
import { StoreSearch } from "./_components/StoreSearch";
import { sinceTime } from "./_components/status";

/**
 * Home (docs/design/site-redesign-2026-11.md, "Admin console"): find a store first, then what is
 * waiting on us across every store. Licence requests from the portal come first, then stores with
 * no licence (portal-and-admin.md §7). Recent activity lives on the Activity page.
 */

function attentionText(item: AttentionItem): string {
  switch (item.kind) {
    case "license_requested": {
      const r = item.licenseRequest;
      const asked = item.at ? `Asked for a licence ${relativeTime(item.at)}` : "Asked for a licence";
      return r ? `${asked}: ${requestSummary(r)}.${r.note ? ` “${r.note}”` : ""}` : `${asked}.`;
    }
    case "store_unlicensed":
      return "No licence. The store PC can't be set up and nobody can sign in.";
    case "license_ending": {
      const days = daysUntil(item.at);
      if (days !== null && days < 0) return `Licence ended ${formatDate(item.at)}.`;
      if (days === 0) return "Licence ends today.";
      return `Licence ends ${formatDate(item.at)}${days !== null ? ` (in ${days} ${days === 1 ? "day" : "days"})` : ""}.`;
    }
    case "pc_not_activated":
      return item.at ? `Store PC never activated. Setup key issued ${relativeTime(item.at)}.` : "Store PC never activated.";
    case "tunnel_down":
      return item.at ? `Phone link down since ${sinceTime(item.at)}. Phones can't reach the store.` : "Phone link down. Phones can't reach the store.";
    case "tunnel_failed":
      return "Phone link failing. Phones can't reach the store.";
    default:
      return item.message ?? "";
  }
}

const GROUP_ICON: Record<AttentionGroup, typeof AlertTriangle> = {
  request: Inbox,
  no_licence: AlertTriangle,
  ending: CalendarClock,
  phone_link: Smartphone,
  pc: KeyRound
};

const actionLink =
  "inline-flex h-11 shrink-0 items-center rounded-md border border-slate-300 bg-white px-3 text-xs lg:h-7 lg:px-2.5 font-semibold text-[var(--ink)] hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--blue)]";

export default function HomePage() {
  const { toast } = useToast();
  // Licence requests ride on the stores read until the dashboard sends them itself; a failed
  // stores read leaves Home as it was.
  const { data, error, loading, reload } = useLoad(async () => {
    const [dashboard, stores] = await Promise.all([api.dashboard(), api.listAllStores().catch(() => null)]);
    return { ...dashboard, requests: stores ? requestItems(stores.stores) : [] };
  }, []);
  const [retrying, setRetrying] = useState<string | null>(null);

  async function retryPhoneLink(item: AttentionItem) {
    if (!item.storeId) return;
    setRetrying(item.storeId);
    try {
      const res = await api.retryTunnel(item.storeId);
      toast(res.tunnel?.status === "ok" ? `Phone link ready for ${item.storeName ?? "the store"}` : "Trying the phone link again", "success");
      void reload();
    } catch (e) {
      toast(errorMessage(e, "Couldn't set up the phone link."), "error");
    } finally {
      setRetrying(null);
    }
  }

  const counts = data?.counts;
  const items = data ? needsAttention(withRequests(data.attention, data.requests)) : [];
  const stats = [
    { label: "Stores", value: counts?.stores },
    {
      label: "Store PCs online",
      value: counts ? (
        <>
          {counts.pcsOnline}
          <span className="text-base font-semibold text-slate-400">/{counts.pcsTotal}</span>
        </>
      ) : undefined
    },
    { label: "No licence", value: counts?.unlicensedStores, warn: (counts?.unlicensedStores ?? 0) > 0 },
    { label: "Ending within 30 days", value: counts?.licensesEndingSoon, warn: (counts?.licensesEndingSoon ?? 0) > 0 }
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Home" subtitle="What needs you today across every store." />

      <div className="max-w-2xl">
        {/* The model has no phone number on a store, so search covers name, number, address and contact e-mail. */}
        <StoreSearch size="lg" placeholder="Find a store by name, number or address" />
      </div>

      {error ? (
        <ErrorBanner error={error} onRetry={reload} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="rounded-lg border border-slate-200 bg-white px-4 py-3">
                <div className="text-[13px] font-semibold text-slate-600">{s.label}</div>
                <div className={`mt-1 text-[26px] font-extrabold tracking-tight sd-num ${s.warn ? "text-amber-700" : "text-[var(--ink)]"}`}>
                  {loading && s.value === undefined ? <span className="text-slate-300">—</span> : s.value ?? 0}
                </div>
              </div>
            ))}
          </div>

          <Card
            title="Needs attention"
            description="Licence requests, stores with no licence, licences ending within 30 days, phone links that are failing and store PCs never activated."
            bodyClassName="p-0"
          >
            {loading && !data ? (
              <Spinner />
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-600">
                Nothing needs you. Every store has a licence, its PC is set up and phones can reach it.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {items.map((item, i) => {
                  const group = attentionGroup(item.kind)!;
                  const Icon = GROUP_ICON[group];
                  const urgent = group === "request" || group === "no_licence" || group === "phone_link";
                  return (
                    <li key={`${item.kind}-${item.storeId ?? item.licenseId ?? i}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                      <Icon className={`h-4 w-4 shrink-0 ${urgent ? "text-red-600" : "text-amber-600"}`} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <div className="break-words text-sm font-semibold">
                          {item.storeId ? (
                            <Link href={storeHref(item.storeId)} className="inline-flex min-h-11 items-center text-[var(--blue-ink)] hover:underline lg:min-h-0">
                              {item.storeName ?? "A store"}
                            </Link>
                          ) : (
                            item.storeName ?? item.licenseNumber ?? "A licence"
                          )}
                        </div>
                        <div className="text-[13px] text-slate-600">{attentionText(item)}</div>
                      </div>
                      {!item.storeId ? null : group === "request" || group === "no_licence" ? (
                        <Link href={storeHref(item.storeId, "setup")} className={actionLink}>
                          Add a licence
                        </Link>
                      ) : group === "ending" ? (
                        <Link href={storeHref(item.storeId, "setup")} className={actionLink}>
                          Renew
                        </Link>
                      ) : item.kind === "tunnel_failed" ? (
                        <Button size="sm" busy={retrying === item.storeId} onClick={() => retryPhoneLink(item)}>
                          Try again
                        </Button>
                      ) : (
                        <Link href={storeHref(item.storeId, "setup")} className={actionLink}>
                          Open setup
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {!loading && data && data.counts.stores === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
              <p className="text-sm font-semibold">No stores yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                Add the first store: its details, its licence, and a setup key to hand over.
              </p>
              <Link
                href="/admin/stores/new"
                className="mt-4 inline-flex h-11 lg:h-9 items-center rounded-md bg-[var(--emerald,#047857)] px-3.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                New store
              </Link>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

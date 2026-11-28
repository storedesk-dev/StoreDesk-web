"use client";

import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, KeyRound, Monitor, Smartphone } from "lucide-react";
import { api, type RemoteStatus, type Store } from "../../_lib/api";
import { daysLeftLabel, formatDate, formatDateTime, relativeTime } from "../../_lib/format";
import { STORE_TABS, resolveStoreTab, type StoreTabKey } from "../../_lib/store-tabs";
import { ErrorBanner, Spinner, TabPanel, Tabs, useLoad } from "../../_components/ui";
import { PcChip, PhoneLinkChip, StoreLicenseChip, StoreStatusChip, pcState } from "../../_components/status";
import { storeTitle } from "../../_lib/display";
import type { StoreTabProps } from "./_tabs/shared";
import { StoreOverviewTab } from "./_tabs/StoreOverviewTab";
import { FeaturesTab } from "./_tabs/FeaturesTab";
import { RegisterTab } from "./_tabs/RegisterTab";
import { SetupPcTab } from "./_tabs/SetupPcTab";
import { PeopleRolesTab } from "./_tabs/PeopleRolesTab";
import { StoreActivityTab } from "./_tabs/StoreActivityTab";

/**
 * A store (docs/design/site-redesign-2026-11.md, "Admin console"): a status header — licence, store
 * PC, phone link — over the tabs Overview · Setup & PC · Register · Features · People & roles ·
 * Activity. Older `?tab=` values (license, pc, roles, access, integrations) land on today's tabs.
 */
export default function StorePage() {
  return (
    <Suspense fallback={<Spinner />}>
      <StoreDetail />
    </Suspense>
  );
}

function StoreDetail() {
  const { storeId } = useParams<{ storeId: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // A store answers on its own id (D-22). The phone link's live state is on the setup read; the
  // page still opens if that read fails.
  const detail = useLoad(async () => {
    const [store, setup] = await Promise.all([api.getStore(storeId), api.getStoreSetup(storeId).catch(() => null)]);
    return { store: store.store, remote: setup?.remote ?? null };
  }, [storeId]);

  const tab = resolveStoreTab(search.get("tab"));
  const setTab = (key: StoreTabKey) => router.replace(key === "overview" ? pathname : `${pathname}?tab=${key}`, { scroll: false });

  if (detail.error && !detail.data) {
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorBanner error={detail.error} onRetry={detail.reload} />
      </div>
    );
  }
  if (!detail.data) return <Spinner label="Loading the store" />;

  const { store, remote } = detail.data;
  const props: StoreTabProps = { storeId, store, refreshStore: () => void detail.reload() };

  return (
    <div>
      <BackLink />

      <div className="mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="min-w-0 break-words text-[22px] font-extrabold tracking-tight">
            {storeTitle(store)}
          </h1>
          {store.status !== "active" ? <StoreStatusChip status={store.status} /> : null}
        </div>
        {store.address ? <p className="mt-0.5 text-sm text-slate-600">{store.address}</p> : null}
      </div>

      <StatusHeader store={store} remote={remote} />

      <Tabs<StoreTabKey> label="Store sections" active={tab} onChange={setTab} tabs={STORE_TABS.map((t) => ({ key: t.key, label: t.label }))} />
      <TabPanel id={tab}>
        {tab === "overview" ? <StoreOverviewTab {...props} /> : null}
        {tab === "setup" ? <SetupPcTab {...props} /> : null}
        {tab === "register" ? <RegisterTab {...props} /> : null}
        {tab === "features" ? <FeaturesTab {...props} /> : null}
        {tab === "people" ? <PeopleRolesTab {...props} /> : null}
        {tab === "activity" ? <StoreActivityTab {...props} /> : null}
      </TabPanel>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/admin/stores" className="-ml-1 mb-1 inline-flex min-h-11 items-center gap-1 px-1 lg:mb-3 lg:min-h-0 text-[13px] font-semibold text-slate-600 hover:text-[var(--ink)]">
      <ChevronLeft className="h-4 w-4" aria-hidden /> Stores
    </Link>
  );
}

/** Licence, store PC and phone link at a glance, above every tab. */
function StatusHeader({ store, remote }: { store: Store; remote: RemoteStatus | null }) {
  const state = pcState(store.installation);
  const lastSeen = store.installation?.lastSeenAt ?? null;
  const ends = store.license?.entitlementExpiresAt ?? null;
  return (
    <dl className="mb-4 grid gap-2 sm:grid-cols-3">
      <StatusTile icon={<KeyRound className="h-4 w-4" aria-hidden />} label="Licence">
        <StoreLicenseChip license={store.license} />
        <span className="sd-num text-[12.5px] text-slate-600">
          {store.license ? (ends ? `ends ${formatDate(ends)} · ${daysLeftLabel(ends)}` : "no end date") : "add one on Setup & PC"}
        </span>
      </StatusTile>
      <StatusTile icon={<Monitor className="h-4 w-4" aria-hidden />} label="Store PC">
        <PcChip installation={store.installation} />
        <span className="sd-num text-[12.5px] text-slate-600" title={lastSeen ? formatDateTime(lastSeen) : undefined}>
          {lastSeen ? `last seen ${relativeTime(lastSeen)}` : state === "none" || state === "awaiting" ? "never seen" : "not seen yet"}
        </span>
      </StatusTile>
      <StatusTile icon={<Smartphone className="h-4 w-4" aria-hidden />} label="Phone link">
        <PhoneLinkChip tunnel={store.tunnel} remote={remote} />
      </StatusTile>
    </dl>
  );
}

function StatusTile({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-[var(--shadow-card)]">
      <dt className="flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-600">
        <span className="text-[var(--emerald,#047857)]">{icon}</span>
        {label}
      </dt>
      <dd className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">{children}</dd>
    </div>
  );
}

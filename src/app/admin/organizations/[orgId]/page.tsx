"use client";

import { Suspense, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { api } from "../../_lib/api";
import { resolveStoreTab, storeHref } from "../../_lib/store-tabs";
import { Spinner } from "../../_components/ui";

/**
 * An old organization link. With one store it opens that store (the old `?tab=` mapped to today's
 * tabs); otherwise, or if the read fails, the stores list narrowed to that organization's stores.
 */
export default function OrganizationRedirect() {
  return (
    <Suspense fallback={<Spinner label="Opening" />}>
      <Redirect />
    </Suspense>
  );
}

function Redirect() {
  const { orgId } = useParams<{ orgId: string }>();
  const tab = useSearchParams().get("tab");
  const router = useRouter();

  useEffect(() => {
    let live = true;
    const list = `/admin/stores?org=${encodeURIComponent(orgId)}`;
    api
      .listStores(orgId)
      .then(({ stores }) => live && router.replace(stores.length === 1 ? storeHref(stores[0].storeId, resolveStoreTab(tab)) : list))
      .catch(() => live && router.replace(list));
    return () => {
      live = false;
    };
  }, [orgId, tab, router]);

  return <Spinner label="Opening the store" />;
}

"use client";

import Link from "next/link";
import { ChevronRight, MapPin, Plus, Store } from "lucide-react";
import type { StoreCard } from "../_lib/api";
import { productsLabel, STORE_LIMIT } from "../_lib/format";
import { portalHref } from "../_lib/href";
import { SITE } from "@/lib/site";
import { usePortalSession } from "./PortalSession";
import { SignedInShell } from "./SignedInShell";
import { SignInForm } from "./SignInForm";
import { AuthFrame } from "./AuthFrame";
import { Alert, BUTTON_STYLES, Button, LINK, LicenceChip, Loading } from "./ui";

/** `/`: sign in when signed out, *Your stores* when signed in. */
export function PortalHome() {
  const { session, refresh } = usePortalSession();
  if (session.status === "signed-out") return <SignInForm />;
  if (session.status === "loading") {
    return (
      <AuthFrame title="StoreDesk">
        <Loading />
      </AuthFrame>
    );
  }
  if (session.status === "error") {
    return (
      <AuthFrame title="StoreDesk">
        <Alert
          action={
            <Button variant="secondary" onClick={() => void refresh()}>
              Try again
            </Button>
          }
        >
          {session.message}
        </Alert>
      </AuthFrame>
    );
  }
  return <SignedInShell>{(me) => <YourStores stores={me.stores} />}</SignedInShell>;
}

function YourStores({ stores }: { stores: StoreCard[] }) {
  const atLimit = stores.length >= STORE_LIMIT;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--ink,#17202a)]">Your stores</h1>
        {!atLimit && stores.length > 0 && (
          <Link href={portalHref("/stores/new")} className={BUTTON_STYLES.primary}>
            <Plus className="h-4 w-4" aria-hidden />
            Add a store
          </Link>
        )}
      </div>

      {stores.length === 0 ? (
        <div className="mt-6 rounded-[var(--radius-md,14px)] border border-dashed border-[var(--line-strong,#c3cedd)] bg-white p-8 text-center">
          <Store className="mx-auto h-10 w-10 text-[var(--emerald,#047857)]" aria-hidden />
          <h2 className="mt-3 text-[19px] font-extrabold text-[var(--ink,#17202a)]">No stores yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-[15px] text-[var(--muted,#475569)]">
            Add your store, then apply for a licence. It takes about two minutes.
          </p>
          <Link href={portalHref("/stores/new")} className={`${BUTTON_STYLES.primary} mt-5`}>
            <Plus className="h-4 w-4" aria-hidden />
            Add a store
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2" aria-label="Stores">
          {stores.map((store) => (
            <li key={store.storeId}>
              <Link
                href={portalHref(`/stores/${encodeURIComponent(store.storeId)}`)}
                className="group flex h-full items-start gap-3 rounded-[var(--radius-md,14px)] border border-[var(--line,#e1e6ec)] bg-white p-5 shadow-[var(--shadow-card)] transition-colors hover:border-[var(--line-strong,#c3cedd)]"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-[18px] font-extrabold text-[var(--ink,#17202a)] group-hover:underline">{store.name}</h2>
                  {(store.city || store.state) && (
                    <p className="mt-1 flex items-center gap-1.5 text-[15px] text-[var(--muted,#475569)]">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden />
                      {[store.city, store.state].filter(Boolean).join(", ")}
                    </p>
                  )}
                  {productsLabel(store.products) && (
                    <p className="mt-1 text-[14px] text-[var(--muted,#475569)]">{productsLabel(store.products)}</p>
                  )}
                  <div className="mt-3">
                    <LicenceChip licence={store.licence} />
                  </div>
                </div>
                <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-[var(--muted,#475569)]" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {atLimit && (
        <p className="mt-5 text-[15px] text-[var(--muted,#475569)]">
          You have {STORE_LIMIT} stores, the most one account can have. To add another,{" "}
          <a href={`mailto:${SITE.supportEmail}?subject=${encodeURIComponent("Another store")}`} className={LINK}>
            email us
          </a>
          .
        </p>
      )}
    </>
  );
}

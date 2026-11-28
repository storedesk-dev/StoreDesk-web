"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Layers, Monitor, Ticket } from "lucide-react";
import { createStore, isUnauthorized, messageFor, type Me } from "../../_lib/api";
import {
  defaultTimeZone,
  productsFor,
  storeFormToAddress,
  validateStoreForm,
  STORE_LIMIT,
  type ProductChoice,
  type StoreFormErrors,
  type StoreFormValues
} from "../../_lib/format";
import { portalHref, signInHref } from "../../_lib/href";
import { SITE } from "@/lib/site";
import { SignedInShell } from "../../_components/SignedInShell";
import { usePortalSession } from "../../_components/PortalSession";
import { focusFirstError, StoreFields } from "../../_components/StoreFields";
import { Alert, Button, BUTTON_STYLES, ChoiceCard, FormActions, LINK } from "../../_components/ui";

const CHOICES: { value: ProductChoice; title: string; body: string; icon: React.ReactNode }[] = [
  { value: "storedesk", title: "StoreDesk", body: "The back office: prices, the register, reports and phones.", icon: <Monitor className="h-6 w-6" /> },
  { value: "lottery", title: "StoreDesk Lottery", body: "Coming soon. Instant tickets, packs and the day's lottery cash.", icon: <Ticket className="h-6 w-6" /> },
  { value: "both", title: "Both", body: "The back office now; lottery when it's ready.", icon: <Layers className="h-6 w-6" /> }
];

export function NewStoreForm() {
  return <SignedInShell>{(me) => <NewStore me={me} />}</SignedInShell>;
}

function NewStore({ me }: { me: Me }) {
  const router = useRouter();
  const { refresh } = usePortalSession();
  const [values, setValues] = useState<StoreFormValues>({ name: "", line1: "", city: "", state: "", zip: "", timeZone: "" });
  const [choice, setChoice] = useState<ProductChoice>("storedesk");
  const [errors, setErrors] = useState<StoreFormErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The browser's zone, when it is a US one. Read after mount: the server has no browser.
  useEffect(() => {
    const zone = defaultTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (zone) setValues((v) => (v.timeZone ? v : { ...v, timeZone: zone }));
  }, []);

  if (me.stores.length >= STORE_LIMIT) {
    return (
      <>
        <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--ink,#17202a)]">Add a store</h1>
        <div className="mt-6 space-y-4">
          <Alert tone="info">
            You have {STORE_LIMIT} stores, the most one account can have. To add another,{" "}
            <a href={`mailto:${SITE.supportEmail}?subject=${encodeURIComponent("Another store")}`} className={LINK}>
              email us
            </a>
            .
          </Alert>
          <Link href={portalHref("/")} className={BUTTON_STYLES.secondary}>
            Back to your stores
          </Link>
        </div>
      </>
    );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = validateStoreForm(values);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) {
      focusFirstError("new-store", found);
      return;
    }
    setBusy(true);
    try {
      const store = await createStore({
        name: values.name.trim(),
        address: storeFormToAddress(values),
        timeZone: values.timeZone,
        products: productsFor(choice)
      });
      void refresh();
      router.push(portalHref(`/stores/${encodeURIComponent(store.storeId)}`));
    } catch (error) {
      if (isUnauthorized(error)) {
        router.replace(signInHref("/stores/new"));
        return;
      }
      setFailure(messageFor(error));
      setBusy(false);
    }
  }

  const first = me.stores.length === 0;
  return (
    <>
      <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--ink,#17202a)]">{first ? "Add your store" : "Add a store"}</h1>
      <p className="mt-1 text-[16px] text-[var(--muted,#475569)]">Tell us where it is and what you need. You can change these later.</p>

      <form
        onSubmit={onSubmit}
        noValidate
        className="mt-6 space-y-8 rounded-[var(--radius-md,14px)] border border-[var(--line,#e1e6ec)] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        {failure && <Alert>{failure}</Alert>}
        <StoreFields idPrefix="new-store" values={values} errors={errors} onChange={(patch) => setValues((v) => ({ ...v, ...patch }))} />

        <fieldset>
          <legend className="text-[15px] font-semibold text-[var(--ink,#17202a)]">What do you need?</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            {CHOICES.map((option) => (
              <ChoiceCard
                key={option.value}
                name="products"
                value={option.value}
                checked={choice === option.value}
                onChange={(v) => setChoice(v as ProductChoice)}
                title={option.title}
                body={option.body}
                icon={option.icon}
              />
            ))}
          </div>
        </fieldset>

        <FormActions>
          <Button type="submit" busy={busy}>
            Add store
          </Button>
          {!first && (
            <Link href={portalHref("/")} className={BUTTON_STYLES.secondary}>
              Cancel
            </Link>
          )}
        </FormActions>
      </form>
    </>
  );
}

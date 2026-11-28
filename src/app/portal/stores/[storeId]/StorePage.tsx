"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, Check, Copy, Download, ExternalLink, KeyRound, MapPin, Monitor, Pencil, Store } from "lucide-react";
import {
  getStore,
  isNotFound,
  isUnauthorized,
  messageFor,
  PortalApiError,
  requestLicence,
  revealSetupKey,
  updateStore,
  type LicencePlan,
  type LicenceTerm,
  type StoreDetail
} from "../../_lib/api";
import {
  addressLine,
  formatDate,
  formatLicenceDay,
  NOTE_MAX,
  PC_PRODUCT_LABELS,
  pcsSummary,
  peopleSummary,
  PHONE_LINK_LABELS,
  PLAN_LABELS,
  productsLabel,
  relativeTime,
  storeFormToAddress,
  TERM_LABELS,
  timeZoneLabel,
  validateStoreForm,
  type StoreFormErrors,
  type StoreFormValues
} from "../../_lib/format";
import { portalHref, signInHref } from "../../_lib/href";
import { SITE, DOCS_BASE } from "@/lib/site";
import { SignedInShell } from "../../_components/SignedInShell";
import { usePortalSession } from "../../_components/PortalSession";
import { focusFirstError, StoreFields } from "../../_components/StoreFields";
import { Alert, BUTTON_STYLES, Button, ChoiceCard, Facts, FormActions, LINK, LicenceChip, Loading, Section, TextAreaField } from "../../_components/ui";

const DOWNLOAD_URL = "https://storedesk.net/download";
const CONTACT = `mailto:${SITE.supportEmail}`;

type Load = { status: "loading" } | { status: "ready"; store: StoreDetail } | { status: "missing" } | { status: "error"; message: string };

export function StorePage({ storeId }: { storeId: string }) {
  return <SignedInShell>{() => <StoreView storeId={storeId} />}</SignedInShell>;
}

/** Sends the person to sign in when a call answers 401; true when it did. */
function useOnSignedOut(storeId: string) {
  const router = useRouter();
  return useCallback(
    (error: unknown) => {
      if (!isUnauthorized(error)) return false;
      router.replace(signInHref(`/stores/${encodeURIComponent(storeId)}`));
      return true;
    },
    [router, storeId]
  );
}

function StoreView({ storeId }: { storeId: string }) {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const signedOut = useOnSignedOut(storeId);
  const { refresh } = usePortalSession();

  const fetchStore = useCallback(async () => {
    setLoad({ status: "loading" });
    try {
      setLoad({ status: "ready", store: await getStore(storeId) });
    } catch (error) {
      if (signedOut(error)) return;
      setLoad(isNotFound(error) ? { status: "missing" } : { status: "error", message: messageFor(error) });
    }
  }, [storeId, signedOut]);

  useEffect(() => {
    void fetchStore();
  }, [fetchStore]);

  // A change here also changes the card on Your stores.
  const onChanged = useCallback(
    (store: StoreDetail) => {
      setLoad({ status: "ready", store });
      void refresh();
    },
    [refresh]
  );

  const back = (
    <Link href={portalHref("/")} className={`${LINK} inline-flex min-h-11 items-center gap-1.5 text-[15px]`}>
      <ArrowLeft className="h-4 w-4" aria-hidden />
      Your stores
    </Link>
  );

  if (load.status === "loading") return <>{back}<Loading label="Loading the store…" /></>;
  if (load.status === "missing") {
    return (
      <>
        {back}
        <div className="mt-4">
          <Alert>We couldn&apos;t find that store. Check the link, or open it from Your stores.</Alert>
        </div>
      </>
    );
  }
  if (load.status === "error") {
    return (
      <>
        {back}
        <div className="mt-4">
          <Alert
            action={
              <Button variant="secondary" onClick={() => void fetchStore()}>
                Try again
              </Button>
            }
          >
            {load.message}
          </Alert>
        </div>
      </>
    );
  }

  const { store } = load;
  return (
    <>
      {back}
      <header className="mt-2">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[var(--ink,#17202a)] [overflow-wrap:anywhere]">{store.name}</h1>
        <p className="mt-1.5 flex items-start gap-1.5 text-[15px] text-[var(--muted,#475569)]">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {addressLine(store.address)}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <LicenceChip licence={store.licence} />
          {productsLabel(store.products) && <span className="text-[14px] text-[var(--muted,#475569)]">{productsLabel(store.products)}</span>}
        </div>
      </header>

      <div className="mt-6 space-y-5">
        <LicenceBlock store={store} onChanged={onChanged} signedOut={signedOut} />
        {store.setupKeyAvailable && <SetupBlock storeId={store.storeId} signedOut={signedOut} />}
        <UsageBlock store={store} />
        <DetailsBlock store={store} onChanged={onChanged} signedOut={signedOut} />
      </div>
    </>
  );
}

// ── Licence ──────────────────────────────────────────────────────────────────

type BlockProps = { store: StoreDetail; onChanged: (store: StoreDetail) => void; signedOut: (error: unknown) => boolean };

function LicenceBlock({ store, onChanged, signedOut }: BlockProps) {
  const { licence, licenceRequest } = store;
  const [applying, setApplying] = useState(false);
  const canApply = licence.state === "none" || licence.state === "expired";

  let body: React.ReactNode;
  if (licence.state === "requested") {
    body = (
      <div className="space-y-4">
        <Alert tone="info">Requested — we&apos;ll be in touch, usually within a working day.</Alert>
        {licenceRequest && (
          <Facts
            items={[
              { label: "Plan", value: PLAN_LABELS[licenceRequest.plan] ?? licenceRequest.plan },
              { label: "How long", value: TERM_LABELS[licenceRequest.term] ?? licenceRequest.term },
              ...(licenceRequest.note ? [{ label: "Your note", value: <span className="whitespace-pre-line">{licenceRequest.note}</span> }] : []),
              { label: "Sent on", value: formatDate(licenceRequest.requestedAt) }
            ]}
          />
        )}
      </div>
    );
  } else if (licence.state === "active" || licence.state === "ending_soon" || licence.state === "suspended" || licence.state === "expired") {
    body = (
      <div className="space-y-4">
        {licence.state === "ending_soon" && (
          <Alert
            tone="info"
            action={
              <a href={`${CONTACT}?subject=${encodeURIComponent("Renew my licence")}`} className={BUTTON_STYLES.secondary}>
                Email us to renew
              </a>
            }
          >
            Your licence ends on {formatLicenceDay(licence.endsAt)}. To keep using StoreDesk, renew it before then.
          </Alert>
        )}
        {licence.state === "suspended" && (
          <Alert
            tone="info"
            action={
              <a href={`${CONTACT}?subject=${encodeURIComponent("My licence is on hold")}`} className={BUTTON_STYLES.secondary}>
                Email us
              </a>
            }
          >
            This licence is on hold. Email us and we&apos;ll sort it out.
          </Alert>
        )}
        {licence.state === "expired" && <Alert tone="info">This licence ended{licence.endsAt ? ` on ${formatLicenceDay(licence.endsAt)}` : ""}. Apply again to keep using StoreDesk.</Alert>}
        <Facts
          items={[
            { label: "Licence number", value: licence.number ? <span className="sd-num font-semibold">{licence.number}</span> : "—" },
            ...(licence.plan ? [{ label: "Plan", value: PLAN_LABELS[licence.plan] ?? licence.plan }] : []),
            ...(licence.startsAt ? [{ label: "Started on", value: formatLicenceDay(licence.startsAt) }] : []),
            { label: licence.state === "expired" ? "Ended on" : "Ends on", value: formatLicenceDay(licence.endsAt) || "—" },
            { label: "PCs allowed", value: licence.maxPcs != null ? <span className="sd-num">{licence.maxPcs}</span> : "—" }
          ]}
        />
      </div>
    );
  } else {
    body = <p className="text-[15px] text-[var(--muted,#475569)]">This store has no licence yet. Apply and we&apos;ll set it up for you.</p>;
  }

  return (
    <Section title="Licence" icon={<BadgeCheck className="h-5 w-5" />} id="licence">
      {body}
      {canApply &&
        (applying ? (
          <LicenceForm store={store} onCancel={() => setApplying(false)} onDone={onChanged} signedOut={signedOut} />
        ) : (
          <Button className="mt-4" onClick={() => setApplying(true)}>
            {licence.state === "expired" ? "Apply again" : "Apply for a licence"}
          </Button>
        ))}
    </Section>
  );
}

function LicenceForm({
  store,
  onCancel,
  onDone,
  signedOut
}: {
  store: StoreDetail;
  onCancel: () => void;
  onDone: (store: StoreDetail) => void;
  signedOut: (error: unknown) => boolean;
}) {
  const [plan, setPlan] = useState<LicencePlan>("standard");
  const [term, setTerm] = useState<LicenceTerm>("1y");
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | undefined>();
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const needsNote = term === "other" || plan === "custom";

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = needsNote && !note.trim() ? (term === "other" ? "Tell us how long you need it for." : "Tell us what you need.") : undefined;
    setNoteError(found);
    setFailure(null);
    if (found) {
      document.getElementById("licence-note")?.focus();
      return;
    }
    setBusy(true);
    try {
      const updated = await requestLicence(store.storeId, { plan, term, ...(note.trim() ? { note: note.trim() } : {}) });
      onDone(updated);
    } catch (error) {
      if (signedOut(error)) return;
      setFailure(
        messageFor(error, {
          404: "We couldn't find that store. Go back to Your stores and open it again.",
          409: "This store already has a licence or a request. Reload the page to see it."
        })
      );
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 space-y-6 border-t border-[var(--line,#e1e6ec)] pt-5">
      {failure && <Alert>{failure}</Alert>}
      <fieldset>
        <legend className="text-[15px] font-semibold text-[var(--ink,#17202a)]">Plan</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <ChoiceCard name="plan" value="standard" checked={plan === "standard"} onChange={(v) => setPlan(v as LicencePlan)} title="Standard" body="Our usual plan for one store." />
          <ChoiceCard name="plan" value="custom" checked={plan === "custom"} onChange={(v) => setPlan(v as LicencePlan)} title="Custom" body="Something different. Tell us in the note." />
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-[15px] font-semibold text-[var(--ink,#17202a)]">How long?</legend>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          {(["1y", "5y", "other"] as const).map((value) => (
            <ChoiceCard key={value} name="term" value={value} checked={term === value} onChange={(v) => setTerm(v as LicenceTerm)} title={TERM_LABELS[value]} />
          ))}
        </div>
      </fieldset>
      <TextAreaField
        id="licence-note"
        label="Note"
        optional={!needsNote}
        hint={`Anything we should know. ${note.length} of ${NOTE_MAX} characters.`}
        maxLength={NOTE_MAX}
        value={note}
        onChange={setNote}
        error={noteError}
      />
      <FormActions>
        <Button type="submit" busy={busy}>
          Send request
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </FormActions>
    </form>
  );
}

// ── Set up your PC ───────────────────────────────────────────────────────────

function SetupBlock({ storeId, signedOut }: { storeId: string; signedOut: (error: unknown) => boolean }) {
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function onShow() {
    setBusy(true);
    setFailure(null);
    try {
      setKey(await revealSetupKey(storeId));
    } catch (error) {
      if (signedOut(error)) return;
      setFailure(
        error instanceof PortalApiError && error.status === 409 && error.code !== "STORE_UNLICENSED"
          ? "We couldn't make a setup key right now. Try again in a minute."
          : messageFor(error)
      );
    } finally {
      setBusy(false);
    }
  }

  async function onCopy() {
    if (!key) return;
    try {
      await navigator.clipboard.writeText(key);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setFailure("Couldn't copy. Select the key and copy it yourself.");
    }
  }

  return (
    <Section title="Set up your PC" icon={<KeyRound className="h-5 w-5" />} id="setup">
      <ol className="list-decimal space-y-2 pl-5 text-[15px] text-[var(--ink,#17202a)] marker:font-bold marker:text-[var(--emerald,#047857)]">
        <li>On the back-office PC, download StoreDesk and run the installer.</li>
        <li>When it asks, paste your setup key and agree to the licence terms.</li>
        <li>Click Activate, then sign in with your StoreDesk email and password.</li>
      </ol>

      <div className="mt-5 space-y-3">
        {failure && <Alert>{failure}</Alert>}
        {key ? (
          <div className="rounded-[var(--radius-sm,8px)] border border-[var(--line-strong,#c3cedd)] bg-[var(--wash,#f4f6f8)] p-3">
            <p className="text-[14px] font-semibold text-[var(--muted,#475569)]" id="setup-key-label">
              Your setup key. It works once; after that, a new one shows here.
            </p>
            {/* Phone: the key on its own full-width line, Copy under it. Tablet up: side by side. */}
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <code
                aria-labelledby="setup-key-label"
                className="min-w-0 flex-1 select-all break-all rounded-[6px] bg-white px-3 py-2.5 font-mono text-[15px] text-[var(--ink,#17202a)]"
              >
                {key}
              </code>
              <Button variant="secondary" onClick={onCopy} className="w-full sm:w-auto">
                {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <p className="sr-only" role="status">
              {copied ? "Setup key copied" : ""}
            </p>
          </div>
        ) : (
          <Button onClick={onShow} busy={busy}>
            <KeyRound className="h-4 w-4" aria-hidden />
            Show setup key
          </Button>
        )}
      </div>

      <div className="mt-5 flex flex-col gap-3 border-t border-[var(--line,#e1e6ec)] pt-5 sm:flex-row sm:flex-wrap sm:items-center">
        <a href={DOWNLOAD_URL} className={`${BUTTON_STYLES.secondary} w-full sm:w-auto`}>
          <Download className="h-4 w-4" aria-hidden />
          Download StoreDesk
        </a>
        <a
          href={DOCS_BASE}
          className={`${LINK} inline-flex min-h-11 items-center justify-center gap-1 text-[15px] sm:justify-start`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Step-by-step guide, with pictures
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
    </Section>
  );
}

// ── Usage ────────────────────────────────────────────────────────────────────

function UsageBlock({ store }: { store: StoreDetail }) {
  const { usage } = store;
  const allowed = usage.pcsAllowed ?? store.licence.maxPcs;
  return (
    <Section title="Usage" icon={<Monitor className="h-5 w-5" />} id="usage">
      <p className="text-[16px] font-bold text-[var(--ink,#17202a)]">
        <span className="sd-num">{pcsSummary(usage.pcs.length, allowed)}</span>
      </p>

      {usage.pcs.length === 0 ? (
        <p className="mt-2 text-[15px] text-[var(--muted,#475569)]">No PCs yet. They show here once StoreDesk is set up on one.</p>
      ) : (
        <>
          {/* Phone: one card per PC. */}
          <ul className="mt-3 space-y-3 sm:hidden" aria-label="PCs">
            {usage.pcs.map((pc, i) => (
              <li key={`${pc.name}-${i}`} className="rounded-[var(--radius-sm,8px)] border border-[var(--line,#e1e6ec)] p-3">
                <p className="font-bold text-[var(--ink,#17202a)] [overflow-wrap:anywhere]">{pc.name}</p>
                <p className="text-[14px] text-[var(--muted,#475569)]">{PC_PRODUCT_LABELS[pc.product] ?? pc.product}</p>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-[14px]">
                  <div>
                    <dt className="text-[var(--muted,#475569)]">Last seen</dt>
                    <dd className="text-[var(--ink,#17202a)]">{relativeTime(pc.lastSeenAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted,#475569)]">Version</dt>
                    <dd className="sd-num text-[var(--ink,#17202a)]">{pc.version ?? "—"}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          {/* Wider: a table. */}
          <div className="mt-3 hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-[15px]">
              <caption className="sr-only">PCs at this store</caption>
              <thead>
                <tr className="border-b border-[var(--line,#e1e6ec)] text-[14px] text-[var(--muted,#475569)]">
                  <th scope="col" className="py-2 pr-4 font-semibold">PC</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">App</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Last seen</th>
                  <th scope="col" className="py-2 font-semibold">Version</th>
                </tr>
              </thead>
              <tbody>
                {usage.pcs.map((pc, i) => (
                  <tr key={`${pc.name}-${i}`} className="border-b border-[var(--line,#e1e6ec)] last:border-0">
                    <td className="py-2.5 pr-4 font-semibold text-[var(--ink,#17202a)]">{pc.name}</td>
                    <td className="py-2.5 pr-4">{PC_PRODUCT_LABELS[pc.product] ?? pc.product}</td>
                    <td className="py-2.5 pr-4">{relativeTime(pc.lastSeenAt)}</td>
                    <td className="sd-num py-2.5">{pc.version ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="mt-4">
        <Facts
          items={[
            { label: "People", value: peopleSummary(usage.people) },
            { label: "Phone link", value: PHONE_LINK_LABELS[usage.phoneLink] ?? usage.phoneLink }
          ]}
        />
      </div>
    </Section>
  );
}

// ── Store details ────────────────────────────────────────────────────────────

const valuesOf = (store: StoreDetail): StoreFormValues => ({
  name: store.name,
  line1: store.address.line1,
  city: store.address.city,
  state: store.address.state,
  zip: store.address.zip,
  timeZone: store.timeZone
});

function DetailsBlock({ store, onChanged, signedOut }: BlockProps) {
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<StoreFormValues>(() => valuesOf(store));
  const [errors, setErrors] = useState<StoreFormErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  function startEditing() {
    setValues(valuesOf(store));
    setErrors({});
    setFailure(null);
    setSaved(false);
    setEditing(true);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = validateStoreForm(values);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) {
      focusFirstError("store-details", found);
      return;
    }
    setBusy(true);
    try {
      const updated = await updateStore(store.storeId, {
        name: values.name.trim(),
        address: storeFormToAddress(values),
        timeZone: values.timeZone
      });
      onChanged(updated);
      setEditing(false);
      setSaved(true);
    } catch (error) {
      if (signedOut(error)) return;
      setFailure(messageFor(error, { 404: "We couldn't find that store. Go back to Your stores and open it again." }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section
      title="Store details"
      icon={<Store className="h-5 w-5" />}
      id="details"
      action={
        !editing && (
          <Button variant="secondary" onClick={startEditing}>
            <Pencil className="h-4 w-4" aria-hidden />
            Edit
          </Button>
        )
      }
    >
      {editing ? (
        <form onSubmit={onSubmit} noValidate className="space-y-6">
          {failure && <Alert>{failure}</Alert>}
          <StoreFields idPrefix="store-details" values={values} errors={errors} onChange={(patch) => setValues((v) => ({ ...v, ...patch }))} />
          <FormActions>
            <Button type="submit" busy={busy}>
              Save
            </Button>
            <Button variant="secondary" onClick={() => setEditing(false)} disabled={busy}>
              Cancel
            </Button>
          </FormActions>
        </form>
      ) : (
        <div className="space-y-3">
          {saved && <Alert tone="success">Saved.</Alert>}
          <Facts
            items={[
              { label: "Name", value: store.name },
              { label: "Address", value: addressLine(store.address) },
              { label: "Time zone", value: timeZoneLabel(store.timeZone) }
            ]}
          />
        </div>
      )}
    </Section>
  );
}


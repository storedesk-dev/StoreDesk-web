"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronLeft, Download, KeyRound, Mail, Store as StoreIcon } from "lucide-react";
import { useToast } from "@/components/ToastContext";
import { errorMessage, api, type IssuablePlan } from "../../_lib/api";
import { US_TIME_ZONES, formatDateTime, plural } from "../../_lib/format";
import {
  DOWNLOAD_URL,
  TERM_CHOICES,
  createStoreChain,
  type NewStoreInput,
  type NewStoreProgress
} from "../../_lib/new-store";
import { storeHref } from "../../_lib/store-tabs";
import { Button, Card, CopyButton, Field, Input, Notice, PageHeader, SecretBox, Select, cx, stickyActions } from "../../_components/ui";
import { PLAN_LABEL, ISSUABLE_PLANS } from "../../_components/license";

/**
 * New store (docs/design/site-redesign-2026-11.md, "Admin console"): one guided form.
 *
 *   1. Store details   name, number, address, time zone, contact e-mail
 *   2. Licence         plan, term (1 year, 5 years or a number of days), PCs
 *   3. Hand over       the setup key to copy (or e-mailed), and what the store needs ready
 *
 * Behind it, `createStoreChain` makes the store's record, the store with its licence, and the
 * setup key through the existing admin API. The record above the store is never shown (D-22).
 */

type Step = 1 | 2 | 3;
type Term = "365" | "1825" | "custom";

const EMAIL_LIKE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function NewStorePage() {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>(1);

  // 1. Store details
  const [name, setName] = useState("");
  const [storeNumber, setStoreNumber] = useState("");
  const [address, setAddress] = useState("");
  const [timeZone, setTimeZone] = useState("America/New_York");
  const [contactEmail, setContactEmail] = useState("");
  const [detailsTouched, setDetailsTouched] = useState(false);

  // 2. Licence
  const [plan, setPlan] = useState<IssuablePlan>("standard");
  const [term, setTerm] = useState<Term>("365");
  const [customDays, setCustomDays] = useState("");
  const [pcs, setPcs] = useState("1");
  const [deliver, setDeliver] = useState<"show" | "email">("show");

  // Progress through the API calls; kept so "Try again" resumes.
  const [progress, setProgress] = useState<NewStoreProgress>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const nameError = !name.trim() ? "Give the store a name." : null;
  const emailError = contactEmail.trim() && !EMAIL_LIKE.test(contactEmail.trim()) ? "That doesn't look like an e-mail address." : null;
  const detailsOk = !nameError && !emailError;

  const days = term === "custom" ? Number(customDays) : Number(term);
  const daysError = !Number.isInteger(days) || days < 1 || days > 3650 ? "A whole number of days, from 1 to 3650." : null;
  const pcCount = Number(pcs);
  const pcsError = !Number.isInteger(pcCount) || pcCount < 1 || pcCount > 50 ? "From 1 to 50." : null;
  const contact = contactEmail.trim();
  const licenceOk = !daysError && !pcsError && (deliver === "show" || Boolean(contact));

  const created = Boolean(progress.storeId);

  async function create() {
    if (!detailsOk || !licenceOk || busy) return;
    setBusy(true);
    setFailure(null);
    const input: NewStoreInput = {
      name,
      storeNumber,
      address,
      timeZone,
      contactEmail,
      licence: { plan, entitlementDays: days, maxPcsPerStore: pcCount },
      deliver
    };
    try {
      const result = await createStoreChain(api, input,
        progress,
        setProgress
      );
      setProgress(result);
      setStep(3);
      toast(`${name.trim()} created`, "success");
    } catch (e) {
      setFailure(errorMessage(e, "Couldn't create the store."));
    } finally {
      setBusy(false);
    }
  }

  async function retryKey() {
    if (!progress.storeId) return;
    setBusy(true);
    try {
      const key = await api.issueSetupKey(progress.storeId, deliver);
      setProgress((p) => ({ ...p, setupKey: key, keyProblem: undefined }));
    } catch (e) {
      setProgress((p) => ({ ...p, keyProblem: errorMessage(e, "Couldn't issue the setup key.") }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/admin/stores" className="-ml-1 mb-1 inline-flex min-h-11 items-center gap-1 px-1 text-[13px] font-semibold text-slate-600 lg:mb-3 lg:min-h-0 hover:text-[var(--ink)]">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Stores
      </Link>
      <PageHeader title="New store" subtitle="Store details, then its licence, then a setup key to hand over." />

      <StepList step={step} />

      {step === 1 ? (
        <Card title="Store details">
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              setDetailsTouched(true);
              if (detailsOk) setStep(2);
            }}
          >
            <Field label="Store name" error={detailsTouched ? nameError : null} className="sm:col-span-1">
              {(p) => <Input {...p} autoFocus required value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Main Street Market" />}
            </Field>
            <Field label="Store number" optional hint="The number the owner uses for this store." className="sm:col-span-1">
              {(p) => <Input {...p} value={storeNumber} maxLength={40} onChange={(e) => setStoreNumber(e.target.value)} placeholder="42" />}
            </Field>
            <Field label="Address" optional className="sm:col-span-2">
              {(p) => <Input {...p} value={address} maxLength={300} onChange={(e) => setAddress(e.target.value)} placeholder="123 Main St, Atlanta, GA" />}
            </Field>
            <Field label="Time zone" hint="The store's business day and reports use it.">
              {(p) => (
                <Select {...p} value={timeZone} onChange={(e) => setTimeZone(e.target.value)}>
                  {US_TIME_ZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Contact e-mail" optional hint="The setup key can be e-mailed here." error={emailError}>
              {(p) => <Input {...p} type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="owner@example.com" />}
            </Field>
            <div className={cx("flex justify-end sm:col-span-2", stickyActions)}>
              <Button type="submit" variant="primary" icon={<ArrowRight className="h-4 w-4" />}>
                Next: licence
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {step === 2 ? (
        <Card title="Licence" description={`For ${name.trim()}. A licence covers this store only.`}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Plan">
                {(p) => (
                  <Select {...p} value={plan} onChange={(e) => setPlan(e.target.value as IssuablePlan)} disabled={created}>
                    {ISSUABLE_PLANS.map((value) => (
                      <option key={value} value={value}>
                        {PLAN_LABEL[value]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="PCs" hint="How many PCs may run StoreDesk for this store." error={pcsError}>
                {(p) => <Input {...p} type="number" inputMode="numeric" min={1} max={50} value={pcs} onChange={(e) => setPcs(e.target.value)} disabled={created} />}
              </Field>
            </div>

            <fieldset disabled={created}>
              <legend className="mb-1.5 text-[13px] font-semibold text-slate-700">Term</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {TERM_CHOICES.map((choice) => (
                  <Choice key={choice.days} name="term" checked={term === String(choice.days)} onChange={() => setTerm(String(choice.days) as Term)}>
                    <span className="font-semibold">{choice.label}</span>
                    <span className="block text-[12.5px] text-slate-600 sd-num">{plural(choice.days, "day")}</span>
                  </Choice>
                ))}
                <Choice name="term" checked={term === "custom"} onChange={() => setTerm("custom")}>
                  <span className="font-semibold">Custom</span>
                  <span className="block text-[12.5px] text-slate-600">A number of days</span>
                </Choice>
              </div>
              {term === "custom" ? (
                <Field label="Days" error={customDays ? daysError : null} className="mt-2 max-w-48">
                  {(p) => <Input {...p} autoFocus type="number" inputMode="numeric" min={1} max={3650} value={customDays} onChange={(e) => setCustomDays(e.target.value)} />}
                </Field>
              ) : null}
            </fieldset>

            <fieldset disabled={created}>
              <legend className="mb-1.5 text-[13px] font-semibold text-slate-700">The setup key</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <Choice name="deliver" checked={deliver === "show"} onChange={() => setDeliver("show")}>
                  <span className="font-semibold">Show it here to copy</span>
                  <span className="block text-[12.5px] text-slate-600">You hand it to the store yourself.</span>
                </Choice>
                <Choice name="deliver" checked={deliver === "email"} onChange={() => setDeliver("email")} disabled={!contact}>
                  <span className="font-semibold">E-mail it to the store</span>
                  <span className="block text-[12.5px] text-slate-600">{contact ? `Sent to ${contact}.` : "Add a contact e-mail on the first step."}</span>
                </Choice>
              </div>
            </fieldset>

            {failure ? (
              <Notice tone="red">
                {failure}
                {progress.organizationId && !progress.storeId ? " Nothing is lost: Try again picks up where it stopped." : ""}
              </Notice>
            ) : null}

            <div className={cx("flex flex-wrap justify-between gap-2", stickyActions)}>
              <Button icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setStep(1)} disabled={busy || created}>
                Back
              </Button>
              <Button type="submit" variant="primary" icon={<StoreIcon className="h-4 w-4" />} busy={busy} disabled={!licenceOk}>
                {failure ? "Try again" : "Create store"}
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {step === 3 && progress.storeId ? (
        <div className="space-y-4">
          <Notice tone="green">
            <span className="font-semibold">{name.trim()} is ready</span> with a {TERM_CHOICES.find((t) => t.days === days)?.label ?? plural(days, "day")} licence.
          </Notice>

          <Card title="Setup key" description="The store PC is set up once with this key.">
            {progress.setupKey?.setupKey ? (
              <SecretBox
                label="Setup key"
                value={progress.setupKey.setupKey}
                note={
                  progress.setupKey.expiresAt ? (
                    <>Copy it now. It works until {formatDateTime(progress.setupKey.expiresAt)}. Anyone with it can set up a PC as this store.</>
                  ) : (
                    <>Anyone with it can set up a PC as this store. It can be shown again from the store&apos;s Setup &amp; PC tab.</>
                  )
                }
              />
            ) : progress.setupKey?.status === "sent" ? (
              <Notice tone="green">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-4 w-4" aria-hidden /> E-mailed to {progress.setupKey.sentTo ?? contact}.
                </span>
              </Notice>
            ) : (
              <div className="space-y-3">
                <Notice tone="amber">
                  <span className="font-semibold">The store is made, but the setup key isn&apos;t yet.</span> {progress.keyProblem}
                </Notice>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" icon={<KeyRound className="h-4 w-4" />} busy={busy} onClick={retryKey}>
                    Try again
                  </Button>
                  <Link href={storeHref(progress.storeId, "setup")} className="inline-flex h-11 lg:h-9 items-center rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold hover:bg-slate-50">
                    Open Setup &amp; PC
                  </Link>
                </div>
              </div>
            )}
          </Card>

          <Card title="Hand-over checklist" description="What the store needs before setting up its PC.">
            <ul className="space-y-2.5 text-sm text-slate-800">
              <ChecklistItem>
                <span className="flex flex-wrap items-center gap-2">
                  Download StoreDesk on the store PC:
                  <a href={DOWNLOAD_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-[var(--blue-ink)] hover:underline lg:min-h-0">
                    <Download className="h-3.5 w-3.5" aria-hidden />
                    storedesk.net/download
                  </a>
                  <CopyButton value={DOWNLOAD_URL} label="Copy link" />
                </span>
              </ChecklistItem>
              <ChecklistItem>
                The setup key above{progress.setupKey?.status === "sent" ? " (in their e-mail)" : ""}. They open StoreDesk, choose{" "}
                <b>Set up this PC with a setup key</b> and paste it.
              </ChecklistItem>
              <ChecklistItem>Have the register&apos;s address, user and password ready.</ChecklistItem>
              <ChecklistItem>
                Someone to sign in: add the owner on the store&apos;s{" "}
                <Link href={storeHref(progress.storeId, "people")} className="inline-flex min-h-11 items-center font-semibold text-[var(--blue-ink)] hover:underline lg:min-h-0">
                  People &amp; roles
                </Link>{" "}
                tab. Phones sign in with the same e-mail and password, then pick the store.
              </ChecklistItem>
            </ul>
          </Card>

          <div className="flex flex-wrap justify-end gap-2">
            <Link href="/admin/stores" className="inline-flex h-11 lg:h-9 items-center rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold hover:bg-slate-50">
              Back to stores
            </Link>
            <Link
              href={storeHref(progress.storeId)}
              className="inline-flex h-11 lg:h-9 items-center gap-1.5 rounded-md bg-[var(--emerald,#047857)] px-3.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Open the store <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StepList({ step }: { step: Step }) {
  const steps = ["Store details", "Licence", "Hand over"];
  return (
    <ol className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" aria-label="Steps">
      {steps.map((label, i) => {
        const n = (i + 1) as Step;
        const done = n < step;
        const current = n === step;
        return (
          <li key={label} aria-current={current ? "step" : undefined} className="flex items-center gap-2">
            <span
              aria-hidden
              className={cx(
                "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold sd-num",
                done || current ? "bg-[var(--emerald,#047857)] text-white" : "bg-slate-200 text-slate-600"
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : n}
            </span>
            <span className={cx("font-semibold", current ? "text-[var(--ink)]" : "text-slate-600")}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Choice({
  name,
  checked,
  onChange,
  disabled,
  children
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-sm",
        checked ? "border-[var(--emerald,#047857)] bg-emerald-50/60" : "border-slate-200 hover:bg-slate-50",
        disabled ? "cursor-not-allowed opacity-60" : ""
      )}
    >
      <input type="radio" name={name} className="mt-0.5 h-4 w-4 accent-[var(--emerald,#047857)]" checked={checked} onChange={onChange} disabled={disabled} />
      <span>{children}</span>
    </label>
  );
}

/** A tick box for the operator's own hand-over; it is not saved. */
function ChecklistItem({ children }: { children: ReactNode }) {
  const [done, setDone] = useState(false);
  const id = useId();
  return (
    <li className="flex items-start gap-2.5">
      {/* The text holds links and buttons, so it can't be the label; a 44px box around the tick instead. */}
      <label className="-m-3 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center lg:m-0 lg:mt-1 lg:block lg:h-auto lg:w-auto">
        <input
          type="checkbox"
          aria-labelledby={id}
          className="h-5 w-5 accent-[var(--emerald,#047857)] lg:h-4 lg:w-4"
          checked={done}
          onChange={(e) => setDone(e.target.checked)}
        />
      </label>
      <span id={id} className={done ? "text-slate-500" : undefined}>
        {children}
      </span>
    </li>
  );
}

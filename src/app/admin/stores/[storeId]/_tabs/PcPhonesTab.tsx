"use client";

import { useState, type ReactNode } from "react";
import { ArrowRightLeft, Eye, KeyRound, Mail, RefreshCw, RotateCw, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/ToastContext";
import { api, errorMessage, type IssuedSetupKey, type SetupKeyStatus } from "../../../_lib/api";
import { formatDateTime, relativeTime } from "../../../_lib/format";
import { Button, Card, ConfirmDialog, DefinitionList, ErrorBanner, Notice, SecretBox, Spinner, useLoad } from "../../../_components/ui";
import { PcChip, PhoneLinkChip } from "../../../_components/status";
import type { StoreTabProps } from "./shared";
import { SupportCodeCard } from "./SupportCodeCard";
import { LotteryPcCard } from "./LotteryPcCard";

const KEY_STATUS: Record<SetupKeyStatus, string> = {
  queued: "being sent",
  shown: "shown to an admin",
  sent: "e-mailed",
  delivery_failed: "e-mail failed",
  consumed: "used",
  expired: "expired",
  revoked: "cancelled"
};

/**
 * Setup & PC, after the licence: the setup key, the store PC, phones and the phone link, the
 * StoreDesk Lottery PC and the support code, as cards in that order.
 *
 * Never shows the phone link's token, the PC's credential or the register password: the setup
 * read carries none of them, and the setup key is shown only on an explicit click (audited).
 */
export function PcPhonesTab({ storeId, store, refreshStore }: StoreTabProps) {
  const { toast } = useToast();
  const { data, error, loading, reload } = useLoad(() => api.getStoreSetup(storeId), [storeId]);
  const [issuing, setIssuing] = useState<"show" | "email" | null>(null);
  const [issued, setIssued] = useState<IssuedSetupKey | null>(null);
  const [moving, setMoving] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [newKey, setNewKey] = useState(false);
  const [resettingLink, setResettingLink] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [allowing, setAllowing] = useState(false);

  if (error && !data) return <ErrorBanner error={error} onRetry={reload} />;
  if (loading && !data) return <Spinner />;
  if (!data) return null;

  const contact = data.contactEmail ?? store.contactEmail ?? null;
  const blocked = data.keyBlockedReason ?? null;
  const active = data.installation?.status === "active" || data.installation?.status === "degraded";

  async function issue(deliver: "show" | "email") {
    setIssuing(deliver);
    try {
      const res = await api.issueSetupKey(storeId, deliver);
      if (deliver === "show") {
        setIssued(res);
        setRevealed(null);
        toast("Setup key issued", "success");
      } else {
        setIssued(null);
        toast(`Setup key e-mailed to ${res.sentTo ?? contact ?? "the store contact"}`, "success");
      }
      void reload();
    } catch (e) {
      toast(errorMessage(e, "Couldn't issue a setup key."), "error");
    } finally {
      setIssuing(null);
    }
  }

  async function showKey() {
    setRevealing(true);
    try {
      const res = await api.revealSetupKey(storeId);
      setIssued(null);
      setRevealed(res.setupKey);
    } catch (e) {
      toast(errorMessage(e, "Couldn't show the setup key."), "error");
    } finally {
      setRevealing(false);
    }
  }

  /** Set up a phone link that failed or was never made. A working one is reset through its confirm. */
  async function retryPhoneLink() {
    setRetrying(true);
    try {
      const res = await api.retryTunnel(storeId);
      toast(res.tunnel?.status === "ok" ? "Phone link ready" : "Trying the phone link again", "success");
      void reload();
      refreshStore();
    } catch (e) {
      toast(errorMessage(e, "Couldn't set up the phone link."), "error");
    } finally {
      setRetrying(false);
    }
  }

  /**
   * A setup key no longer moves a running store PC on its own. The normal path starts on the store
   * PC itself; this is the recovery path when that PC is dead, stolen or unreachable. Good for one
   * activation, 24 hours.
   */
  async function allowNewPc() {
    setAllowing(true);
    try {
      const res = await api.allowPcReplacement(storeId);
      toast(`The next setup may take over from this PC (until ${formatDateTime(res.allowedUntil)})`, "success");
      void reload();
    } catch (e) {
      toast(errorMessage(e, "Couldn't allow a new PC."), "error");
    } finally {
      setAllowing(false);
    }
  }

  const storeLabel = store.storeNumber ? `Store ${store.storeNumber}` : store.name;
  const keyValue = issued?.setupKey ?? revealed;

  return (
    <div className="space-y-5">
      <Card title="Setup key" description="The store PC is set up once with this key.">
        <DefinitionList
          rows={[
            {
              label: "Latest setup key",
              value: data.setupKey ? (
                <span className="sd-num">
                  <span className="break-all font-mono text-[12px]">{data.setupKey.keyId}</span> ·{" "}
                  {data.setupKey.reusable
                    ? `reusable · used ${data.setupKey.redeemCount ?? 0}×${data.setupKey.readable ? "" : " · can't be shown (make a new one)"}`
                    : KEY_STATUS[data.setupKey.status] ?? data.setupKey.status}
                  {!data.setupKey.reusable && data.setupKey.expiresAt && data.setupKey.status !== "consumed" && data.setupKey.status !== "revoked"
                    ? ` · works until ${formatDateTime(data.setupKey.expiresAt)}`
                    : ""}
                </span>
              ) : (
                <span className="text-slate-500">none issued</span>
              )
            }
          ]}
        />

        {blocked ? (
          <div className="mt-3">
            <Notice tone="amber">
              <span className="font-semibold">A setup key can&apos;t be issued yet:</span> {blocked}
            </Notice>
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="primary"
            icon={<KeyRound className="h-4 w-4" />}
            busy={issuing === "show"}
            disabled={Boolean(blocked) || Boolean(issuing) || active}
            onClick={() => issue("show")}
          >
            Issue setup key
          </Button>
          <Button
            icon={<Mail className="h-4 w-4" />}
            busy={issuing === "email"}
            disabled={Boolean(blocked) || Boolean(issuing) || !contact || active}
            title={contact ? `Send to ${contact}` : "Add a contact e-mail on the Overview tab first"}
            onClick={() => issue("email")}
          >
            E-mail key to the store
          </Button>
          <Button
            icon={<Eye className="h-4 w-4" />}
            busy={revealing}
            disabled={!data.setupKey?.reusable || !data.setupKey.readable || data.setupKey.status === "revoked"}
            title="Show the store's setup key (recorded in Activity)"
            onClick={showKey}
          >
            Show key
          </Button>
          <Button icon={<RotateCw className="h-4 w-4" />} disabled={!data.installation} onClick={() => setNewKey(true)}>
            Make a new key
          </Button>
        </div>
        {active ? (
          <p className="mt-2 text-[13px] text-slate-600">
            The store PC is running, so the setup key alone won&apos;t move StoreDesk to another PC. See <b>Store PC</b> below.
          </p>
        ) : data.setupKey && ["shown", "sent", "queued"].includes(data.setupKey.status) ? (
          <p className="mt-2 text-[13px] text-slate-600">Issuing a new key cancels the earlier unused one.</p>
        ) : null}

        {keyValue ? (
          <div className="mt-3">
            <SecretBox
              label="Setup key"
              value={keyValue}
              note={
                issued?.expiresAt ? (
                  <>Shown once; works until {formatDateTime(issued.expiresAt)}. Anyone with it can set up a PC as this store.</>
                ) : (
                  <>Reusable: sets up this store&apos;s PC again, here or on a new PC. Anyone with it can take the store over; make a new one if it leaks.</>
                )
              }
            />
          </div>
        ) : null}

        <Steps
          title="On the store PC"
          steps={[
            <>Download StoreDesk from <b>storedesk.net/download</b> and install it.</>,
            <>Open it and choose <b>Set up this PC with a setup key</b>.</>,
            "Paste the setup key and activate.",
            "Sign in with a StoreDesk login for this store."
          ]}
        />
      </Card>

      <Card title="Store PC" description="One PC per store runs StoreDesk and talks to the register.">
        <DefinitionList
          rows={[
            { label: "Status", value: <PcChip installation={data.installation} /> },
            {
              label: "Last seen",
              value: data.installation?.lastSeenAt ? (
                <span className="sd-num" title={formatDateTime(data.installation.lastSeenAt)}>
                  {relativeTime(data.installation.lastSeenAt)}
                </span>
              ) : (
                <span className="text-slate-500">never</span>
              )
            }
          ]}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            icon={<ShieldCheck className="h-4 w-4" />}
            busy={allowing}
            disabled={!active || allowing}
            title="Let one setup take over from the PC that is running now (24 hours)"
            onClick={allowNewPc}
          >
            Allow one new PC
          </Button>
          <Button variant="danger-ghost" icon={<ArrowRightLeft className="h-4 w-4" />} disabled={!data.installation} onClick={() => setMoving(true)}>
            Move to a new PC
          </Button>
        </div>
        {active ? (
          <p className="mt-2 text-[13px] text-slate-600">
            Moving is best started on the store PC itself. If that PC is broken or gone, <b>Allow one new PC</b> lets the next
            setup with this store&apos;s key take over, once, within 24 hours.
          </p>
        ) : null}
      </Card>

      <Card title="Phones" description="Phones reach the store PC through the phone link.">
        <DefinitionList
          rows={[
            {
              label: "Phone link",
              value: (
                <span className="flex flex-wrap items-center gap-2">
                  <PhoneLinkChip tunnel={data.tunnel} remote={data.remote} />
                  {data.tunnel.url ? <span className="min-w-0 break-all font-mono text-[12px] text-slate-600">{data.tunnel.url}</span> : null}
                  {data.tunnel.status === "failed" && data.tunnel.message ? (
                    <span className="text-[12.5px] text-red-700">{data.tunnel.message}</span>
                  ) : null}
                  {data.tunnel.rotationRequired && data.tunnel.message ? (
                    <span className="text-[12.5px] text-amber-800">{data.tunnel.message}</span>
                  ) : null}
                  {data.tunnel.status === "not_configured" ? (
                    <span className="text-[12.5px] text-slate-600">Phones can&apos;t reach this store until Cloudflare is set up on this deployment.</span>
                  ) : null}
                </span>
              ),
              action:
                data.tunnel.status === "ok" ? (
                  <Button size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => setResettingLink(true)}>
                    Reset phone link
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    icon={<RefreshCw className="h-3.5 w-3.5" />}
                    busy={retrying}
                    onClick={retryPhoneLink}
                    disabled={data.tunnel.status === "not_configured"}
                  >
                    Try again
                  </Button>
                )
            }
          ]}
        />
        <Steps
          title="On each phone"
          steps={[
            "Install StoreDesk Mobile.",
            "Sign in with the same e-mail and password as on the store PC.",
            <>Pick <b>{storeLabel}</b>.</>
          ]}
        />
      </Card>

      <LotteryPcCard storeId={storeId} />

      <SupportCodeCard storeId={storeId} />

      <ConfirmDialog
        open={moving}
        onClose={() => setMoving(false)}
        title="Move to a new PC?"
        confirmLabel="Move to a new PC"
        destructive
        onConfirm={async () => {
          await api.replacePc(storeId);
          setIssued(null);
          setRevealed(null);
          toast(
            data.setupKey?.reusable ? "Ready for the new PC: set it up with the store's setup key" : "Ready for the new PC: issue a setup key for it",
            "success"
          );
          void reload();
          refreshStore();
        }}
      >
        <p>
          The current store PC stops working now, and StoreDesk is off until the new PC is set up with the store&apos;s setup
          key. The data on the old PC stays on that PC.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={resettingLink}
        onClose={() => setResettingLink(false)}
        title="Reset the phone link?"
        confirmLabel="Reset phone link"
        destructive
        onConfirm={async () => {
          const res = await api.retryTunnel(storeId);
          toast(res.tunnel?.status === "ok" ? "Phone link reset. Phones sign in again." : "Resetting the phone link", "success");
          void reload();
          refreshStore();
        }}
      >
        <p>Phones sign in again. A store PC that was moved away can no longer use the old link.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={newKey}
        onClose={() => setNewKey(false)}
        title="Make a new setup key?"
        confirmLabel="Make a new key"
        destructive
        onConfirm={async () => {
          const res = await api.rotateSetupKey(storeId);
          setIssued(null);
          setRevealed(res.setupKey);
          toast("New setup key made", "success");
          void reload();
        }}
      >
        <p>The old key stops working at once. The store PC keeps running; only setting up a PC needs the new key.</p>
      </ConfirmDialog>
    </div>
  );
}

function Steps({ title, steps }: { title: string; steps: ReactNode[] }) {
  return (
    <div className="mt-4 rounded-md bg-slate-50 px-3 py-2.5">
      <h3 className="mb-1.5 text-[13px] font-semibold text-slate-600">{title}</h3>
      <ol className="space-y-1 text-sm text-slate-700">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden className="w-4 shrink-0 text-right font-bold text-[var(--emerald,#047857)] sd-num">
              {i + 1}
            </span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

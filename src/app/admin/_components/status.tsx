"use client";

import type {
  InstallationStatus,
  LicenseStatus,
  OrgStatus,
  RemoteStatus,
  StoreInstallationSummary,
  StoreLicenseSummary,
  StoreStatus,
  StoreTunnel
} from "../_lib/api";
import { daysUntil, formatDate, relativeTime } from "../_lib/format";
import { phoneLinkState } from "../_lib/display";
import { Chip, type Tone } from "./ui";

/** A PC counts as online when it checked in within this window. */
export const ONLINE_WINDOW_MS = 15 * 60 * 1000;

const LICENSE_STATUS: Record<LicenseStatus, { label: string; tone: Tone }> = {
  active: { label: "Active", tone: "green" },
  /** Only on a record from before D-23 (there is no trial): it is in force until its end date. */
  trialing: { label: "Active", tone: "green" },
  suspended: { label: "Suspended", tone: "amber" },
  cancelled: { label: "Cancelled", tone: "gray" },
  expired: { label: "Expired", tone: "red" }
};

export function LicenseStatusChip({ status }: { status: LicenseStatus | null | undefined }) {
  if (!status) return <Chip tone="gray">No licence</Chip>;
  const s = LICENSE_STATUS[status] ?? { label: status, tone: "gray" as Tone };
  return (
    <Chip tone={s.tone} dot>
      {s.label}
    </Chip>
  );
}

/**
 * How a store is licensed, in one chip: "Licensed", "Ending within 30 days" or "No licence", plus
 * the status when the licence is not in force. The number and end date are in the tooltip.
 *
 * An `organization`-scoped row is an old master license (D-22). It covers no store, so it can only
 * turn up here on historical data, and it says so rather than looking like cover.
 */
export function StoreLicenseChip({ license }: { license: StoreLicenseSummary | null | undefined }) {
  if (!license) {
    return (
      <Chip tone="red" dot title="The store PC can't be set up and nobody can sign in">
        No licence
      </Chip>
    );
  }
  const inForce = license.status === "active" || license.status === "trialing";
  const days = daysUntil(license.entitlementExpiresAt);
  const superseded = license.scope === "organization";
  const ending = inForce && !superseded && days !== null && days <= 30;
  const parts = [superseded ? "Old licence" : ending ? "Ending within 30 days" : "Licensed"];
  if (!inForce) parts.push((LICENSE_STATUS[license.status]?.label ?? license.status).toLowerCase());
  const tone: Tone = !inForce || superseded ? "red" : ending ? "amber" : "green";
  return (
    <Chip
      tone={tone}
      dot
      title={
        superseded
          ? `${license.licenseNumber} covers no store: a licence covers one store now`
          : `${license.licenseNumber} · ends ${formatDate(license.entitlementExpiresAt)}`
      }
    >
      {parts.join(" · ")}
    </Chip>
  );
}

export function OrgStatusChip({ status }: { status: OrgStatus }) {
  if (status === "suspended") return <Chip tone="amber" dot>Suspended</Chip>;
  if (status === "pending") return <Chip tone="gray" dot>Pending</Chip>;
  return <Chip tone="green" dot>Active</Chip>;
}

export function StoreStatusChip({ status }: { status: StoreStatus }) {
  if (status === "suspended") return <Chip tone="amber" dot>Suspended</Chip>;
  if (status === "closed") return <Chip tone="gray" dot>Closed</Chip>;
  if (status === "pending") return <Chip tone="gray" dot>Pending</Chip>;
  return <Chip tone="green" dot>Active</Chip>;
}

export type PcState = "none" | "awaiting" | "online" | "offline" | "degraded" | "suspended" | "updating";

export function pcState(installation: StoreInstallationSummary | null | undefined): PcState {
  if (!installation) return "none";
  const s: InstallationStatus = installation.status;
  if (s === "awaiting_activation" || s === "not_installed" || s === "installed") return "awaiting";
  if (s === "suspended") return "suspended";
  if (s === "updating" || s === "rollback") return "updating";
  if (s === "degraded") return "degraded";
  const seen = installation.lastSeenAt ? new Date(installation.lastSeenAt).getTime() : 0;
  return Date.now() - seen <= ONLINE_WINDOW_MS ? "online" : "offline";
}

const PC: Record<PcState, { label: string; tone: Tone }> = {
  none: { label: "Not set up", tone: "gray" },
  awaiting: { label: "Not activated yet", tone: "amber" },
  online: { label: "Online", tone: "green" },
  offline: { label: "Offline", tone: "red" },
  degraded: { label: "Having trouble", tone: "amber" },
  suspended: { label: "Suspended", tone: "amber" },
  updating: { label: "Updating", tone: "blue" }
};

export function PcChip({ installation }: { installation: StoreInstallationSummary | null | undefined }) {
  const state = pcState(installation);
  const p = PC[state];
  return (
    <Chip tone={p.tone} dot title={installation?.lastSeenAt ? `Last seen ${relativeTime(installation.lastSeenAt)}` : undefined}>
      {p.label}
    </Chip>
  );
}

/** "20:14" today, "Sep 11 20:14" before today. */
export function sinceTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const time = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  return date.toDateString() === new Date().toDateString()
    ? time
    : `${date.toLocaleDateString([], { month: "short", day: "numeric" })} ${time}`;
}

export const TUNNEL_NOT_CONFIGURED_LABEL = "Not set up here";

/**
 * The phone link as one chip: its setup, and once set up whether phones reach the store now
 * (`remote`, from the setup read). Never two chips that disagree.
 */
export function PhoneLinkChip({ tunnel, remote }: { tunnel: StoreTunnel | null | undefined; remote?: RemoteStatus | null }) {
  const { kind, since } = phoneLinkState(tunnel, remote);
  switch (kind) {
    case "not_here":
      return (
        <Chip tone="gray" title="Phone links aren't set up in this environment">
          {TUNNEL_NOT_CONFIGURED_LABEL}
        </Chip>
      );
    case "none":
      return <Chip tone="gray">No phone link</Chip>;
    case "reset":
      return (
        <Chip tone="amber" dot title={tunnel?.message ?? undefined}>
          Reset phone link
        </Chip>
      );
    case "failing":
      return <Chip tone="red" dot>Phone link failing</Chip>;
    case "working":
      return (
        <Chip tone="green" dot title={since ? `Since ${sinceTime(since)}` : undefined}>
          Phone link working
        </Chip>
      );
    case "down":
      return (
        <Chip tone="red" dot title="Phones can't reach this store">
          {since ? `Phone link down since ${sinceTime(since)}` : "Phone link down"}
        </Chip>
      );
    default:
      return <Chip tone="green" dot>Phone link ready</Chip>;
  }
}

/** The phone link's setup alone, for lists that have no live state. */
export function TunnelChip({ tunnel }: { tunnel: StoreTunnel | null | undefined }) {
  return <PhoneLinkChip tunnel={tunnel} />;
}

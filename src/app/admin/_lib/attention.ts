/**
 * Home's "Needs attention" list: which dashboard items it shows and in what order.
 *
 * What waits on us (docs/design/site-redesign-2026-11.md, "Admin console"): an owner who asked for a
 * licence on the portal, a store with no licence, a licence ending within 30 days, a phone link that
 * is failing, and a PC never activated. Licence requests come first and stores with no licence next:
 * somebody is waiting on us (portal-and-admin.md §7). A store with an open request is not listed a
 * second time as having no licence.
 */

import type { AttentionItem, AttentionKind, LicenseRequest, Store } from "./api";

/** Lower comes first. Kinds not listed here are not shown on Home. */
const ORDER: Partial<Record<AttentionKind, number>> = {
  license_requested: 0,
  store_unlicensed: 1,
  license_ending: 2,
  tunnel_failed: 3,
  tunnel_down: 3,
  pc_not_activated: 4
};

export type AttentionGroup = "request" | "no_licence" | "ending" | "phone_link" | "pc";

export function attentionGroup(kind: AttentionKind): AttentionGroup | null {
  if (kind === "license_requested") return "request";
  if (kind === "store_unlicensed") return "no_licence";
  if (kind === "license_ending") return "ending";
  if (kind === "tunnel_failed" || kind === "tunnel_down") return "phone_link";
  if (kind === "pc_not_activated") return "pc";
  return null;
}

/** The items Home shows, licence requests then no-licence first; the dashboard's own order is kept within a kind. */
export function needsAttention(items: readonly AttentionItem[]): AttentionItem[] {
  const requested = new Set(items.filter((i) => i.kind === "license_requested" && i.storeId).map((i) => i.storeId));
  return items
    .filter((item) => !(item.kind === "store_unlicensed" && item.storeId && requested.has(item.storeId)))
    .map((item, index) => ({ item, index, rank: ORDER[item.kind] }))
    .filter((row): row is { item: AttentionItem; index: number; rank: number } => row.rank !== undefined)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((row) => row.item);
}

/** Stores with no licence first, then by name: the stores list's order. */
export function unlicensedFirst<T extends Pick<Store, "license" | "name">>(stores: readonly T[]): T[] {
  return [...stores].sort((a, b) => {
    const rank = Number(Boolean(a.license)) - Number(Boolean(b.license));
    return rank || a.name.localeCompare(b.name);
  });
}

/** Whether a store matches what was typed in the search box: its name, number, address or contact. */
export function storeMatches(store: Pick<Store, "name" | "storeNumber" | "address" | "contactEmail">, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [store.name, store.storeNumber, store.address, store.contactEmail].some((field) =>
    String(field ?? "").toLowerCase().includes(needle)
  );
}

/**
 * Licence requests from the stores list, as attention items, oldest first. Home merges these in
 * when the dashboard does not send `license_requested` items itself; open means no `closedAt`.
 */
export function requestItems(stores: ReadonlyArray<Store & { organizationName?: string | null }>): AttentionItem[] {
  return stores
    .filter((s) => s.licenseRequest?.requestedAt && !s.licenseRequest.closedAt)
    .sort((a, b) => a.licenseRequest!.requestedAt.localeCompare(b.licenseRequest!.requestedAt))
    .map((s) => ({
      kind: "license_requested" as const,
      organizationId: s.organizationId,
      organizationName: s.organizationName ?? "",
      storeId: s.storeId,
      storeName: s.name,
      at: s.licenseRequest!.requestedAt,
      licenseRequest: s.licenseRequest
    }));
}

/** The dashboard's items plus any request it did not already send, for the same store. */
export function withRequests(items: readonly AttentionItem[], requests: readonly AttentionItem[]): AttentionItem[] {
  const sent = new Set(items.filter((i) => i.kind === "license_requested").map((i) => i.storeId));
  return [...items, ...requests.filter((r) => !sent.has(r.storeId))];
}

const TERM_LABEL: Record<LicenseRequest["term"], string> = { "1y": "1 year", "5y": "5 years", other: "another length" };

/** "Standard, 1 year" — what the owner asked for, in plain words. */
export function requestSummary(request: Pick<LicenseRequest, "plan" | "term">): string {
  return `${request.plan === "custom" ? "Custom" : "Standard"}, ${TERM_LABEL[request.term] ?? request.term}`;
}

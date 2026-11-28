/**
 * The store page's tabs (docs/design/site-redesign-2026-11.md, "Admin console"), in their order,
 * and where every older `?tab=` value lands so old links and bookmarks keep working.
 */

export type StoreTabKey = "overview" | "setup" | "register" | "features" | "people" | "activity";

export const STORE_TABS: ReadonlyArray<{ key: StoreTabKey; label: string }> = [
  { key: "overview", label: "Overview" },
  { key: "setup", label: "Setup & PC" },
  { key: "register", label: "Register" },
  { key: "features", label: "Features" },
  { key: "people", label: "People & roles" },
  { key: "activity", label: "Activity" }
];

/** Tab names from before the 2026-11 layout, and the organization page's, mapped to today's tabs. */
const OLD_TABS: Record<string, StoreTabKey> = {
  license: "setup",
  licenses: "setup",
  subscription: "setup",
  pc: "setup",
  integrations: "features",
  roles: "people",
  access: "people",
  users: "people",
  stores: "overview"
};

/** The tab a `?tab=` value opens: today's names as they are, older ones mapped, anything else Overview. */
export function resolveStoreTab(raw: string | null | undefined): StoreTabKey {
  if (!raw) return "overview";
  if (STORE_TABS.some((t) => t.key === raw)) return raw as StoreTabKey;
  return OLD_TABS[raw] ?? "overview";
}

export const storeHref = (storeId: string, tab?: StoreTabKey) =>
  `/admin/stores/${encodeURIComponent(storeId)}${tab && tab !== "overview" ? `?tab=${tab}` : ""}`;

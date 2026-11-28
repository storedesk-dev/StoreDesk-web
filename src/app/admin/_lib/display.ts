/** How a store is named, and its one phone link state, everywhere in the console. */

import type { RemoteStatus, Store, StoreTunnel } from "./api";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * "Store 42 · Main St", unless the name already says it ("Store 42 · Main St", "Store #42", or just
 * "42"); then the name alone, so the number is never shown twice.
 */
export function storeTitle(store: Pick<Store, "name" | "storeNumber">): string {
  const name = store.name.trim();
  const number = store.storeNumber?.trim();
  if (!number) return name;
  const n = escape(number);
  if (new RegExp(`^(store\\s*#?\\s*)?${n}(?![\\p{L}\\p{N}])`, "iu").test(name)) return name;
  return `Store ${number} · ${name}`;
}

export type PhoneLinkKind = "none" | "not_here" | "reset" | "failing" | "working" | "down" | "ready";

/**
 * One state for the phone link: the tunnel's setup first, and when it is set up, whether phones
 * reach the store now. Where Cloudflare is not configured (local, preview) only "not set up here".
 */
export function phoneLinkState(
  tunnel: StoreTunnel | null | undefined,
  remote?: RemoteStatus | null
): { kind: PhoneLinkKind; since: string | null } {
  if (tunnel?.status === "not_configured") return { kind: "not_here", since: null };
  if (!tunnel || tunnel.status === "missing") return { kind: "none", since: null };
  if (tunnel.rotationRequired) return { kind: "reset", since: null };
  if (tunnel.status === "failed") return { kind: "failing", since: null };
  if (remote?.status === "online") return { kind: "working", since: remote.since };
  if (remote?.status === "offline") return { kind: "down", since: remote.since };
  return { kind: "ready", since: null };
}

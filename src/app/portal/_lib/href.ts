/**
 * Links inside the customer portal.
 *
 * The portal is served at portal.storedesk.net (portal.localhost:3000 in development), and the
 * middleware rewrites `/<path>` on that host to `/portal/<path>`. So a link written inside the
 * portal is the bare path — `/stores/new`, never `/portal/stores/new`. Every link goes through
 * here so a change to the routing is one edit.
 */
export function portalHref(path: string): string {
  return path;
}

/**
 * Where to send somebody whose session has ended, so they come back to the page they were on.
 * `next` is only kept when it is a same-site path ("/x", not "//evil.example" or "https://…").
 */
export function signInHref(next?: string | null): string {
  const safe = safeNext(next);
  return portalHref(safe && safe !== "/" ? `/sign-in?next=${encodeURIComponent(safe)}` : "/sign-in");
}

/** Used to resolve `next` where there is no window (server rendering); only its origin matters. */
const FALLBACK_ORIGIN = "https://portal.storedesk.invalid";

/**
 * A `next` value from the query string as a same-site path, or null when it is anything else.
 *
 * Browsers strip tab and newline from a URL and read a backslash as a slash, so `/\t/evil.example`
 * becomes `//evil.example`. So: refuse any control character, raw or percent-encoded, and any
 * encoded slash or backslash; resolve what is left against this site's origin; keep it only when the
 * origin is unchanged and the normalised path does not itself start with `//` (`/.//x` resolves to `//x`).
 */
export function safeNext(next?: string | null): string | null {
  if (!next || !next.startsWith("/")) return null;
  if (/[\u0000-\u001f\u007f\\]/.test(next) || /%(?:[01][0-9a-f]|7f|2f|5c)/i.test(next)) return null;
  const origin = typeof window !== "undefined" && window.location?.origin ? window.location.origin : FALLBACK_ORIGIN;
  let url: URL;
  try {
    url = new URL(next, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin || url.pathname.startsWith("//")) return null;
  return url.pathname + url.search + url.hash;
}

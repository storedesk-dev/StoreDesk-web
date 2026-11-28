/**
 * Words and checks the portal screens share: licence labels, dates, the US states and time zones,
 * and the form rules. Pure functions, so they are tested without a browser (format.test.ts).
 */
import type { Address, LicenceState, Products, StoreDetail } from "./api";

// ── Dates ────────────────────────────────────────────────────────────────────

/** "Mar 4, 2027", or "" for a missing or unreadable date. */
export function formatDate(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(date);
}

/**
 * A licence start or end date. These are calendar days stored as midnight UTC, so they are read in
 * UTC: 2026-01-01T00:00Z is "Jan 1, 2026" everywhere, not "Dec 31, 2025" in a US time zone.
 */
export function formatLicenceDay(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

/** "just now", "5 minutes ago", "yesterday", "3 days ago"; past a month, the date itself. */
export function relativeTime(iso?: string | null, now: number = Date.now()): string {
  if (!iso) return "Never";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "Never";
  const seconds = Math.round((then - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return "just now";
  const rtf = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), "minute");
  if (abs < 86_400) return rtf.format(Math.round(seconds / 3600), "hour");
  if (abs < 30 * 86_400) return rtf.format(Math.round(seconds / 86_400), "day");
  return formatDate(iso);
}

// ── Licence ──────────────────────────────────────────────────────────────────

export type ChipTone = "neutral" | "info" | "warn" | "bad";

/** The licence chip's words and colour, as on the store card and the store page. */
export function licenceChip(licence: { state: LicenceState; endsAt?: string }): { label: string; tone: ChipTone } {
  switch (licence.state) {
    case "requested":
      return { label: "Licence requested", tone: "info" };
    case "active": {
      const ends = formatLicenceDay(licence.endsAt);
      return { label: ends ? `Active until ${ends}` : "Active", tone: "info" };
    }
    case "ending_soon":
      return { label: "Ending soon", tone: "warn" };
    case "expired":
      return { label: "Expired", tone: "bad" };
    case "suspended":
      return { label: "Suspended", tone: "bad" };
    case "none":
    default:
      return { label: "No licence yet", tone: "neutral" };
  }
}

export const PLAN_LABELS: Record<string, string> = { standard: "Standard", custom: "Custom" };
export const TERM_LABELS: Record<string, string> = { "1y": "1 year", "5y": "5 years", other: "Something else" };

// ── Products ─────────────────────────────────────────────────────────────────

export type ProductChoice = "storedesk" | "lottery" | "both";

export function productsFor(choice: ProductChoice): Products {
  return { storedesk: choice !== "lottery", lottery: choice !== "storedesk" };
}

/** "StoreDesk", "StoreDesk Lottery" or "StoreDesk and StoreDesk Lottery". */
export function productsLabel(products: Products): string {
  if (products.storedesk && products.lottery) return "StoreDesk and StoreDesk Lottery";
  if (products.lottery) return "StoreDesk Lottery";
  if (products.storedesk) return "StoreDesk";
  return "";
}

export const PC_PRODUCT_LABELS: Record<string, string> = { storedesk: "StoreDesk", lottery: "StoreDesk Lottery" };

export const PHONE_LINK_LABELS: Record<StoreDetail["usage"]["phoneLink"], string> = {
  on: "On",
  off: "Off",
  not_set_up: "Not set up"
};

/** "2 of 3 PCs", or "2 PCs" when the licence sets no number. */
export function pcsSummary(count: number, allowed?: number): string {
  const noun = (allowed ?? count) === 1 ? "PC" : "PCs";
  return allowed != null ? `${count} of ${allowed} ${noun}` : `${count} ${noun}`;
}

export function peopleSummary(count: number): string {
  return count === 1 ? "1 person has access" : `${count} people have access`;
}

export function addressLine(address: Address): string {
  const cityState = [address.city, [address.state, address.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  return [address.line1, cityState].filter(Boolean).join(", ");
}

// ── Places ───────────────────────────────────────────────────────────────────

export const US_STATES: readonly { code: string; name: string }[] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
  ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"],
  ["FL", "Florida"], ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"],
  ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"],
  ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"],
  ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"],
  ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"],
  ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"],
  ["PA", "Pennsylvania"], ["PR", "Puerto Rico"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
  ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"]
].map(([code, name]) => ({ code, name }));

export const US_TIME_ZONES: readonly { id: string; label: string }[] = [
  { id: "America/New_York", label: "Eastern" },
  { id: "America/Chicago", label: "Central" },
  { id: "America/Denver", label: "Mountain" },
  { id: "America/Phoenix", label: "Arizona (no daylight saving)" },
  { id: "America/Los_Angeles", label: "Pacific" },
  { id: "America/Anchorage", label: "Alaska" },
  { id: "Pacific/Honolulu", label: "Hawaii" },
  { id: "America/Puerto_Rico", label: "Atlantic (Puerto Rico)" }
];

/** Browser zones that keep the same clock as one in the list. */
const ZONE_ALIASES: Record<string, string> = {
  "America/Detroit": "America/New_York",
  "America/Kentucky/Louisville": "America/New_York",
  "America/Kentucky/Monticello": "America/New_York",
  "America/Indiana/Indianapolis": "America/New_York",
  "America/Indianapolis": "America/New_York",
  "America/Boise": "America/Denver",
  "America/Juneau": "America/Anchorage",
  "America/Indiana/Knox": "America/Chicago",
  "America/Menominee": "America/Chicago",
  "US/Eastern": "America/New_York",
  "US/Central": "America/Chicago",
  "US/Mountain": "America/Denver",
  "US/Pacific": "America/Los_Angeles",
  "US/Arizona": "America/Phoenix",
  "US/Alaska": "America/Anchorage",
  "US/Hawaii": "Pacific/Honolulu"
};

/** The listed zone for the browser's own zone, or "" when it is not a US one (they choose). */
export function defaultTimeZone(browserZone?: string): string {
  if (!browserZone) return "";
  if (US_TIME_ZONES.some((zone) => zone.id === browserZone)) return browserZone;
  return ZONE_ALIASES[browserZone] ?? "";
}

/** The label for a zone id; an unlisted id is shown as it is. */
export function timeZoneLabel(id: string): string {
  return US_TIME_ZONES.find((zone) => zone.id === id)?.label ?? id;
}

// ── Form rules ───────────────────────────────────────────────────────────────

/** The most stores one account can have (the API answers 409 STORE_LIMIT past it). */
export const STORE_LIMIT = 3;
export const MIN_PASSWORD = 10;
export const NOTE_MAX = 500;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ZIP = /^\d{5}(-\d{4})?$/;

export function emailError(email: string): string | undefined {
  if (!email.trim()) return "Enter your email.";
  if (!EMAIL.test(email.trim())) return "Enter an email like name@example.com.";
  return undefined;
}

/** A plain hint under the password box, and whether it is long enough to send. */
export function passwordHint(password: string): { text: string; ok: boolean } {
  if (password.length === 0) return { text: `At least ${MIN_PASSWORD} characters. A short sentence is easy to remember.`, ok: false };
  if (password.length < MIN_PASSWORD) {
    const more = MIN_PASSWORD - password.length;
    return { text: `${more} more character${more === 1 ? "" : "s"} to go.`, ok: false };
  }
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (password.length >= 16 || (password.length >= 12 && kinds >= 3)) return { text: "Strong password.", ok: true };
  return { text: "Good. Longer is even better.", ok: true };
}

export type StoreFormValues = { name: string; line1: string; city: string; state: string; zip: string; timeZone: string };
export type StoreFormErrors = Partial<Record<keyof StoreFormValues, string>>;

export function validateStoreForm(values: StoreFormValues): StoreFormErrors {
  const errors: StoreFormErrors = {};
  if (!values.name.trim()) errors.name = "Enter the store's name.";
  else if (values.name.trim().length > 100) errors.name = "Keep the name under 100 characters.";
  if (!values.line1.trim()) errors.line1 = "Enter the street address.";
  if (!values.city.trim()) errors.city = "Enter the city.";
  if (!values.state) errors.state = "Choose the state.";
  if (!ZIP.test(values.zip.trim())) errors.zip = "Enter a 5-digit ZIP code.";
  if (!values.timeZone) errors.timeZone = "Choose the store's time zone.";
  return errors;
}

export function storeFormToAddress(values: StoreFormValues): Address {
  return { line1: values.line1.trim(), city: values.city.trim(), state: values.state, zip: values.zip.trim() };
}

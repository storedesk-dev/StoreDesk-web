/**
 * Facts about the product, in one place.
 *
 * Everything here is checked against the code it describes. Plan limits come
 * from `lib/licenses.ts` (license defaults), the session length from `CLIENT_SESSION_TTL_SECONDS`,
 * the setup-key window from `issueSetupKeyEmail`. If one of those changes, this
 * changes with it — marketing copy that drifts from the product is worse than
 * no copy.
 */

export const SITE = {
  name: "StoreDesk",
  email: "developer@storedesk.net",
  supportEmail: "developer@storedesk.net",
  domain: "storedesk.net",
  tagline: "Back-office software for convenience stores and gas stations",
  /** One sentence, used as the meta description and the hero subhead. */
  summary:
    "StoreDesk runs on the PC in your back office, reads prices straight from your Verifone Commander, and keeps working when the internet does not."
} as const;

/**
 * What the product actually does, one line each.
 *
 * The list is the pages that ship, from `shared/pages-registry.ts` — the same registry the desktop,
 * phone and server generate their page keys from. It had drifted to six entries written against the
 * old Node Worker while Fuel Center, Deals, Register Changes, Cost Analysis and Users and Roles had
 * all shipped; a site whose own tagline says "gas stations" was not mentioning fuel anywhere.
 *
 * It is also the `featureList` in the site's structured data (app/layout.tsx), so anything added
 * here has to be something a store can actually open today.
 */
export const CAPABILITIES = {
  /** priceBook — Features/PriceBook, page key `priceBook` */
  priceBook: "Every PLU from the register, searchable, with your vendor costs beside each one",
  /** costAnalysis + vendors — catalog price comparison */
  vendorCosts: "Every supplier's price on the same item, cheapest first",
  /** fuelPrices — page key `fuelPrices`, "Fuel Center" */
  fuel: "Fuel grades and pump prices, on the desktop and on a phone at the island",
  /** deals — page key `deals` */
  deals: "Multi-buy deals from the register, with what each one is really making (changed on the register itself for now)",
  /** priceBook.priceGroups feature flag */
  priceGroups: "Group items and change price and information across the whole group at once",
  /** registerChanges + settings.registerWrites */
  registerChanges: "Change an item's price or details and save it to the register, one item at a time, checked and read back",
  /** transactions + POS reports — Features/PosReports */
  posReports: "Daily, shift and monthly sales pulled from the register, down to single transactions",
  /** Integrations/Google */
  sheets: "Daily sales written to a Google Sheet you own",
  /** mobileScanner + mobilePriceBook */
  scanner: "Scan a barcode on the shop floor and see cost, price and margin",
  /** userManagement — page key `userManagement`, "Users and Roles" */
  roles: "Staff accounts you create, and per-screen control over what each person opens",
} as const;

/** Real limits from the control plane, not aspirational ones. */
export const PLANS = {
  /** A license's default PCs per store. */
  defaultMaxWorkers: 1,
  /** CLIENT_SESSION_TTL_SECONDS — one retail shift. */
  offlineSessionHours: 12
  // Setup keys are reusable and never expire (lib/setup.ts), so there is no key lifetime here.
} as const;

/**
 * What a store can buy. Three packages, one licence per store each. The site names no price. A card is the name, two or three short bullets and a button.
 * `georgia` adds the Georgia Lottery logo line (GeorgiaLotteryBadge); StoreDesk Lottery is coming soon.
 */
export type PackageId = "backoffice" | "backoffice-lottery" | "lottery";
export const PACKAGES: ReadonlyArray<{
  id: PackageId;
  name: string;
  points: readonly string[];
  georgia?: boolean;
  featured: boolean;
}> = [
  {
    id: "backoffice",
    name: "Backoffice",
    points: ["Know your margin on every item", "Change a price and send it to the register", "See today's sales from anywhere"],
    featured: false
  },
  {
    id: "backoffice-lottery",
    name: "Backoffice + Lottery",
    points: ["Everything in Backoffice", "Close lottery shifts by scanner", "Lottery figures next to your sales"],
    featured: true
  },
  {
    id: "lottery",
    name: "Lottery",
    points: ["Close each shift by scanning the rack", "Know what the drawer owes"],
    georgia: true,
    featured: false
  }
];

/**
 * The people and terms behind StoreDesk, for the pages that speak to an owner: the founder block
 * and the phone line. The price fields (priceFrom, monthToMonth, trialDays) are kept for later and
 * render nowhere for now (owner, 2026-11-27). Every field is null until the owner fills it in, and every line
 * that uses one renders only when it is set: never placeholder text.
 */
export const CONTACT: {
  founderName: string | null;
  /** A path under public/, e.g. "/brand/founder.jpg". */
  founderPhoto: string | null;
  town: string | null;
  /** As dialled, e.g. "+1 404 555 0100"; shown as written. */
  phone: string | null;
  hours: string | null;
  helloEmail: string | null;
  /** Dollars per store a month, e.g. 79. */
  priceFrom: number | null;
  monthToMonth: boolean | null;
  trialDays: number | null;
  liveStores: number | null;
  quote: string | null;
  quoteBy: string | null;
} = {
  founderName: null,
  founderPhoto: null,
  town: null,
  phone: null,
  hours: null,
  helloEmail: null,
  priceFrom: null,
  monthToMonth: null,
  trialDays: null,
  liveStores: null,
  quote: null,
  quoteBy: null
};

/** The address a visitor writes to. */
export const CONTACT_EMAIL = CONTACT.helloEmail ?? SITE.email;

/** A `tel:` link for the phone line, or null when there is none. */
export function telHref(phone: string | null = CONTACT.phone) {
  return phone ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;
}

/** Opens the visitor's mail client with the subject pre-filled. */
export function contactMailto(options?: { subject?: string; body?: string }) {
  const params = new URLSearchParams();
  params.set("subject", options?.subject ?? "StoreDesk enquiry");
  if (options?.body) params.set("body", options.body);
  return `mailto:${CONTACT_EMAIL}?${params.toString()}`;
}

/** StoreDesk Lottery is coming soon (owner, 2026-11-27): every Lottery button asks to be told. */
export const LOTTERY_SOON = { label: "Tell me when it's ready", href: contactMailto({ subject: "StoreDesk Lottery: tell me when it's ready" }) } as const;

/** StoreDesk Mobile on Google Play and the App Store: the two ways a store installs the phone app. */
export const PLAY_STORE_ID = "com.storedesk";
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_ID}`;
export const APP_STORE_ID = "6835249805";
export const APP_STORE = `https://apps.apple.com/us/app/storedesk-mobile/id${APP_STORE_ID}`;

/**
 * The header (docs/design/site-redesign-2026-11.md, "Header"): three places an owner choosing
 * software goes. Guide (the user guide, a blue link) and the one emerald button, Get StoreDesk,
 * sit on the right. Get StoreDesk is the install button: it opens Set up StoreDesk (/download).
 * Contact is one step away, on About us and in the footer (ASK_US).
 */
export const NAV = [
  { href: "/product", label: "Backoffice" },
  { href: "/product/lottery", label: "Lottery" },
  { href: "/about", label: "About us" }
] as const;

/** The page-level download button (heroes and closing bands): it opens Set up StoreDesk. */
export const GET_STOREDESK = { href: "/download", label: "Download" } as const;

/** Talking to us: a licence is granted by us, not bought online. On About us and in the footer. */
export const ASK_US = { href: "/about#contact", label: "Ask us" } as const;

/**
 * The customer portal, where an owner signs in to their stores and licences. Set
 * NEXT_PUBLIC_PORTAL_URL to override; otherwise portal.storedesk.net in production and the local
 * portal host in development.
 */
export function portalUrl(env: { NEXT_PUBLIC_PORTAL_URL?: string; NODE_ENV?: string } = process.env) {
  return env.NEXT_PUBLIC_PORTAL_URL || (env.NODE_ENV === "production" ? "https://portal.storedesk.net" : "http://portal.localhost:3000");
}
export const PORTAL_URL = portalUrl();

/** Where a store applies for a licence: make an account in the portal, add the store, apply. */
export const LICENCE_URL = `${PORTAL_URL}/sign-up`;

/** Setup and downloads, for stores that run StoreDesk already. */
export const DOWNLOAD = { href: "/download", label: "Download" } as const;

/** The public pages, in the order a visitor meets them. The 404 page and the footer list them. */
export const SITE_PAGES = [
  { href: "/product", label: "Backoffice", line: "Prices, costs, sales and fuel, on the office PC and your phone" },
  { href: "/product/lottery", label: "Lottery", line: "The ticket rack and the shift close, by scanner" },
  { href: "/about", label: "About us", line: "Who we are, and how to reach us" },
  { href: "/download", label: "Set up StoreDesk", line: "Download, install and connect the register" }
] as const;

/**
 * The user guide, at docs.storedesk.net — a separate site (store-desk-docs), so these are plain
 * links, never next/link. The apps deep-link into the same topics with /t/<topic>, which is the
 * stable address: a topic keeps its link when the page it lives on is renamed or moved.
 */
export const DOCS_BASE = "https://docs.storedesk.net";

export const DOCS = {
  home: DOCS_BASE,
  /** The three sections of the guide. */
  desktop: `${DOCS_BASE}/desktop/`,
  mobile: `${DOCS_BASE}/mobile/`,
  service: `${DOCS_BASE}/service/`,
  /** Topics the marketing pages link straight to; each one is in store-desk-docs/topics/topics.json. */
  topic: (topic: string) => `${DOCS_BASE}/t/${topic}`,
  install: `${DOCS_BASE}/t/flow.install`,
  lottery: `${DOCS_BASE}/t/product.lottery`,
  activate: `${DOCS_BASE}/t/flow.activate`,
  connectRegister: `${DOCS_BASE}/t/flow.connect-register`,
  mobileSetup: `${DOCS_BASE}/t/flow.mobile`,
  troubleshooting: `${DOCS_BASE}/t/service.troubleshooting`,
  updates: `${DOCS_BASE}/t/service.install`,
  releaseNotes: `${DOCS_BASE}/t/release.latest`,
  glossary: `${DOCS_BASE}/t/ref.glossary`,
  /** Register Changes: how a price change reaches the register. */
  registerChanges: `${DOCS_BASE}/t/page.registerChanges`,
  /** Settings › Register writes: off until a role is allowed. */
  registerWrites: `${DOCS_BASE}/t/settings.registerWrites`,
  /** Remote access on the store PC, which the phones need. */
  remoteAccess: `${DOCS_BASE}/t/service.remoteAccess`,
  /** Setting up StoreDesk Lottery on the counter PC. */
  lotterySetup: `${DOCS_BASE}/t/flow.lotterySetup`,
  errors: `${DOCS_BASE}/t/site.errors`
} as const;

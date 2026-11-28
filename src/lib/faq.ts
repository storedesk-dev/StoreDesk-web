import { CONTACT_EMAIL, DOCS_BASE } from "@/lib/site";

/**
 * The questions stores actually ask before they buy, with the answers the product can stand behind.
 *
 * One list, used twice: rendered on the product page, and emitted as `FAQPage` structured data from
 * the same array. Google only shows an FAQ rich result when the question and answer are visible on
 * the page, so the two must not drift — sharing the array is what guarantees that.
 *
 * Every answer here is checked against the code: register writes against Settings › Register writes,
 * the state list against `StateRules.Supported`, the plan limits against the control plane's license
 * defaults. An answer nobody can verify does not belong in a rich result.
 */
export interface FaqEntry {
  question: string;
  /** Plain text: this is what goes into the structured data, so it carries no markup. */
  answer: string;
  /** Where the full answer lives, when there is one. */
  href?: string;
}

export const FAQ: FaqEntry[] = [
  {
    question: "Which registers does StoreDesk work with?",
    answer:
      "Verifone Commander. StoreDesk reads your price book and your sales over the store network using a Commander login you already have. It is not affiliated with Verifone.",
    href: `${DOCS_BASE}/t/flow.connect-register`
  },
  {
    question: "Does StoreDesk change prices on my register?",
    answer:
      "Only for the roles you allow, and only when a person saves. Changes go one item at a time: StoreDesk checks the item first, sends only what changed, and reads it back from the register. Deals and fuel prices are still changed on the register itself. Nothing is ever pushed to a till automatically.",
    href: `${DOCS_BASE}/t/settings.registerWrites`
  },
  {
    question: "Does it keep working when the internet goes down?",
    answer:
      "Yes. The register and the back-office PC talk over your own store network, so the price book, the reports and signing in all keep working with no internet. Phones away from the store, the Google Sheets export and licensing need the line.",
    href: `${DOCS_BASE}/t/dev.sync`
  },
  {
    question: "What if the internet is down for a day?",
    answer:
      "Everything on the store PC keeps working and nothing is lost. Phones away from the store need the internet; they catch up when it's back.",
    href: `${DOCS_BASE}/t/dev.sync`
  },
  {
    question: "Where is my sales data kept?",
    answer:
      "On the back-office PC in your store. Your price book, supplier costs, transactions and sales history never reach StoreDesk. The account we hold covers your stores, each store's licence and which PCs are connected.",
    href: "/privacy"
  },
  {
    question: "What do I need to run it?",
    answer:
      "For the back office: a 64-bit Windows 10 or 11 PC in the back office that can reach your register over the store network, and phones for the shop floor: Android 5.0 or later, or an iPhone.",
    href: "/download"
  },
  {
    question: "Does it handle lottery?",
    answer:
      "Soon. StoreDesk Lottery is coming soon, Georgia Lottery first: its own app on the lottery PC that keeps the instant-ticket rack and closes each shift by scanner.",
    href: "/product/lottery"
  },
  {
    question: "How do staff get the phone app?",
    answer: `From Google Play on Android or the App Store on iPhone, like any other app. Each person signs in with the email and password from their invitation, and you choose which screens each role opens. There is no public sign-up.`,
    href: "/download#mobile"
  },
  {
    question: "How long does setup take?",
    answer: `About an hour at the store, once your licence is granted. Your setup key is in the portal (portal.storedesk.net); we can also email it. Install on the back-office PC, paste the key, then point StoreDesk at your register and let the price book import.`,
    href: `${DOCS_BASE}/t/flow.install`
  },
  {
    question: "What does StoreDesk cost?",
    answer: `Each store has its own licence. Ask us at ${CONTACT_EMAIL} and we'll tell you the price.`,
    href: "/about#contact"
  }
];

/**
 * The four the Backoffice page shows: register changes, offline, a day offline and cost. The rest stay in
 * /llms.txt. Picked by question so a reorder of {@link FAQ} cannot change what the page shows.
 */
const PRODUCT_QUESTIONS = [
  "Does StoreDesk change prices on my register?",
  "Does it keep working when the internet goes down?",
  "What if the internet is down for a day?",
  "What does StoreDesk cost?"
];
export const PRODUCT_FAQ: FaqEntry[] = PRODUCT_QUESTIONS.map((question) => {
  const entry = FAQ.find((e) => e.question === question);
  if (!entry) throw new Error(`FAQ has no entry "${question}"`);
  return entry;
});

/** The `FAQPage` graph node for a page that renders `entries` (all of {@link FAQ} by default). */
export function faqJsonLd(pageUrl: string, entries: readonly FaqEntry[] = FAQ) {
  return {
    "@type": "FAQPage",
    "@id": `${pageUrl}#faq`,
    mainEntity: entries.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: { "@type": "Answer", text: entry.answer }
    }))
  };
}

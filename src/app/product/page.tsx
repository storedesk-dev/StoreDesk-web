import Link from "next/link";
import type React from "react";
import {
  Activity,
  ArrowDownToLine,
  BarChart3,
  CalendarDays,
  FileSpreadsheet,
  Fuel,
  Percent,
  Printer,
  ReceiptText,
  Search,
  Send,
  Tags,
  Truck,
  type LucideIcon
} from "lucide-react";
import { JsonLd, PageFrame, PageHero, Screenshot, Section, primaryButton } from "@/components/PageHero";
import { Packages } from "@/components/Packages";
import { VerifoneBadge } from "@/components/VerifoneBadge";
import { PRODUCT_FAQ, faqJsonLd } from "@/lib/faq";
import { SITE_URL, pageMetadata } from "@/lib/metadata";
import { DOCS, GET_STOREDESK } from "@/lib/site";
import { MarginChecker } from "./MarginChecker";

export const metadata = pageMetadata({
  title: "StoreDesk Backoffice: your price book and sales reports",
  absoluteTitle: true,
  description:
    "Change a price from the PC or phone and the register confirms it; every supplier's cost; today's sales and daily, monthly and fuel reports. For Verifone Commander stores.",
  path: "/product"
});

const PAGE_URL = `${SITE_URL}/product`;

/**
 * Backoffice (the shared hero first), on the two things StoreDesk sells: the price book, then sales reports; then Try it,
 * the packages and the questions. One URL for what used to be the product overview, the Desktop,
 * Mobile and Service pages and /how-it-works; next.config.ts sends each old address to an anchor
 * here, and those anchors (#desktop, #mobile, #where-it-runs, #service) are on the price book.
 */

/**
 * What the price book does. Checked against the apps (2026-11-27): search by name or UPC
 * (ProductsControlPanel) and scanning on the phone; price groups (PriceGroupsPage); Register
 * Changes with read-back, off until turned on; vendor prices and margins (Cost Analysis, the phone's
 * Vendor prices); deals are shown with what they make and are still changed on the register itself;
 * Export to Excel on the price book.
 */
const PRICE_BOOK: Capability[] = [
  { icon: Search, title: "Find any item", line: "Search by name or UPC, or scan the barcode with your phone." },
  { icon: Tags, title: "Change prices", line: "One item or a whole price group, from the PC or the phone." },
  {
    icon: Send,
    title: "Send to the register",
    line: "Changes go to your Commander and are read back to confirm. Off until you turn it on, and confirmed by a person."
  },
  { icon: Truck, title: "Supplier costs", line: "Every vendor's cost for each item, cheapest first." },
  { icon: Percent, title: "Margins", line: "See the margin on each item before you change the price." },
  { icon: FileSpreadsheet, title: "Deals and Excel", line: "See each deal and what it really makes. Export the price book to Excel." }
];

/**
 * What the reports do. Checked against the apps: the dashboard and the phone's today; daily, shift
 * and monthly reports with Print and Export to Excel (PosDailyTab, MonthlyReportsTab); every
 * transaction, searchable, with Print and Excel (TransactionsPage); Analytics; fuel by pump and grade.
 */
const REPORTS: Capability[] = [
  { icon: Activity, title: "Today's sales", line: "As they ring, on the PC and your phone." },
  { icon: CalendarDays, title: "Daily and monthly", line: "Daily, shift and monthly reports from the register." },
  { icon: ReceiptText, title: "Transactions", line: "Every sale, searchable, down to the ticket." },
  { icon: BarChart3, title: "Analytics", line: "Trends by day and hour, and sales by weekday." },
  { icon: Fuel, title: "Fuel", line: "Sales by pump and grade, with today's prices." },
  { icon: Printer, title: "Print and Excel", line: "Print any report, or export it to Excel." }
];

type Capability = { icon: LucideIcon; title: string; line: string };

/** A grid of what a section does (icon, a short bold title, one plain line), beside the real screen. */
function Capabilities({ items, screen, more }: { items: Capability[]; screen: { src: string; alt: string }; more?: React.ReactNode }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-12">
      <div className="min-w-0">
        <ul data-reveal="group" className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {items.map((item, i) => (
            <li key={item.title} data-reveal-item style={{ ["--i" as string]: i }} className="flex gap-3.5">
              <span className="sd-icon-tile !h-10 !w-10">
                <item.icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-[17px] font-bold tracking-[-0.01em]">{item.title}</span>
                <span className="mt-0.5 block text-[15px] leading-snug text-[var(--muted)]">{item.line}</span>
              </span>
            </li>
          ))}
        </ul>
        {more ? <div className="mt-6">{more}</div> : null}
      </div>
      <div data-reveal="right">
        <Screenshot src={screen.src} alt={screen.alt} sizes="(min-width: 1024px) 560px, 92vw" />
      </div>
    </div>
  );
}

export default function ProductPage() {
  return (
    <>
      {/* The FAQ is emitted from the same array the page renders, so the two cannot drift. */}
      <JsonLd data={{ "@context": "https://schema.org", ...faqJsonLd(PAGE_URL, PRODUCT_FAQ) }} />
      <PageFrame>
        <PageHero
          trail={[
            { name: "Home", path: "/" },
            { name: "Backoffice", path: "/product" }
          ]}
          title="Price book and reports."
          lede="On your office PC and your phone."
          actions={
            <>
              <Link href={GET_STOREDESK.href} className={primaryButton}>
                <ArrowDownToLine className="h-4 w-4" aria-hidden />
                {GET_STOREDESK.label}
              </Link>
              <VerifoneBadge />
            </>
          }
          stage="emerald"
          aside={
            <Screenshot
              src="/screenshots/desktop-price-book-20261127.png"
              alt="StoreDesk Desktop products: the price book with departments on the left and each item's UPC, department and price"
              sizes="(min-width: 1024px) 560px, 85vw"
              priority
            />
          }
        >
          <p className="mt-3 text-[16px] font-semibold text-[var(--muted)]">Works with Verifone Commander. Not Gilbarco Passport yet.</p>
        </PageHero>

        {/*
          1. The price book, explained: what it does, each line checked against StoreDesk Desktop and
          Mobile today, beside the real screen. Old links to the app pages and /how-it-works land here.
        */}
        <Section id="price-book" title="Price book" tone="wash">
          <span id="desktop" aria-hidden />
          <span id="mobile" aria-hidden />
          <span id="where-it-runs" aria-hidden />
          <span id="service" aria-hidden />
          <Capabilities
            items={PRICE_BOOK}
            screen={{
              src: "/screenshots/desktop-price-book-20261127.png",
              alt: "StoreDesk Desktop products: the price book with departments on the left and each item's UPC, department and price"
            }}
            more={
              <a href={DOCS.registerChanges} className="sd-more">
                How sending works
              </a>
            }
          />
        </Section>

        {/* 2. Sales reports, explained the same way. */}
        <Section id="reports" title="Sales reports" tone="emerald">
          <span id="transactions" aria-hidden />
          <span id="analytics" aria-hidden />
          <Capabilities
            items={REPORTS}
            screen={{
              src: "/screenshots/desktop-reports-20261127.png",
              alt: "StoreDesk Desktop daily report: full total, sales, inside sales, lottery net, cash expected and fuel by grade"
            }}
          />
        </Section>

        <Section id="margin" title="Try it" tone="wash">
          <MarginChecker />
        </Section>

        <Section id="packages" title="Packages" tone="emerald">
          <Packages />
          <p className="mt-5 text-[15px] text-[var(--muted)]">One licence per store. See all your stores in one place in the portal.</p>
        </Section>

        <Section id="questions" title="Questions" tone="white" width="narrow">
          <dl className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {PRODUCT_FAQ.map((entry) => (
              <div key={entry.question} className="py-5">
                <dt className="text-[19px] font-bold tracking-[-0.01em]">{entry.question}</dt>
                <dd className="mt-2 max-w-[68ch] text-[17px] leading-relaxed text-[var(--muted)]">{entry.answer}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </PageFrame>
    </>
  );
}

import { Bell } from "lucide-react";
import { PageFrame, PageHero, Screenshot, Section, primaryButton } from "@/components/PageHero";
import { GeorgiaLotteryBadge } from "@/components/GeorgiaLotteryBadge";
import { PackLife } from "@/components/PackLife";
import { Packages } from "@/components/Packages";
import { pageMetadata } from "@/lib/metadata";
import { LOTTERY_SOON } from "@/lib/site";

/**
 * StoreDesk Lottery, coming soon: a preview, under the shared hero. The hero asks to be told when it's ready; a pack's
 * life, the shift close, the reports and the two packages that will include it.
 *
 * Every claim is checked against store-desk-lottery and its guide. Not built, so not claimed:
 * emailed reports, the Georgia settlement statement import, lottery screens on the phone, and any
 * lottery cloud.
 */

export const metadata = pageMetadata({
  title: "StoreDesk Lottery (coming soon): know what the drawer owes",
  description:
    "Coming soon: StoreDesk Lottery. Receive packs, put them out and close each shift by scanning the rack. Georgia Lottery first.",
  path: "/product/lottery",
  absoluteTitle: true,
  image: { path: "/product/lottery/opengraph-image", alt: "StoreDesk Lottery: the instant-ticket rack in a demo store" }
});

/** A pack's life, as the guide tells it. */

/** Step 4 uses the app's own heading for those fields: "From the lottery terminal's close" (Close.tsx). */
const CLOSE_STEPS = [
  "Click Close the shift on the Rack.",
  "Scan the ticket showing in each box.",
  "The scans do the counting.",
  "Enter the sales and cashes from the lottery terminal’s close, then close the shift."
];

function StepNumber({ n }: { n: number }) {
  return (
    <span
      className="sd-num flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--emerald)] text-[16px] font-bold text-white"
      aria-hidden
    >
      {n}
    </span>
  );
}

export default function LotteryPage() {
  return (
    <PageFrame>
      <PageHero
        kicker={<span className="rounded-full bg-[var(--amber-tint)] px-3 py-1 text-[14px] font-bold text-[var(--amber-ink-2)]">Coming soon</span>}
        trail={[
          { name: "Home", path: "/" },
          { name: "Lottery", path: "/product/lottery" }
        ]}
        title="Know what the drawer owes."
        lede="Scan the rack. See what sold. No POS needed."
        actions={
          <>
            <a href={LOTTERY_SOON.href} className={primaryButton}>
              <Bell className="h-4 w-4" aria-hidden />
              {LOTTERY_SOON.label}
            </a>
          </>
        }
        stage="blue"
        aside={
          <Screenshot
            src="/screenshots/lottery-rack-20261127.png"
            alt="StoreDesk Lottery rack: 44 of 49 boxes filled, each numbered box with its ticket price, game, pack and tickets left"
            sizes="(min-width: 1024px) 560px, 85vw"
            priority
          />
        }
      >
        <p className="mt-4 text-[16px] font-semibold text-[var(--muted)]">Your lottery PC and a barcode scanner.</p>
        <p className="mt-3 flex items-center gap-2">
          <GeorgiaLotteryBadge soon={false} logoOnly />
          <span className="sr-only">Georgia first</span>
        </p>
        <p className="mt-3 text-[16px] text-[var(--muted)]">When it&rsquo;s ready, it sends each day&rsquo;s lottery total to StoreDesk. Nothing else.</p>
      </PageHero>

      {/* A pack's life: a vertical timeline that shows how it works (PackLife). */}
      <Section id="packs" title="A pack's life" tone="emerald">
        <PackLife />
      </Section>

      <Section id="close" title="Close a shift" tone="wash">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center lg:gap-10">
          <ol className="order-2 space-y-4 lg:order-1">
            {CLOSE_STEPS.map((step, i) => (
              <li key={step} className="flex gap-4">
                <StepNumber n={i + 1} />
                <span className="min-w-0 self-center text-[17px] leading-snug">{step}</span>
              </li>
            ))}
          </ol>
          <Screenshot
            src="/screenshots/lottery-close-20261127.png"
            alt="Closing the shift in StoreDesk Lottery: counted boxes in green, the next box to scan, 5 of 48 counted and the lottery terminal's figures"
            sizes="(min-width: 1024px) 680px, 100vw"
            className="order-1 lg:order-2"
          />
        </div>
      </Section>

      {/* The two real flags the app raises, in its own words: "counts differ" and "needs a look". */}
      <Section id="when-off" title="When something's off" tone="white">
        <div className="grid gap-8 md:grid-cols-2">
          <Screenshot
            src="/screenshots/lottery-reports-20261127.png"
            alt="StoreDesk Lottery reports: each closed shift with its sales and lottery cash, one shift flagged 'counts differ'"
            sizes="(min-width: 768px) 540px, 100vw"
            caption="Typed count and scanned count don't match? The shift is flagged 'counts differ'."
          />
          <Screenshot
            src="/screenshots/lottery-close-20261127.png"
            alt="Closing the shift in StoreDesk Lottery: counted boxes in green and the legend, including 'needs a look'"
            sizes="(min-width: 768px) 540px, 100vw"
            caption="A box you can't scan is marked 'needs a look' before you close."
          />
        </div>
        <p className="mt-6 text-[16px] font-semibold text-[var(--muted)]">Reports: shift, day, and what to order.</p>
      </Section>

      <Section id="packages" title="Packages" tone="emerald">
        <Packages only={["lottery", "backoffice-lottery"]} />
        <p className="mt-5 text-[15px] text-[var(--muted)]">One licence per store. See all your stores in one place in the portal.</p>
      </Section>
    </PageFrame>
  );
}

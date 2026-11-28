import Image from "next/image";
import {
  ArrowUpRight,
  Bot,
  Calculator,
  Check,
  Clock,
  FileText,
  Monitor,
  ReceiptText,
  Sheet,
  Smartphone,
  Ticket,
  Users,
  type LucideIcon
} from "lucide-react";
import { GeorgiaLotteryBadge } from "@/components/GeorgiaLotteryBadge";
import { PageFrame, Section, primaryButton } from "@/components/PageHero";
import { pageMetadata } from "@/lib/metadata";
import { CONTACT, telHref } from "@/lib/site";
import { Composer } from "./ContactClient";

export const metadata = pageMetadata({
  title: "About StoreDesk: the software behind your back office",
  description:
    "StoreDesk is made by True || False, a small software studio. It reads your Verifone Commander directly, keeps the data on your PC, and puts it in the back office and on your phone.",
  path: "/about",
  absoluteTitle: true
});

/**
 * About us: the owner's story, first person (the founder's name and photo only once CONTACT has
 * them), a picture of the pipeline (paper, sheet and invoice in; StoreDesk; PC, phone and lottery
 * counter out), where we're going (plans, labelled as plans), straight answers, and Contact
 * (#contact), which replaced /contact. The contact form is the email composer: it opens the
 * visitor's own mail app, so there is no public endpoint behind it.
 */

const SOURCES: Array<{ icon: LucideIcon; label: string }> = [
  { icon: FileText, label: "Paper report" },
  { icon: Sheet, label: "Google Sheet" },
  { icon: ReceiptText, label: "Invoice" },
  { icon: Ticket, label: "Lottery tracking app" }
];

const DESTINATIONS: Array<{ icon: LucideIcon; label: string }> = [
  { icon: Monitor, label: "Back office" },
  { icon: Smartphone, label: "Your phone" },
  { icon: Ticket, label: "Lottery counter" }
];

/**
 * Where we're going: plans, not features. These are the only lines on the site that mention sales
 * tax or payroll, and only as plans (site-structure.test.ts allows it here and nowhere else).
 */
const PLANS: Array<{ icon: LucideIcon; title: string; line: string; tile: string }> = [
  {
    icon: Bot,
    title: "AI that knows your store",
    line: "Connect StoreDesk to AI assistants through MCP connectors, using your own clean data.",
    tile: "bg-[var(--violet-tint)] text-[var(--violet-ink)]"
  },
  {
    icon: Calculator,
    title: "Sales tax filing",
    line: "Help preparing returns from the numbers you already have.",
    tile: "bg-[var(--amber-tint)] text-[var(--amber-ink-2)]"
  },
  {
    icon: Users,
    title: "Payroll and more",
    line: "The jobs that still eat your Sundays.",
    tile: "bg-[var(--coral-tint)] text-[var(--coral-ink)]"
  }
];
/* End of PLANS. */

/** Plain answers to what an owner asks before they ask it. One line each, true today. */
const WORKS_WITH: Array<{ label: string; line: string }> = [
  { label: "Verifone Commander", line: "Your register, read directly." },
  { label: "A Windows 10 or 11 PC", line: "In your back office, always on." },
  { label: "iPhone and Android", line: "StoreDesk Mobile on your phone." },
  { label: "One licence per store", line: "Each store has its own." }
];
/** Checked against the apps: supplier costs are entered by UPC (Cost Analysis); there is no cost import yet. */
const NOT_YET: Array<{ label: string; line: string; lottery?: boolean }> = [
  { label: "Gilbarco Passport", line: "Not supported yet." },
  { label: "EDI supplier invoices", line: "Costs are entered by UPC for now." },
  { label: "StoreDesk Lottery", line: "Coming soon.", lottery: true }
];

/** One card in the pipeline picture: white, fixed height, dark text, a coloured icon tile. */
function Stop({ icon: Icon, label, after = false, soon = false, order = 0 }: { icon: LucideIcon; label: string; after?: boolean; soon?: boolean; order?: number }) {
  return (
    // The After cards fade in once the connectors have drawn (--i 10+: after about 760ms).
    <li
      data-reveal-item={after ? "" : undefined}
      style={after ? { ["--i" as string]: 10 + order } : undefined}
      className="flex h-14 items-center gap-3 rounded-2xl border border-[var(--line)] bg-white px-3 text-[16px] font-semibold text-[var(--ink)] shadow-[var(--shadow-card)]">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          after ? "bg-[var(--blue-tint)] text-[var(--blue-ink)]" : "bg-[var(--amber-tint)] text-[var(--amber-ink-2)]"
        }`}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 truncate">{label}</span>
      {soon ? (
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-[var(--amber-tint)] px-2 py-0.5 text-[12px] font-bold text-[var(--amber-ink-2)]">Coming soon</span>
          <Image src="/brand/georgia-lottery-transparent.png" alt="Georgia Lottery" width={597} height={371} className="h-6 w-auto" />
        </span>
      ) : null}
    </li>
  );
}

/**
 * The connector between a column of cards (56px tall, 12px apart) and the centre node. Both columns
 * share the taller column's height; the shorter one is centred in it, so the lines stay balanced.
 */
const CARD = 56;
const GAP = 12;
const columnHeight = (n: number) => n * CARD + (n - 1) * GAP;
const centres = (n: number, height: number) => {
  const top = (height - columnHeight(n)) / 2;
  return Array.from({ length: n }, (_, i) => top + i * (CARD + GAP) + CARD / 2);
};

function Connector({ direction, cards, height }: { direction: "in" | "out"; cards: number; height: number }) {
  const mid = height / 2;
  return (
    <svg viewBox={`0 0 56 ${height}`} preserveAspectRatio="none" style={{ height }} className="sd-connector hidden w-14 shrink-0 sm:block" aria-hidden>
      <defs>
        <marker id={`sd-arrow-${direction}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 8 4 0 8z" fill="var(--emerald)" />
        </marker>
      </defs>
      {centres(cards, height).map((y) => (
        <path
          key={y}
          d={direction === "in" ? `M0 ${y} C28 ${y} 28 ${mid} 54 ${mid}` : `M2 ${mid} C28 ${mid} 28 ${y} 54 ${y}`}
          fill="none"
          stroke="var(--emerald)"
          strokeWidth="2"
          pathLength={1}
          vectorEffect="non-scaling-stroke"
          markerEnd={`url(#sd-arrow-${direction})`}
        />
      ))}
    </svg>
  );
}

/** A short down connector, for the stacked layout on a phone. */
function DownConnector() {
  return (
    <svg viewBox="0 0 16 40" className="mx-auto h-10 w-4 sm:hidden" aria-hidden>
      <path d="M8 0 V34" stroke="var(--emerald)" strokeWidth="2" />
      <path d="M2 30 8 38 14 30z" fill="var(--emerald)" />
    </svg>
  );
}

/**
 * Before → after: what the store typed in by hand, StoreDesk in the middle, where the numbers go
 * now. Three balanced columns with real connectors; stacked on a phone.
 */
function Pipeline() {
  const height = columnHeight(Math.max(SOURCES.length, DESTINATIONS.length));
  return (
    <figure className="relative isolate overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--blue-tint)] p-4 sd-card-window sm:p-6" aria-labelledby="pipeline-caption">
      <div className="flex flex-col sm:flex-row sm:items-end sm:gap-0">
        <div className="min-w-0 flex-1">
          <p className="mb-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]">Before</p>
          <ul className="flex flex-col justify-center gap-3 sm:h-[var(--sd-pipe-h)]" style={{ ["--sd-pipe-h" as string]: `${height}px` }}>
            {SOURCES.map((stop) => (
              <Stop key={stop.label} icon={stop.icon} label={stop.label} />
            ))}
          </ul>
        </div>
        <Connector direction="in" cards={SOURCES.length} height={height} />
        <DownConnector />
        <div className="flex shrink-0 items-center justify-center sm:h-[var(--sd-pipe-h)]" style={{ ["--sd-pipe-h" as string]: `${height}px` }}>
          <span className="flex flex-col items-center gap-1.5 rounded-2xl bg-white px-4 py-3 shadow-[0_0_0_6px_rgba(4,120,87,0.12),var(--shadow-lift)]">
            <Image src="/brand/logo-mark.png" alt="" width={64} height={64} className="h-10 w-10" />
            <span className="text-[15px] font-bold text-[var(--ink)]">StoreDesk</span>
          </span>
        </div>
        <DownConnector />
        <Connector direction="out" cards={DESTINATIONS.length} height={height} />
        <div className="min-w-0 flex-1">
          <p className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-[0.06em] text-[var(--ink)]">
            <span className="h-2 w-2 rounded-full bg-[var(--emerald)]" aria-hidden />
            After
          </p>
          <ul className="flex flex-col justify-center gap-3 sm:h-[var(--sd-pipe-h)]" style={{ ["--sd-pipe-h" as string]: `${height}px` }}>
            {DESTINATIONS.map((stop, i) => (
              <Stop key={stop.label} icon={stop.icon} label={stop.label} after soon={stop.label === "Lottery counter"} order={i} />
            ))}
          </ul>
        </div>
      </div>
      <figcaption id="pipeline-caption" className="mt-5 text-center text-[16px] text-[var(--ink)]">
        Before: typed in by hand. After: read straight from the register.
      </figcaption>
    </figure>
  );
}

export default function AboutPage() {
  const tel = telHref();
  return (
    <PageFrame>
      {/*
        The hero, short: the story follows right below, and About has no picture. The same mesh as
        every page's hero (sd-hero-blend), but a compact band sized to its words, centred, no card:
        a soft light glow behind the words keeps them AA over the colour.
      */}
      <section aria-labelledby="about-title" className="sd-hero-blend overflow-hidden">
        <div className="relative mx-auto flex max-w-[1440px] flex-col items-center px-5 pb-12 pt-10 sm:px-8 md:pb-14 md:pt-16 lg:px-12">
          <div className="sd-ink-reset sd-hero-text relative isolate w-full max-w-[760px] text-center before:absolute before:-inset-x-24 before:-inset-y-16 before:-z-10 before:bg-[radial-gradient(closest-side,rgba(255,255,255,0.9),rgba(255,255,255,0.7)_55%,rgba(255,255,255,0))] before:content-['']">
            <h1 id="about-title" className="text-[clamp(2rem,1.4rem+2vw,3rem)] font-bold leading-[1.1] tracking-[-0.01em] [text-wrap:balance]">
              We build the software behind your back office.
            </h1>
            <p className="mx-auto mt-4 max-w-[60ch] text-[17px] text-[var(--muted)] [text-wrap:balance] md:text-[19px]">
              We built StoreDesk to end the retyping: register reports on paper, numbers copied into Google Sheets, costs on invoices.
            </p>
            <div className="mt-7 flex justify-center">
              <a href="#contact" className={primaryButton}>
                Contact us
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* The story, with the pipeline drawn beside it. */}
      <Section id="story" title="Why we built it" tone="wash">
        <div className="grid gap-10">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-12">
            {/*
              The studio's animated lockup (the one on trueorfalse.dev; pure SVG and CSS, no script): the mark forms,
              then "True || False" types in. Beside the story; above it on a phone. Reduced motion gets the still lockup.
            */}
            <a
              href="https://trueorfalse.dev"
              target="_blank"
              rel="noopener"
              className="sd-glass-panel group order-first mx-auto block w-full max-w-[260px] rounded-3xl p-2 transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_44px_-20px_rgba(2,20,40,0.4)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--emerald)] lg:order-last lg:max-w-[420px] lg:p-3"
            >
              {/* The SVG is a 16:9 stage with the lockup in its middle: crop to the lockup; multiply drops its paper tone into the glass. */}
              <picture className="flex aspect-[3/1] items-center justify-center overflow-hidden rounded-2xl">
                <source media="(prefers-reduced-motion: reduce)" srcSet="/brand/trueorfalse/logo-horizontal-light.svg" />
                <img
                  src="/brand/trueorfalse/lockup-reveal.svg"
                  alt="True || False"
                  width={1280}
                  height={720}
                  className="h-auto w-[140%] max-w-none shrink-0 mix-blend-multiply motion-reduce:w-[82%]"
                />
              </picture>
              <span className="mt-2 flex items-center justify-center gap-1 text-[14px] font-semibold text-[var(--blue-ink)] group-hover:underline">
                trueorfalse.dev <ArrowUpRight className="h-4 w-4" aria-hidden />
                <span className="sr-only"> (opens in a new tab)</span>
              </span>
            </a>
            <div className="max-w-[64ch] space-y-4 text-[18px] leading-[1.65]">
              {/* The founder, only once the owner has filled CONTACT in: never a placeholder. */}
              {CONTACT.founderName ? (
                <div className="flex items-center gap-4">
                  {CONTACT.founderPhoto ? (
                    <Image src={CONTACT.founderPhoto} alt={CONTACT.founderName} width={72} height={72} className="h-16 w-16 rounded-full object-cover" />
                  ) : null}
                  <p className="text-[17px] font-semibold">
                    {CONTACT.founderName}
                    {CONTACT.town ? `, ${CONTACT.town}, Georgia` : ""}
                  </p>
                </div>
              ) : null}
              <div data-reveal-item style={{ ["--i" as string]: 1 }} className="flex items-start gap-4">
                {/* The True || False mark (brand kit: at least 16px, 2× stem clear space). */}
                <Image src="/brand/trueorfalse/mark-loop.svg" alt="" width={152} height={112} unoptimized className="-ml-1.5 mt-1 h-9 w-auto shrink-0" />
                <p>
                  I&rsquo;m a software engineer. A few friends and I started True || False to fix a problem we kept seeing in stores: the
                  numbers never moved on their own.
                </p>
              </div>
              <p data-reveal-item style={{ ["--i" as string]: 2 }}>
                Sales came off the register on paper. Someone typed them into a Google Sheet. Supplier costs sat on invoices. By the time
                anyone saw a margin, the week was gone, and the copy was already wrong somewhere.
              </p>
              <p data-reveal-item style={{ ["--i" as string]: 3 }}>
                So we built a pipeline instead. StoreDesk reads your register directly, keeps the data on your PC, and puts it in the apps
                you use: the back office, your phone and the lottery counter. No retyping. No printouts.
              </p>
              {CONTACT.phone && tel ? (
                <a href={tel} className="sd-more text-[17px]">
                  Talk to a person: {CONTACT.phone}
                  {CONTACT.hours ? <span className="font-normal text-[var(--muted)]">({CONTACT.hours})</span> : null}
                </a>
              ) : null}
            </div>
          </div>

          <div className="mx-auto w-full max-w-4xl">
            <Pipeline />
          </div>
        </div>
      </Section>

      {/* Where we're going: plans, labelled as plans. */}
      <Section id="next" title="Where we're going" tone="emerald">
        <ul className="grid gap-4 md:grid-cols-3">
          {PLANS.map((plan, i) => (
            <li key={plan.title} data-reveal-item style={{ ["--i" as string]: i }} className="sd-glass sd-hover-lift rounded-[24px] p-5 md:p-6">
              <div className="flex items-center justify-between gap-3">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${plan.tile}`}>
                  <plan.icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="rounded-full border border-[var(--line-strong)] bg-white px-2.5 py-0.5 text-[12px] font-bold text-[var(--muted)]">Plan</span>
              </div>
              <h3 className="mt-4 text-[19px] font-bold tracking-[-0.01em]">{plan.title}</h3>
              <p className="mt-1 text-[16px] text-[var(--muted)]">{plan.line}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-[15px] font-semibold text-[var(--muted)]">Plans, not promises. We&rsquo;ll say when each one is ready.</p>
      </Section>

      <Section id="not-yet" title="Straight answers" tone="emerald">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-[24px] border border-[#e5e7eb] border-t-[3px] border-t-[var(--emerald)] bg-white p-5 shadow-[var(--shadow-raised)] md:p-6">
            <h3 className="text-[19px] font-bold">Works with</h3>
            <ul className="mt-4 space-y-4">
              {WORKS_WITH.map((item, i) => (
                <li key={item.label} data-reveal-item style={{ ["--i" as string]: i + 1 }} className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--emerald-tint)] text-[var(--emerald-ink)]">
                    <Check className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[16px] font-bold">{item.label}</span>
                    <span className="block text-[15px] text-[var(--muted)]">{item.line}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[24px] border border-[#e5e7eb] border-t-[3px] border-t-[#9ca3af] bg-white p-5 shadow-[var(--shadow-raised)] md:p-6">
            <h3 className="text-[19px] font-bold">Not yet</h3>
            <ul className="mt-4 space-y-4">
              {NOT_YET.map((item, i) => (
                <li key={item.label} data-reveal-item style={{ ["--i" as string]: i + 2 }} className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--wash)] text-[var(--muted)]">
                    <Clock className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[16px] font-bold">{item.label}</span>
                    <span className="block text-[15px] text-[var(--muted)]">{item.line}</span>
                    {item.lottery ? (
                      <span className="mt-2 flex items-center gap-2">
                        <GeorgiaLotteryBadge soon={false} logoOnly />
                        <span className="sr-only">Georgia first</span>
                      </span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {/* Contact: the composer carries its own heading, full container width. */}
      <section id="contact" aria-labelledby="contact-heading" className="sd-band-white">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6 md:py-14">
          <Composer />
        </div>
      </section>
    </PageFrame>
  );
}

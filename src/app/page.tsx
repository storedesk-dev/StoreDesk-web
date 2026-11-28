import Link from "next/link";
import { ArrowRight, KeyRound } from "lucide-react";
import { CardCarousel } from "@/components/CardCarousel";
import { MobileActions } from "@/components/DeviceActions";
import { PriceSentCard } from "@/components/FloatCards";
import { PageCarousel } from "@/components/PageCarousel";
import { PlatformPill } from "@/components/PlatformPill";
import { WorksWithRow } from "@/components/MarketingBands";
import { PageFrame, PhoneShot, Screenshot, primaryButton } from "@/components/PageHero";
import { SignatureCard } from "@/components/SignatureCard";
import { SlashHero } from "@/components/SlashHero";
import { StackCards } from "@/components/StackCards";
import { WindowsButton } from "@/components/StoreBadges";
import { pageMetadata } from "@/lib/metadata";
import { LICENCE_URL, SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: "StoreDesk: your price book and sales, in one place",
  description: SITE.summary,
  path: "/",
  absoluteTitle: true
});

/**
 * Home, on the two things StoreDesk sells: the price book (change a price from the PC or phone,
 * the register confirms it; every supplier's cost and your margin) and sales reports (today's
 * sales, daily and monthly reports, fuel). StoreDesk Lottery is coming soon.
 * Everything else is detail for the Backoffice page.
 *
 * Order: the hero (the mark's S behind it, with what it works with), Backoffice (four cards and StoreDesk Lottery, coming
 * soon, as the last slide of the carousel) and Get the apps.
 */

const PHONE_DASHBOARD = {
  src: "/screenshots/phone-dashboard-20261127.png",
  alt: "StoreDesk Mobile dashboard for Corner Market: today's full total, sales by type, the inside total, yesterday and the week's sales trend"
};

/** The two app cards: side by side from md, stacking on a phone. */
const DESKTOP_CARD = (
  <SignatureCard
    title="Desktop"
    line="Works with your Verifone Commander back office."
    tint="violet"
    screen={{ kind: "desktop", src: "/screenshots/desktop-price-book-20261127.png", alt: "StoreDesk Desktop products: the price book", focus: "top left" }}
    action={<WindowsButton href="/download#desktop" label="Set up StoreDesk Desktop" size="full" />}
  />
);
const MOBILE_CARD = (
  <SignatureCard
    title="Mobile"
    tint="amber"
    screen={{ kind: "phone", src: "/screenshots/phone-reports-20261127.png", alt: "StoreDesk Mobile day report: today's full total and sales by type" }}
    extra={<PlatformPill />}
    action={<MobileActions />}
  />
);

export default function HomePage() {
  return (
    <PageFrame>
      {/*
        1. Hero, on the deep brand gradient (it slides under the frosted header). Compact: top padding,
        the content, bottom padding; no full-screen height. Words left, a frosted stage right.
      */}
      <SlashHero
        title="Your price book and sales."
        line="For Verifone Commander stores, on your PC and phone."
        actions={
          <>
            <a href={LICENCE_URL} className={primaryButton}>
              <KeyRound className="h-4 w-4" aria-hidden />
              Apply for a licence
            </a>
            <Link href="/product" className="sd-btn-ghost">
              See it work
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </>
        }
        aside={
          <div className="relative">
            <div className="pr-[20%]">
              <Screenshot
                src="/screenshots/desktop-price-book-20261127.png"
                alt="StoreDesk Desktop products: the price book with departments on the left and each item's UPC, department and price"
                sizes="(min-width: 1024px) 720px, 90vw"
                priority
              />
            </div>
            <div className="sd-hero-phone absolute -bottom-4 right-0 w-[26%] max-w-[190px]">
              <PhoneShot src={PHONE_DASHBOARD.src} alt={PHONE_DASHBOARD.alt} sizes="190px" compact priority />
            </div>
            <PriceSentCard className="sd-hero-card absolute -left-3 bottom-8 hidden sm:block" />
          </div>
        }
      >
        <WorksWithRow className="mt-5" />
      </SlashHero>

      {/*
        2. Backoffice, one section: a carousel of the pages (Products, Reports, Transactions, Analytics),
        each the full screen, and StoreDesk Lottery as the last slide, marked Coming soon.
      */}
      <section aria-labelledby="backoffice-heading" className="sd-band-mesh sd-band-pattern border-b border-[var(--line)]">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6 md:py-14">
          <h2 id="backoffice-heading" data-reveal className="sd-h2">
            Backoffice
          </h2>
          <div data-reveal="scale" className="mt-7 md:mt-9">
            <PageCarousel />
          </div>
        </div>
      </section>

      {/* 3. Get the apps: one section, the end of the page. Desktop (the white Windows button) and Mobile (the store badges). */}
      <section aria-labelledby="apps-heading" className="sd-band-soft sd-band-pattern border-b border-[var(--line)]">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6 md:py-14">
          <h2 id="apps-heading" data-reveal className="sd-h2">
            Get the apps
          </h2>
          {/* On a phone the two cards stack as you scroll (StackCards); from md they sit side by side. */}
          <div className="mt-7 md:hidden">
            <StackCards
              label="StoreDesk Desktop and Mobile"
              gap="gap-[18svh]"
              cardClassName="rounded-[24px] bg-white shadow-[0_24px_60px_-28px_rgba(2,20,40,0.45)]"
            >
              {DESKTOP_CARD}
              {MOBILE_CARD}
            </StackCards>
          </div>
          <div data-reveal="group" className="mt-9 hidden md:block">
            <CardCarousel label="StoreDesk Desktop and Mobile" columns={2}>
              {DESKTOP_CARD}
              {MOBILE_CARD}
            </CardCarousel>
          </div>
        </div>
      </section>

    </PageFrame>
  );
}

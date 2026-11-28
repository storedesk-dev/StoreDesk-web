import {
  ArrowDownToLine,
  ArrowRight,
  KeyRound,
  Monitor,
  MousePointerClick,
  Plug,
  Smartphone,
  Store,
  type LucideIcon
} from "lucide-react";
import { PageFrame, PhoneShot, Screenshot, Section, textLink } from "@/components/PageHero";
import { DesktopAction, LotteryAction, MobileActions } from "@/components/DeviceActions";
import { CardCarousel } from "@/components/CardCarousel";
import { GeorgiaLotteryBadge } from "@/components/GeorgiaLotteryBadge";
import { PlatformPill } from "@/components/PlatformPill";
import { SignatureCard } from "@/components/SignatureCard";
import { SlashHero } from "@/components/SlashHero";
import { pageMetadata } from "@/lib/metadata";
import { fetchLatestRelease, formatSize } from "@/lib/release";
import { DOCS, LICENCE_URL, LOTTERY_SOON, PORTAL_URL, contactMailto } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Set up StoreDesk: download, install and connect the register",
  description:
    "Download StoreDesk for the back-office PC, and get StoreDesk Mobile for Android and iPhone. About an hour, with your setup key.",
  path: "/download",
  absoluteTitle: true
});

/** Re-read hourly, with the release itself (lib/release.ts caches the fetch for an hour). */
export const revalidate = 3600;

/**
 * Set up StoreDesk, as a journey (the shared hero first): the three downloads, what you need, the five steps and
 * the price. The Windows file, its size and version come from the release the downloads site
 * serves, read on the server; the page names no version of its own. Dialogs and troubleshooting
 * live in the guide, not here.
 */

const NEED: Array<{ icon: LucideIcon; line: string; tile: string }> = [
  { icon: KeyRound, line: "A licence and setup key, from the portal", tile: "bg-[var(--amber-tint)] text-[var(--amber-ink-2)]" },
  { icon: Monitor, line: "Windows 10 or 11 PC, always on", tile: "bg-[var(--violet-tint)] text-[var(--violet-ink)]" },
  { icon: Store, line: "Register address, user, password", tile: "bg-[var(--coral-tint)] text-[var(--coral-ink)]" }
];

const STEPS: Array<{ icon: LucideIcon; title: string; line: string; guide?: boolean }> = [
  { icon: ArrowDownToLine, title: "Download", line: "On the back-office PC." },
  { icon: MousePointerClick, title: "Install", line: "Yes, Next, then Finish.", guide: true },
  { icon: KeyRound, title: "Enter the setup key", line: "Then sign in." },
  { icon: Plug, title: "Connect the register", line: "Address, user and password." },
  { icon: Smartphone, title: "Add phones", line: "Each person gets the app and signs in." }
];


export default async function DownloadPage() {
  const release = await fetchLatestRelease();
  const file = release?.windows ?? null;

  return (
    <PageFrame>
      {/* Hero: the three downloads, side by side (stacked on a phone). #download is this section. */}
      {/* Hero: words left, the product right. #download is this hero; the three downloads follow it. */}
      <SlashHero
        id="download"
        title="Set up StoreDesk"
        line="About an hour, with your setup key."
        actions={
          <a href="#need" className="sd-btn">
            Start
          </a>
        }
        aside={
          <div className="relative pb-6 pr-[16%]">
            <Screenshot
              src="/screenshots/desktop-price-book-20261127.png"
              alt="StoreDesk Desktop products: the price book with departments on the left and each item's UPC, department and price"
              sizes="(min-width: 1024px) 620px, 90vw"
              priority
            />
            <div className="absolute bottom-0 right-0 w-[24%] max-w-[170px]">
              <PhoneShot
                src="/screenshots/phone-dashboard-20261127.png"
                alt="StoreDesk Mobile dashboard for Corner Market: today's full total and sales by type"
                sizes="170px"
                compact
                priority
              />
            </div>
          </div>
        }
      />

      {/* The three downloads. */}
      <section aria-label="The downloads" className="sd-band-soft">
        <div className="mx-auto max-w-6xl px-5 pb-10 sm:px-6 md:pb-14">
            <CardCarousel label="StoreDesk Desktop, Mobile and Lottery" columns={3}>
            <SignatureCard
              id="desktop"
              title="Desktop"
              line="Works with your Verifone Commander back office."
              tint="violet"
              screen={{ kind: "desktop", src: "/screenshots/desktop-price-book-20261127.png", alt: "StoreDesk Desktop products: the price book", focus: "top left" }}
              extra={
                <p className="sd-num text-[14px] text-[var(--muted)]">
                  {["Windows 10 or 11", release ? `Version ${release.version}` : null, file ? formatSize(file.size) : null].filter(Boolean).join(" · ")}
                </p>
              }
              action={
                file?.url ? (
                  <DesktopAction href={file.url} phoneHref="#need" />
                ) : (
                  // The downloads site could not be read: never a button that goes nowhere.
                  <a href={contactMailto({ subject: "StoreDesk download" })} className="sd-btn-ghost w-full">
                    Ask us for the installer
                  </a>
                )
              }
            />
            <SignatureCard
              id="mobile"
              title="Mobile"
              tint="amber"
              screen={{ kind: "phone", src: "/screenshots/phone-reports-20261127.png", alt: "StoreDesk Mobile day report: today's full total and sales by type" }}
              extra={
                <>
                  {/* #staff was the old staff section; the anchor stays so old links land on the Mobile tile. */}
                  <span id="staff" aria-hidden />
                  <PlatformPill />
                </>
              }
              action={<MobileActions />}
            />
            <SignatureCard
              id="lottery"
              title="Lottery"
              line="For the lottery counter PC."
              chip="Coming soon"
              muted
              tint="coral"
              screen={{ kind: "desktop", src: "/screenshots/lottery-rack-20261127.png", alt: "StoreDesk Lottery rack: numbered boxes by ticket price", focus: "top left" }}
              extra={
                <>
                  {/* #lottery-only is the old address of the lottery setup. */}
                  <span id="lottery-only" aria-hidden />
                  <p className="flex items-center gap-2">
                    <GeorgiaLotteryBadge soon={false} logoOnly />
                    <span className="sr-only">Georgia first</span>
                  </p>
                </>
              }
              action={<LotteryAction href={LOTTERY_SOON.href} label={LOTTERY_SOON.label} />}
            />
          </CardCarousel>
        </div>
      </section>

      {/* What you need: three icon chips. #before is the old address of this section. */}
      <Section id="need" title="What you need" tone="white">
        <span id="before" aria-hidden />
        <ul className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {NEED.map((item) => (
            <li key={item.line} className="flex items-center gap-3 rounded-full border border-[var(--line)] bg-white py-2 pl-2 pr-5">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${item.tile}`}>
                <item.icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="text-[16px] font-semibold">{item.line}</span>
            </li>
          ))}
        </ul>
        {/* The licence path: the portal, then the setup key waits there once the licence is granted. */}
        <div className="sd-glass mt-6 flex flex-col gap-4 rounded-[24px] p-5 md:flex-row md:items-center md:justify-between md:p-6">
          <p className="max-w-[60ch] text-[16px] font-semibold">
            Create an account in the portal, add your store and apply for a licence. Once we grant it, your setup key is in the portal.
          </p>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <a href={LICENCE_URL} className="sd-btn">
              <KeyRound className="h-4 w-4" aria-hidden />
              Apply for a licence
            </a>
            <a href={PORTAL_URL} className="sd-more">
              Already have an account? Sign in
            </a>
          </div>
        </div>
      </Section>

      {/* The five steps: across on wide screens, down on a phone, each with its icon. */}
      <Section id="setup" title="Five steps" tone="emerald">
        <ol className="relative grid gap-6 lg:grid-cols-5 lg:gap-4">
          <span aria-hidden className="absolute left-6 top-6 hidden h-[2px] w-[calc(100%-3rem)] bg-[var(--emerald)]/25 lg:block" />
          <span aria-hidden className="absolute bottom-6 left-6 top-6 w-[2px] bg-[var(--emerald)]/25 lg:hidden" />
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative flex gap-4 lg:flex-col lg:gap-3">
              <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[var(--emerald-ink)] shadow-[var(--shadow-card)] ring-4 ring-[var(--emerald-tint)]">
                <step.icon className="h-5 w-5" aria-hidden />
                <span className="sd-num absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--emerald)] text-[11px] font-bold text-white">
                  {index + 1}
                </span>
              </span>
              <span className="min-w-0 pt-1 lg:pt-0">
                <span className="block text-[18px] font-extrabold tracking-[-0.01em]">{step.title}</span>
                <span className="mt-0.5 block text-[15px] text-[var(--muted)]">{step.line}</span>
                {step.guide ? (
                  <a href={DOCS.install} className="mt-1 inline-flex min-h-11 items-center text-[14px] font-semibold text-[var(--blue-ink)] hover:underline">
                    Windows may ask before it runs. See the install guide.
                  </a>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
          <p className="text-[16px] font-semibold">Updates install overnight.</p>
          <a href={DOCS.install} className={textLink}>
            Full guide
            <ArrowRight className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </Section>

    </PageFrame>
  );
}

"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { BarChart3, Bell, ChevronLeft, ChevronRight, FileText, ReceiptText, Tag, Ticket, type LucideIcon } from "lucide-react";
import { PillScroller } from "@/components/PillScroller";
import { LOTTERY_SOON } from "@/lib/site";

/**
 * Home's Backoffice carousel: one slide per page of StoreDesk Desktop, each the FULL screen in the
 * app window (uncropped), with the phone overlapping its corner where there is one, and the words on
 * the left (icon, name and one line; no link, the screen says it). Pills above choose the slide (the chosen one emerald); arrows, swipe and the arrow keys
 * move between them. Nothing advances on its own.
 *
 * On a phone (below md) the slides are a swipeable snap track instead: each the phone screen for that
 * page, large and centred in a phone frame (Transactions uses the dashboard; Lottery the rack, cropped),
 * the icon inline with the title and one line under it, and dots under the track. The pills scroll
 * sideways (PillScroller) and follow the slide; a pill or a dot scrolls the track to its slide.
 *
 * A tab set (role="tablist" / "tabpanel") inside a region marked as a carousel, with a polite live
 * region that names the slide when it changes.
 */

type Slide = {
  id: string;
  name: string;
  line: string;
  icon: LucideIcon;
  /** A brand icon instead of the line icon (StoreDesk Lottery). */
  brand?: string;
  desktop: { src: string; alt: string };
  phone?: { src: string; alt: string };
  /** The screen the phone track shows, where the slide has no phone screen of its own. */
  small?: { src: string; alt: string; kind: "phone" | "crop" };
  soon?: boolean;
};

const SLIDES: Slide[] = [
  {
    id: "products",
    name: "Products",
    line: "Change a price from the PC or phone. The register confirms it.",
    icon: Tag,
    desktop: { src: "/screenshots/desktop-price-book-20261127.png", alt: "StoreDesk Desktop products: the price book with departments on the left and each item's UPC, department and price" },
    phone: { src: "/screenshots/phone-products-20261127.png", alt: "StoreDesk Mobile products: the price book with each item's price" },
  },
  {
    id: "reports",
    name: "Reports",
    line: "Today's sales as they ring. Daily and monthly.",
    icon: FileText,
    desktop: { src: "/screenshots/desktop-reports-20261127.png", alt: "StoreDesk Desktop daily report: full total, sales, inside sales, lottery net, cash expected and fuel by grade" },
    phone: { src: "/screenshots/phone-reports-20261127.png", alt: "StoreDesk Mobile day report: today's full total and sales by type" },
  },
  {
    id: "transactions",
    name: "Transactions",
    line: "Every sale, searchable.",
    icon: ReceiptText,
    desktop: { src: "/screenshots/desktop-transactions-20261127.png", alt: "StoreDesk Desktop transactions: today's tickets with time, register, items and payment, and one ticket open" },
    small: { kind: "phone", src: "/screenshots/phone-dashboard-20261127.png", alt: "StoreDesk Mobile dashboard: today's full total, sales by type and the week's sales trend" }
  },
  {
    id: "analytics",
    name: "Analytics",
    line: "Trends by day and hour.",
    icon: BarChart3,
    desktop: { src: "/screenshots/desktop-analytics-20261127.png", alt: "StoreDesk Desktop analytics: the full total for the period, the sales trend by day, and sales by weekday" },
    phone: { src: "/screenshots/phone-analytics-20261127.png", alt: "StoreDesk Mobile analytics: sales by type for the last seven days and the sales trend" },
  },
  {
    id: "lottery",
    name: "Lottery",
    line: "Close the lottery shift by scanning the rack.",
    icon: Ticket,
    brand: "/brand/lottery/lottery-mark.png",
    desktop: { src: "/screenshots/lottery-rack-20261127.png", alt: "StoreDesk Lottery rack, a preview: numbered boxes by ticket price, each with its game and tickets left" },
    small: { kind: "crop", src: "/screenshots/lottery-rack-20261127.png", alt: "StoreDesk Lottery rack, a preview: numbered boxes by ticket price, each with its game and tickets left" },
    soon: true
  }
];

export function PageCarousel() {
  const [active, setActive] = useState(0);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const swipeStart = useRef<number | null>(null);
  const phoneTrack = useRef<HTMLDivElement>(null);
  const slide = SLIDES[active];
  const last = SLIDES.length - 1;

  /** Scroll the phone track to a slide (when it is the one on screen). */
  function showOnPhone(index: number) {
    const el = phoneTrack.current;
    if (!el || el.offsetParent === null) return;
    const card = el.children[index] as HTMLElement | undefined;
    if (!card) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: card.offsetLeft - el.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" });
  }

  function go(index: number, focus = false) {
    const next = (index + SLIDES.length) % SLIDES.length;
    setActive(next);
    showOnPhone(next);
    if (focus) tabs.current[next]?.focus();
  }

  // On a phone, the slide in the middle of the track is the chosen one (swipe moves the pills).
  useEffect(() => {
    const el = phoneTrack.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const mid = el.scrollLeft + el.clientWidth / 2;
        let best = 0;
        [...el.children].forEach((child, i) => {
          const c = child as HTMLElement;
          const best0 = el.children[best] as HTMLElement;
          const d = Math.abs(c.offsetLeft - el.offsetLeft + c.offsetWidth / 2 - mid);
          if (d < Math.abs(best0.offsetLeft - el.offsetLeft + best0.offsetWidth / 2 - mid)) best = i;
        });
        setActive(best);
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const to =
      event.key === "ArrowRight" ? active + 1 : event.key === "ArrowLeft" ? active - 1 : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (to == null) return;
    event.preventDefault();
    go(to, true);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") swipeStart.current = event.clientX;
  }
  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (swipeStart.current == null) return;
    const dx = event.clientX - swipeStart.current;
    swipeStart.current = null;
    if (Math.abs(dx) > 50) go(active + (dx < 0 ? 1 : -1));
  }

  return (
    <section aria-roledescription="carousel" aria-label="The pages of StoreDesk Desktop">
      {/* The pills: one per page, the chosen one blue. They scroll sideways where they don't fit. */}
      {/* Phones: the pills scroll sideways. Wide screens: one full-width bar, arrows at its two ends. */}
      <div className="md:flex md:items-center md:gap-1.5 md:rounded-full md:border md:border-[var(--line)] md:bg-white/80 md:p-1.5 md:shadow-[var(--shadow-raised)] md:backdrop-blur-md">
      <button type="button" onClick={() => go(active - 1)} aria-label="Previous page" className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)] transition-colors hover:bg-[var(--blue-tint)] md:flex">
        <ChevronLeft className="h-5 w-5" aria-hidden />
      </button>
      <PillScroller active={active} className="md:min-w-0 md:flex-1">
        <div role="tablist" aria-label="Pages" onKeyDown={onKeyDown} className="flex w-max gap-1.5 rounded-full border border-[var(--line)] bg-white/80 p-1.5 md:w-full md:border-0 md:bg-transparent md:p-0">
          {SLIDES.map((item, index) => {
            const on = index === active;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  tabs.current[index] = el;
                }}
                id={`page-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`page-panel-${item.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => go(index)}
                className={`inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[15px] md:flex-1 font-semibold transition-colors ${
                  on ? "bg-[#1a63f4] text-white" : "text-[var(--ink)] hover:bg-[var(--blue-tint)]"
                }`}
              >
                {item.name}
              </button>
            );
          })}
        </div>
      </PillScroller>
      <button type="button" onClick={() => go(active + 1)} aria-label="Next page" className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink)] transition-colors hover:bg-[var(--blue-tint)] md:flex">
        <ChevronRight className="h-5 w-5" aria-hidden />
      </button>
      </div>

      {/* Phones: the slides as a swipeable track of phone screens, with dots. */}
      <div className="md:hidden">
        <div
          ref={phoneTrack}
          className="-mx-5 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {SLIDES.map((item, index) => {
            const screen = item.phone ? { ...item.phone, kind: "phone" as const } : item.small;
            return (
              <article
                key={item.id}
                aria-roledescription="slide"
                aria-label={`${item.name}, ${index + 1} of ${SLIDES.length}`}
                className="sd-glass w-[88%] shrink-0 snap-center overflow-hidden rounded-[24px] p-4"
              >
                {/* The screen: the phone in its frame, about 70% of the card, cropped at the bottom. */}
                <div className="relative mx-auto h-[300px] overflow-hidden rounded-[18px] bg-[var(--blue-tint)] sd-card-window">
                  {screen?.kind === "phone" ? (
                    <div className="absolute left-1/2 top-4 w-[70%] -translate-x-1/2 overflow-hidden rounded-t-[26px] border-[6px] border-b-0 border-[#17202a] bg-[#17202a] shadow-[var(--shadow-shot)]">
                      <Image src={screen.src} alt={screen.alt} width={780} height={1688} sizes="240px" className="h-auto w-full rounded-t-[20px]" />
                    </div>
                  ) : screen ? (
                    <Image src={screen.src} alt={screen.alt} fill sizes="90vw" className="object-cover object-left-top" />
                  ) : null}
                </div>
                <div className="mt-3 flex items-center gap-2.5">
                  {item.brand ? (
                    <Image src={item.brand} alt="" width={128} height={128} className="h-8 w-8 shrink-0" />
                  ) : (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--blue-tint)] text-[var(--blue-ink)]">
                      <item.icon className="h-4 w-4" aria-hidden />
                    </span>
                  )}
                  <h3 className="text-[22px] font-bold leading-tight tracking-[-0.01em]">{item.name}</h3>
                  {item.soon ? <span className="rounded-full bg-[var(--amber-tint)] px-2 py-0.5 text-[12px] font-bold text-[var(--amber-ink-2)]">Coming soon</span> : null}
                </div>
                <p className="mt-1.5 text-[16px] leading-snug text-[var(--muted)]">{item.line}</p>
                {item.soon ? (
                  <a href={LOTTERY_SOON.href} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--violet-ink)] px-4 text-[15px] font-bold text-white">
                    <Bell className="h-4 w-4" aria-hidden />
                    {LOTTERY_SOON.label}
                  </a>
                ) : null}
              </article>
            );
          })}
        </div>
        {/* Dots, one per slide (each a 44px target); small arrows beside them from 400px. */}
        <div className="mt-3 flex items-center justify-center gap-1">
          <button type="button" onClick={() => go(active - 1)} aria-label="Previous page" className="hidden h-9 w-9 items-center justify-center rounded-full border border-[var(--line-strong)] bg-white min-[400px]:flex">
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          {SLIDES.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => go(index)}
              aria-label={`Show ${item.name}`}
              aria-current={index === active ? "true" : undefined}
              className="flex h-11 w-7 items-center justify-center"
            >
              <span
                className={`h-2 w-5 rounded-full transition-[transform,background-color] duration-200 ${index === active ? "scale-x-100 bg-[#1a63f4]" : "scale-x-[0.4] bg-[var(--line-strong)]"}`}
              />
            </button>
          ))}
          <button type="button" onClick={() => go(active + 1)} aria-label="Next page" className="hidden h-9 w-9 items-center justify-center rounded-full border border-[var(--line-strong)] bg-white min-[400px]:flex">
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      {/* The slide, on a glass panel over the tinted band (from md). */}
      <div
        key={slide.id}
        id={`page-panel-${slide.id}`}
        role="tabpanel"
        aria-labelledby={`page-tab-${slide.id}`}
        aria-roledescription="slide"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        className="sd-glass sd-slide-in mt-5 hidden touch-pan-y items-center gap-6 rounded-[28px] p-4 sm:p-6 md:grid lg:grid-cols-[minmax(0,0.35fr)_minmax(0,0.65fr)] lg:gap-8 lg:p-8"
      >
        <div className="order-2 min-w-0 lg:order-1">
          {slide.brand ? (
            <Image src={slide.brand} alt="" width={128} height={128} className="h-11 w-11" />
          ) : (
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--blue-tint)] text-[var(--blue-ink)]">
              <slide.icon className="h-5 w-5" aria-hidden />
            </span>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <h3 className="text-[28px] font-bold leading-tight tracking-[-0.01em]">{slide.name}</h3>
            {slide.soon ? <span className="rounded-full bg-[var(--amber-tint)] px-2.5 py-0.5 text-[13px] font-bold text-[var(--amber-ink-2)]">Coming soon</span> : null}
          </div>
          <p className="mt-2 max-w-[40ch] text-[17px] leading-snug text-[var(--muted)]">{slide.line}</p>
          {slide.soon ? (
            <p className="mt-3 flex items-center gap-2">
              <Image src="/brand/georgia-lottery-transparent.png" alt="Georgia Lottery" width={597} height={371} className="h-8 w-auto" />
              <span className="sr-only">Georgia first</span>
            </p>
          ) : null}
          {slide.soon ? (
            <div className="mt-6">
              <a href={LOTTERY_SOON.href} className="inline-flex h-[52px] items-center gap-2 rounded-full bg-[var(--violet-ink)] px-5 text-[16px] font-bold text-white hover:bg-[#4c33b8]">
                <Bell className="h-4 w-4" aria-hidden />
                {LOTTERY_SOON.label}
              </a>
            </div>
          ) : null}
        </div>

        {/* The full screen, uncropped, in the app window; the phone over its corner where there is one. */}
        <div className={`relative order-1 min-w-0 lg:order-2 ${slide.phone ? "pb-6 pr-[14%]" : ""}`}>
          <div className="sd-window">
            <div className="sd-window-bar" aria-hidden>
              <span />
              <span />
              <span />
            </div>
            <Image key={slide.desktop.src} src={slide.desktop.src} alt={slide.desktop.alt} width={2560} height={1600} sizes="(min-width: 1024px) 720px, 92vw" className="h-auto w-full" />
          </div>
          {slide.phone ? (
            <div className="absolute bottom-0 right-0 w-[22%] max-w-[170px] rounded-[1.4rem] border-[4px] border-[#17202a] bg-[#17202a] shadow-[var(--shadow-shot)]">
              <Image key={slide.phone.src} src={slide.phone.src} alt={slide.phone.alt} width={780} height={1688} sizes="170px" className="h-auto w-full rounded-[1.1rem]" />
            </div>
          ) : null}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {slide.name}, {active + 1} of {SLIDES.length}
      </p>
    </section>
  );
}

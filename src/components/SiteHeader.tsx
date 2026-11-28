"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { ArrowDownToLine, ArrowUpRight, LogIn, Menu, X } from "lucide-react";
import { DOCS, DOWNLOAD, NAV, PORTAL_URL, SITE } from "@/lib/site";


function isActive(pathname: string, href: string) {
  return pathname === href;
}

/**
 * The original brand lockup (brand-kit/: logo-lockup-horizontal.png, 900×250 with tight margins),
 * 28px tall on a phone and 30px from md, crisp on a 2x screen, vertically centred in the bar.
 */
function Lockup() {
  return (
    <Image
      src="/brand/logo-lockup-horizontal.png"
      alt=""
      width={900}
      height={250}
      priority
      className="h-[28px] w-auto max-w-none md:h-[30px]"
    />
  );
}

/**
 * Site header (docs/design/site-redesign-2026-11.md, "Header"):
 *
 *   [STORE DESK lockup]   Backoffice   Lottery   About us   Guide ↗        [Download] [Sign in]
 *
 * At the top of the page a full-width solid white bar with a hairline; once the page scrolls it
 * cross-fades (300ms) into a floating pill of real glass (white at 60%, a 24px blur and saturate,
 * inset 12px), so the page scrolls blurred beneath it; back at the top, full width again. Solid white without
 * backdrop-filter or under reduced transparency. From md (768px) the bar is 64px tall with the
 * inline nav: three plain links (the current page an emerald-tint chip, hover a lighter pill) and
 * Guide, to the user guide (external); on the right Download (outlined blue, /download) and Sign in
 * (filled emerald, the customer portal).
 *
 * Below md the bar holds the lockup, a Download icon button, a compact Sign in and the menu button.
 * The menu is a compact frosted panel under the bar, only as tall as its items (Backoffice, Lottery,
 * About us, Guide, then a full-width Download); it slides down and fades in, and the page behind is
 * blurred, dimmed and locked. Tapping the backdrop closes it, as do Escape and navigation; focus
 * stays in the panel.
 */
export function SiteHeader() {
  const pathname = usePathname() || "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  // Close on navigation, or the sheet stays open over the new page.
  useEffect(() => setMenuOpen(false), [pathname]);

  // Full width at the top of the page; the floating pill once the page moves under it.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The sheet locks the page behind it, and the first row takes focus.
  useEffect(() => {
    if (!menuOpen) return;
    document.documentElement.classList.add("sd-lock");
    sheetRef.current?.querySelector<HTMLElement>("a, button")?.focus();
    return () => document.documentElement.classList.remove("sd-lock");
  }, [menuOpen]);

  // A wide screen has no sheet: close it if the window grows past the breakpoint.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 768px)");
    const onChange = () => wide.matches && setMenuOpen(false);
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);

  // Escape closes the sheet and returns focus to the menu button.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  /** Focus stays inside the sheet and its close button while the sheet is open. */
  function trapFocus(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key !== "Tab" || !sheetRef.current || !menuButton.current) return;
    const items = [menuButton.current, ...sheetRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /** The full-width bar at the top (and while the menu is open); the glass pill once scrolled. */
  const full = !scrolled || menuOpen;

  /** A nav item: 15px semibold ink; hover a lighter emerald-tint pill; the current page an emerald-tint chip (no underline). */
  const navLink = (active: boolean) =>
    `relative inline-flex h-10 items-center whitespace-nowrap rounded-full px-2.5 text-[15px] lg:px-3 font-semibold transition-colors after:absolute after:-inset-y-0.5 after:inset-x-0 after:content-[''] ${
      active
        ? "bg-[var(--emerald-tint)] text-[var(--emerald-ink)]"
        : "text-[var(--ink)] hover:bg-[var(--emerald-tint)]/60 hover:text-[var(--emerald-ink)]"
    }`;
  /** The two buttons: 40px tall, a 44px hit area (the ::after), Download outlined blue, Sign in filled emerald. */
  const hit = "relative after:absolute after:-inset-0.5 after:content-['']";
  const downloadButton = `${hit} inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border-[1.5px] border-[#1a63f4] bg-white/60 text-[15px] font-bold text-[#1a63f4] transition-colors hover:bg-[var(--blue-tint)]`;
  const signInButton = `${hit} inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#047857,#0f766e)] text-[15px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] transition-colors hover:bg-[linear-gradient(135deg,#065f46,#115e59)]`;
  const sheetRow = "flex min-h-12 items-center gap-3 rounded-xl px-3 text-[17px] font-semibold";
  /**
   * The sheet closes after navigation, when the pathname changes (the effect above), never before
   * the link's own click runs. Only a link to the page already open (or a section of it) closes
   * the sheet itself, because no navigation will.
   */
  const closeIfHere = (href: string) => () => {
    if (href.split("#")[0] === pathname) setMenuOpen(false);
  };

  return (
    // The header is a fixed-height shell; the bar turns into the pill on scroll without
    // moving the page. The shell's padding is see-through and lets clicks pass to the page.
    <header className="pointer-events-none sticky top-0 z-50 h-[var(--header-h)] px-3 pt-3 sm:px-4" onKeyDown={menuOpen ? trapFocus : undefined}>
      {/* First tab stop on every page: jumps past the navigation to <main id="main">. */}
      <a href="#main" className="sd-skip-link pointer-events-auto">
        Skip to content
      </a>

      {/*
        Two backgrounds, cross-fading (opacity, transform and radius only, so nothing reflows): at the top
        of the page a full-width solid white bar, edge to edge, with a hairline; once the page scrolls, a
        floating glass pill, inset 12px, so the page scrolls blurred beneath it. The content row never
        changes size. With reduced motion the switch is instant.
      */}
      <span
        aria-hidden
        className={`sd-header-solid pointer-events-none absolute inset-0 border-b border-[var(--line)] bg-white transition-[opacity,transform] duration-300 [transition-timing-function:cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${
          full ? "translate-y-0 opacity-100" : "-translate-y-1 opacity-0"
        }`}
      />
      <div
        className={`sd-header-row pointer-events-auto relative isolate mx-auto max-w-7xl transition-transform duration-300 [transition-timing-function:cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${
          full ? "-translate-y-1.5" : "translate-y-0"
        }`}
      >
        <span
          aria-hidden
          className={`sd-glass-bar pointer-events-none absolute inset-0 -z-10 rounded-2xl border border-white/70 shadow-[0_8px_30px_rgba(4,120,87,0.10)] transition-[opacity,transform,border-radius] duration-300 [transition-timing-function:cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none ${
            full ? "scale-x-[1.01] rounded-none opacity-0" : "scale-100 opacity-100"
          }`}
        />
        {/* The bar: lockup · nav (centred from md) · Download and Sign in; on a phone the mark and the menu button. */}
        <div
          className="grid h-16 grid-cols-[auto_1fr_auto] items-center gap-2 px-3 sm:px-4 md:gap-3 md:px-4 lg:gap-4 lg:px-5"
        >
          <Link href="/" className="flex min-h-11 shrink-0 items-center" aria-label={`${SITE.name} home`}>
            <Lockup />
          </Link>

          <nav aria-label="Main" className="hidden items-center justify-self-center gap-0.5 md:flex lg:gap-3">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={navLink(active)}>
                  {item.label}
                </Link>
              );
            })}
            {/* The guide is its own site (docs.storedesk.net): a plain anchor with a small external hint. */}
            <a href={DOCS.home} className={`${navLink(false)} gap-1`}>
              Guide
              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden />
              <span className="sr-only"> (opens the user guide)</span>
            </a>
          </nav>

          <div className="col-start-3 flex items-center gap-2">
            {/* Download: labelled from md, a 36px icon button on a phone (also a full-width button in the menu). */}
            <Link
              href={DOWNLOAD.href}
              aria-current={isActive(pathname, DOWNLOAD.href) ? "page" : undefined}
              aria-label="Download StoreDesk"
              className={`${downloadButton} px-3.5 lg:px-4 max-md:!h-9 max-md:w-9 max-md:px-0`}
            >
              <ArrowDownToLine className="h-4 w-4" aria-hidden />
              <span aria-hidden className="max-md:hidden">
                Download
              </span>
            </Link>
            {/* Sign in stays in the bar on every width: compact on a phone, icon only below 340px. */}
            <a
              href={PORTAL_URL}
              aria-label="Sign in to the StoreDesk portal"
              className={`${signInButton} px-3.5 lg:px-4 max-md:!h-9 max-md:px-3 max-[339px]:w-9 max-[339px]:px-0`}
            >
              <LogIn className="h-4 w-4" aria-hidden />
              <span aria-hidden className="max-[339px]:hidden">
                Sign in
              </span>
            </a>
            <button
              ref={menuButton}
              type="button"
              className={`${hit} flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-white/80 text-[var(--ink)] md:hidden`}
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
            >
              {menuOpen ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
            </button>
          </div>
        </div>

      </div>

      {menuOpen ? (
        <>
          {/* The page behind, blurred and dimmed; a tap closes the menu. Under the bar (earlier in the header). */}
          <div
            aria-hidden
            onClick={() => setMenuOpen(false)}
            className="sd-menu-backdrop pointer-events-auto fixed inset-0 -z-10 bg-black/20 backdrop-blur-sm md:hidden"
          />
          <div
            ref={sheetRef}
            id="mobile-menu"
            className="sd-glass-sheet sd-menu-drop pointer-events-auto fixed inset-x-3 top-[calc(var(--header-h)+8px)] z-40 max-h-[calc(100svh-var(--header-h)-20px)] overflow-y-auto rounded-2xl border border-white/70 shadow-[0_24px_60px_-24px_rgba(2,20,40,0.45)] md:hidden"
          >
            <nav aria-label="Main" className="px-3 pb-2 pt-3">
              <ul className="space-y-1">
                {NAV.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={closeIfHere(item.href)}
                        aria-current={active ? "page" : undefined}
                        className={`${sheetRow} ${active ? "bg-[var(--emerald-tint)] text-[var(--emerald-ink)]" : "text-[var(--ink)] hover:bg-[var(--wash)]"}`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <a href={DOCS.home} className={`${sheetRow} text-[var(--ink)] hover:bg-[var(--wash)]`}>
                    Guide
                    <ArrowUpRight className="h-4 w-4 text-[var(--muted)]" aria-hidden />
                    <span className="sr-only"> (opens the user guide)</span>
                  </a>
                </li>
              </ul>
            </nav>
            <div className="border-t border-[var(--line)] p-3">
              <Link
                href={DOWNLOAD.href}
                onClick={closeIfHere(DOWNLOAD.href)}
                aria-current={isActive(pathname, DOWNLOAD.href) ? "page" : undefined}
                className={`${downloadButton} !h-12 w-full`}
              >
                <ArrowDownToLine className="h-4 w-4" aria-hidden />
                Download
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </header>
  );
}

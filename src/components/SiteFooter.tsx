import Image from "next/image";
import Link from "next/link";
import { ArrowUp, Mail, Phone } from "lucide-react";
import { CopyText } from "@/components/CopyText";
import { StoreBadge } from "@/components/StoreBadges";
import { CONTACT, CONTACT_EMAIL, DOCS, DOWNLOAD, PORTAL_URL, SITE, contactMailto, telHref } from "@/lib/site";

/**
 * The footer, on a deep emerald-to-navy gradient with a faint dot texture:
 *
 *   [ glass card: Have a question? · one line        email button + copy · phone (if set) ]
 *   lockup on a white chip · one line · the two phone badges | Product | Help | Company
 *   © line and trademark                                                        Back to top
 *
 * Server-rendered; the Copy button is the one small client piece. The phone shows only when
 * CONTACT.phone is set. Text is white or #C9D6E6 on the dark gradient (AA).
 */

type FooterLink = { href: string; label: string; external?: boolean };

const COLUMNS: Array<{ title: string; links: FooterLink[] }> = [
  {
    title: "Product",
    links: [
      { href: "/product", label: "Backoffice" },
      { href: "/product/lottery", label: "Lottery (coming soon)" },
      { href: DOWNLOAD.href, label: DOWNLOAD.label }
    ]
  },
  {
    title: "Help",
    links: [
      { href: PORTAL_URL, label: "Sign in", external: true },
      { href: DOCS.home, label: "Guide", external: true },
      { href: DOCS.troubleshooting, label: "Troubleshooting", external: true }
    ]
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About us" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
      { href: "/delete-account", label: "Delete your account" }
    ]
  }
];

export function SiteFooter() {
  const linkClass = "inline-flex min-h-11 items-center text-[15px] text-[#c9d6e6] hover:text-white hover:underline";
  const tel = telHref();
  return (
    <footer className="sd-footer px-5 pb-8 pt-10 sm:px-6 md:pt-14">
      <div className="mx-auto max-w-6xl">
        {/* Have a question? One glass card: the email (with copy) and the phone only when there is one. */}
        <div className="sd-glass-dark flex flex-col gap-5 rounded-[24px] p-5 sm:p-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-[22px] font-bold text-white">Have a question?</h2>
            <p className="mt-1 text-[16px] text-[#c9d6e6]">Ask about pricing, setup or your register.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={contactMailto()}
              className="inline-flex h-12 min-w-0 items-center gap-2 rounded-xl bg-white px-4 text-[15px] font-bold text-[var(--emerald-ink)] hover:bg-[#ecfdf5]"
            >
              <Mail className="h-4 w-4 shrink-0" aria-hidden />
              <span className="break-all">{CONTACT_EMAIL}</span>
            </a>
            <CopyText value={CONTACT_EMAIL} label="Copy the email address" />
            {CONTACT.phone && tel ? (
              <a href={tel} className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/25 px-4 text-[15px] font-bold text-white hover:bg-white/10">
                <Phone className="h-4 w-4" aria-hidden />
                Talk to a person: {CONTACT.phone}
              </a>
            ) : null}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="inline-block" aria-label={`${SITE.name} home`}>
              {/*
                The original lockup on a white chip (brand kit: the blue STORE would not read on the
                dark gradient). Eager and unoptimized: a lazy image below the fold left the chip blank.
              */}
              <span className="flex items-center rounded-[var(--radius-sm)] bg-white px-3 py-2">
                <Image src="/brand/logo-lockup-horizontal.png" alt="" width={900} height={250} loading="eager" unoptimized className="h-8 w-auto" />
              </span>
            </Link>
            <p className="mt-3 max-w-xs text-[15px] text-[#c9d6e6]">Price book and sales reports for Verifone Commander stores.</p>
            {/* The two phone badges, one row (they stack only below about 360px). */}
            <div className="mt-4 flex flex-wrap gap-2 min-[360px]:flex-nowrap">
              <StoreBadge store="play" size="small" />
              <StoreBadge store="apple" size="small" />
            </div>
          </div>

          {COLUMNS.map((column, i) => (
            <nav key={column.title} aria-label={column.title} data-reveal style={{ animationDelay: `${(i + 1) * 70}ms` }}>
              <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-white/80">{column.title}</p>
              <ul className="mt-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {link.external ? (
                      <a href={link.href} className={linkClass}>
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href} className={linkClass}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-white/15 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[14px] text-[#c9d6e6]">
            © {new Date().getFullYear()} StoreDesk. Verifone and Commander are trademarks of Verifone, Inc. StoreDesk is not
            affiliated with Verifone.
          </p>
          <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2">
            <a href="https://trueorfalse.dev" rel="noopener" className="inline-flex min-h-11 items-center gap-2.5 text-[14px] text-[#c9d6e6] hover:text-white">
              Made by
              {/* The studio's own lockup for dark backgrounds, the mark and its wordmark. */}
              <Image src="/brand/trueorfalse/logo-horizontal-dark.svg" alt="True || False" width={792} height={96} unoptimized loading="eager" className="h-6 w-auto shrink-0" />
            </a>
            <a href="#main" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-[14px] font-semibold text-white hover:underline">
              <ArrowUp className="h-4 w-4" aria-hidden />
              Back to top
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

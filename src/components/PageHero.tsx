import Image from "next/image";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { RevealObserver } from "@/components/Reveal";
import { SiteHeader } from "@/components/SiteHeader";
import { SlashHero } from "@/components/SlashHero";
import { breadcrumbJsonLd } from "@/lib/metadata";
import { jsonLdScript } from "@/lib/json-ld";

/**
 * The building blocks every public page is made of. Server components with no motion: nothing
 * fades in on load or on scroll. Look: globals.css, "Brand layer".
 */

/** The one emerald button. */
export const primaryButton = "sd-btn";

/** The second action beside it: a blue text link, never a second button (unslop-ui). */
export const textLink = "sd-more";

/** Kept for pages that need a bordered second button (download alternatives, account pages). */
export const secondaryButton = "sd-btn-ghost";

export function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="sd-site min-h-screen text-[var(--ink)]">
      <SiteHeader />
      <RevealObserver />
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(data) }} />;
}

export type Crumb = { name: string; path: string };

/**
 * The top of a page on the white ground: optional trail, an eyebrow, the h1 (plain words carry the
 * emphasis; no accent phrase), one sentence, the actions. `aside` is what the page is about (a real
 * screen in its frame, or the one interactive piece), beside the title on wide screens.
 */
export function PageHero({
  kicker,
  trail,
  eyebrow,
  title,
  lede,
  actions,
  aside,
  stage,
  children
}: {
  /** A small line above the title, for the slashed hero (Lottery: its "Coming soon" chip). */
  kicker?: ReactNode;
  trail?: Crumb[];
  eyebrow?: string;
  title: ReactNode;
  lede: ReactNode;
  actions?: ReactNode;
  aside?: ReactNode;
  /** The slashed hero (Backoffice, Lottery): `aside` sits across its bottom edge. */
  stage?: "emerald" | "blue";
  children?: ReactNode;
}) {
  if (stage) {
    // The page heroes (Backoffice, Lottery) use the shared hero (SlashHero): words left, the screen right.
    return (
      <>
        {trail ? <JsonLd data={{ "@context": "https://schema.org", ...breadcrumbJsonLd(trail) }} /> : null}
        <SlashHero
          kicker={kicker}
          title={title}
          line={lede}
          actions={actions}
          aside={aside}
        >
          {children}
        </SlashHero>
      </>
    );
  }
  return (
    <section className="sd-band-white border-b border-[var(--line)]">
      <div
        className={`mx-auto grid max-w-6xl gap-8 px-5 sm:px-6 md:gap-10 ${stage ? "pb-16 pt-10 md:pb-20 md:pt-16" : "pb-10 pt-8 md:pb-14 md:pt-12"} ${
          aside ? "lg:grid-cols-2 lg:items-center lg:gap-12" : ""
        }`}
      >
        <div className="min-w-0">
          {/* The trail is structured data only (search results); the page shows no breadcrumb row. */}
          {trail ? <JsonLd data={{ "@context": "https://schema.org", ...breadcrumbJsonLd(trail) }} /> : null}
          {eyebrow ? <p className="sd-eyebrow mt-4">{eyebrow}</p> : null}
          <h1 className={`sd-h1 max-w-3xl ${eyebrow ? "mt-3" : "mt-2"}`}>{title}</h1>
          <p className="sd-lede mt-5">{lede}</p>
          {children}
          {actions ? <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">{actions}</div> : null}
        </div>
        {aside ? (
          stage ? (
            <div className="sd-glass-deep min-w-0 rounded-[28px] p-4 sm:p-6">{aside}</div>
          ) : (
            <div className="min-w-0">{aside}</div>
          )
        ) : null}
      </div>
    </section>
  );
}

const TONES = {
  white: "sd-band-white",
  wash: "sd-band-soft",
  emerald: "sd-band-emerald sd-band-pattern",
  navy: "sd-band-navy"
} as const;

/**
 * A page section. `tone` gives the page its rhythm: white, the soft wash (#F4F6F8), the emerald
 * tint, or the one deep navy band. `title` may be left out where the content says it (a tab set);
 * then `label` names the section for screen readers.
 */
export function Section({
  id,
  title,
  label,
  lede,
  tone = "wash",
  children,
  width = "wide"
}: {
  id?: string;
  title?: ReactNode;
  label?: string;
  lede?: ReactNode;
  tone?: keyof typeof TONES;
  children: ReactNode;
  width?: "wide" | "narrow";
}) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={title ? headingId : undefined}
      aria-label={title ? undefined : label}
      className={`${tone === "navy" ? "" : "border-b border-[var(--line)]"} ${TONES[tone]}`}
    >
      <div className={`mx-auto px-5 py-10 sm:px-6 md:py-14 ${width === "narrow" ? "max-w-4xl" : "max-w-6xl"}`}>
        {title ? (
          <h2 id={headingId} data-reveal className="sd-h2 max-w-3xl">
            {title}
          </h2>
        ) : null}
        {lede ? (
          <p data-reveal className="sd-lede mt-4">
            {lede}
          </p>
        ) : null}
        <div data-reveal className={title || lede ? "mt-7 md:mt-9" : ""}>
          {children}
        </div>
      </div>
    </section>
  );
}

/** A plain list with green ticks: things that are true today. */
export function CheckList({ items, className = "" }: { items: readonly string[]; className?: string }) {
  return (
    <ul className={`space-y-3 ${className}`}>
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-[17px] leading-snug">
          <Check className="mt-0.5 h-5 w-5 shrink-0 text-[var(--emerald)]" aria-hidden />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * A real screenshot from the demo store, light theme, in a plain light frame.
 *
 * The desktop and lottery shots are 2560×1600 (1280×800 at 2x). They are referenced by path with
 * plain width and height, never a static import, so a capture that is being replaced never breaks
 * the build. next/image serves a size to match `sizes`, so the browser never downloads the capture.
 */
export function Screenshot({
  src,
  alt,
  width = 2560,
  height = 1600,
  sizes = "(min-width: 1024px) 620px, 100vw",
  priority = false,
  caption,
  frame = "window",
  className = ""
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  caption?: string;
  /** "window": a desktop window with a slim title bar (the default). "plain": a light frame. */
  frame?: "window" | "plain";
  className?: string;
}) {
  return (
    <figure className={className}>
      <div className={frame === "window" ? "sd-window" : "sd-shot"}>
        {frame === "window" ? (
          <div className="sd-window-bar" aria-hidden>
            <span />
            <span />
            <span />
          </div>
        ) : null}
        <Image src={src} alt={alt} width={width} height={height} sizes={sizes} priority={priority} className="h-auto w-full" />
      </div>
      {caption ? <figcaption className="mt-3 text-[15px] text-[var(--muted)]">{caption}</figcaption> : null}
    </figure>
  );
}

/**
 * A phone screen in a thin phone body: a dark bezel and rounded glass, nothing else. `width`/`height`
 * are the screenshot's own pixels (the current captures are 780x1688). `compact` thins the bezel for a
 * phone drawn small, such as the one overlapping the desktop in the home hero.
 */
export function PhoneShot({
  src,
  alt,
  priority = false,
  sizes = "260px",
  width = 780,
  height = 1688,
  compact = false,
  className = ""
}: {
  src: string;
  alt: string;
  priority?: boolean;
  sizes?: string;
  width?: number;
  height?: number;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`border-[#17202a] bg-[#17202a] shadow-[var(--shadow-shot)] ${
        compact ? "rounded-[1.4rem] border-[4px]" : "rounded-[2.4rem] border-[7px]"
      } ${className}`}
    >
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        sizes={sizes}
        priority={priority}
        className={`h-auto w-full ${compact ? "rounded-[1.1rem]" : "rounded-[1.9rem]"}`}
      />
    </div>
  );
}

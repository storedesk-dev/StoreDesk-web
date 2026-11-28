import type { ReactNode } from "react";
import Image from "next/image";

/**
 * The StoreDesk card, one shape for every card on the site (the two pillars, the apps, the
 * Backoffice sections, the download tiles, the packages):
 *
 *   ┌──────────────────────────┐
 *   │ tint + dot grid          │   top: a coloured screen window; the real app screen sits in a
 *   │     ┌───────────────────┼─  rounded window that bleeds off the card's edge, cropped to the
 *   │     │ app screen        │   useful part (object-position)
 *   ├─────┴───────────────────┤
 *   │ 01  Title               │   bottom: glass, an accent index chip, a one- or two-word title,
 *   │ one short line          │   at most one line, then one full-width action
 *   │ [ action            ]   │
 *   └──────────────────────────┘
 *
 * No icon-in-circle stacks and no check lists: the screen says what the card is.
 */

export type CardTint = "emerald" | "blue" | "amber" | "violet" | "coral";

const PANEL: Record<CardTint, string> = {
  emerald: "bg-[var(--emerald-tint)]",
  blue: "bg-[var(--blue-tint)]",
  amber: "bg-[var(--amber-tint)]",
  violet: "bg-[var(--violet-tint)]",
  coral: "bg-[var(--coral-tint)]"
};

const CHIP: Record<CardTint, string> = {
  emerald: "bg-[var(--emerald)] text-white",
  blue: "bg-[var(--blue-ink)] text-white",
  amber: "bg-[var(--amber-ink-2)] text-white",
  violet: "bg-[var(--violet-ink)] text-white",
  coral: "bg-[var(--coral-ink)] text-white"
};

export type CardScreen = {
  kind: "phone" | "desktop";
  src: string;
  alt: string;
  /** Which part of the screen the window shows, e.g. "top left" (desktop) or "top" (phone). */
  focus?: string;
};

export function SignatureCard({
  index,
  title,
  line,
  tint,
  screen,
  action,
  extra,
  featured = false,
  chip,
  muted = false,
  id
}: {
  /** An index chip ("01"); left out where the cards are not a sequence. */
  index?: number;
  /** A status chip beside the title, such as "Coming soon". */
  chip?: string;
  /** A quieter card for something not out yet. */
  muted?: boolean;
  title: string;
  line?: string;
  tint: CardTint;
  screen: CardScreen;
  action?: ReactNode;
  extra?: ReactNode;
  featured?: boolean;
  id?: string;
}) {
  return (
    <article
      id={id}
      className={`flex h-full flex-col overflow-hidden rounded-[24px] ${
        featured ? "sd-on-emerald bg-[var(--emerald)] text-white shadow-[var(--shadow-lift)]" : "sd-glass"
      } ${muted ? "[&_.sd-card-window]:saturate-50 [&_.sd-card-window_img]:opacity-80" : ""}`}
    >
      {/* The screen window: a tinted, dotted panel with the real screen bleeding off its edge. */}
      {/* The window grows to fill a stretched card, so a taller row shows more screen, not a gap. */}
      <div className={`relative isolate min-h-[200px] flex-1 overflow-hidden sd-card-window md:min-h-[230px] ${PANEL[tint]}`}>
        {screen.kind === "phone" ? (
          <div className="absolute left-1/2 top-6 w-[62%] max-w-[230px] -translate-x-1/2 overflow-hidden rounded-t-[26px] border-[6px] border-b-0 border-[#17202a] bg-[#17202a] shadow-[var(--shadow-shot)]">
            <Image
              src={screen.src}
              alt={screen.alt}
              width={780}
              height={1688}
              sizes="230px"
              className="h-auto w-full rounded-t-[20px]"
            />
          </div>
        ) : (
          <div className="absolute left-6 top-6 h-[130%] w-[150%] overflow-hidden rounded-tl-[14px] border border-[rgba(23,32,42,0.12)] bg-white shadow-[var(--shadow-shot)]">
            <Image
              src={screen.src}
              alt={screen.alt}
              fill
              sizes="(min-width: 768px) 560px, 120vw"
              className="object-cover"
              style={{ objectPosition: screen.focus ?? "top left" }}
            />
          </div>
        )}
      </div>

      <div className="flex flex-col p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-2.5">
          {index != null ? (
            <span className={`sd-num inline-flex h-6 min-w-8 items-center justify-center rounded-full px-2 text-[12px] font-bold ${featured ? "bg-white text-[var(--emerald-ink)]" : CHIP[tint]}`}>
              {String(index).padStart(2, "0")}
            </span>
          ) : null}
          <h3 className="text-[24px] font-bold leading-tight tracking-[-0.01em]">{title}</h3>
          {chip ? <span className="rounded-full bg-[var(--amber-tint)] px-2.5 py-0.5 text-[13px] font-bold text-[var(--amber-ink-2)]">{chip}</span> : null}
        </div>
        {line ? <p className={`mt-2 text-[16px] leading-snug ${featured ? "text-[#ecfdf5]" : "text-[var(--muted)]"}`}>{line}</p> : null}
        {extra ? <div className="mt-3">{extra}</div> : null}
        {action ? <div className="mt-5">{action}</div> : null}
      </div>
    </article>
  );
}

import type { ReactNode } from "react";

/**
 * Every page's hero, one structure, full width (the background edge to edge, the content in a wide
 * 1440px container): from md it fills the first screen (the screen minus the header),
 * content centred; the words on the left (~45%), the visual on the right (~55%); on a phone the words
 * first, at their natural height. Behind it a smooth mesh (globals.css `.sd-hero-blend`): deep blue in the top-left
 * corner, deep emerald to teal in the bottom-right, a soft light centre, dots and a gentle grain. It
 * slides under the floating header and fades into the page background at its bottom edge.
 */
export function SlashHero({
  id,
  kicker,
  corner,
  title,
  line,
  actions,
  children,
  aside
}: {
  id?: string;
  /** A small line above the title (Lottery: its one "Coming soon" chip). */
  kicker?: ReactNode;
  /** A small tag in the hero's top-right corner (About: made by True || False); below the buttons on a phone. */
  corner?: ReactNode;
  title: ReactNode;
  line?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  /** The right column: the framed product screen. */
  aside?: ReactNode;
}) {
  return (
    <section id={id} aria-label={typeof title === "string" ? title : undefined} className="sd-hero-blend overflow-hidden">
      <div
        className={`mx-auto grid max-w-[1440px] content-center gap-10 px-5 pb-14 pt-8 sm:px-8 md:min-h-[calc(100svh-var(--header-h))] md:py-12 lg:px-12 ${
          aside ? "lg:grid-cols-[minmax(0,0.45fr)_minmax(0,0.55fr)] lg:items-center lg:gap-12" : ""
        }`}
      >
        {/* The words on a white glass panel, so they stay AA wherever they sit over colour. */}
        <div className={`sd-glass-panel sd-ink-reset sd-hero-text min-w-0 rounded-3xl p-6 sm:p-8 ${aside ? "" : "lg:max-w-[560px]"}`}>
          {kicker ? <div className="mb-4">{kicker}</div> : null}
          <h1 className="text-[clamp(2rem,1.2rem+2.4vw,3.25rem)] font-bold leading-[1.1] tracking-[-0.01em] [text-wrap:balance]">{title}</h1>
          {line ? <p className="mt-4 max-w-[52ch] text-[18px] text-[var(--muted)] md:text-[20px]">{line}</p> : null}
          {actions ? <div className="mt-7 flex flex-wrap items-center gap-3">{actions}</div> : null}
          {children}
        </div>
        {/* The screen slides in from the right on load, and drifts up a little against the words on scroll. */}
        {aside ? (
          <div className="sd-parallax min-w-0">
            <div className="sd-hero-aside">{aside}</div>
          </div>
        ) : null}
      </div>
      {corner ? (
        <>
          <div className="flex justify-end px-5 pb-8 sm:px-6 md:hidden">{corner}</div>
          <div className="absolute right-6 top-[calc(var(--header-h)+16px)] hidden md:block lg:right-8">{corner}</div>
        </>
      ) : null}
    </section>
  );
}

import Link from "next/link";
import { AppleIcon, GooglePlayIcon, WindowsColorIcon } from "@/components/BrandIcons";
import { APP_STORE, PLAY_STORE_URL } from "@/lib/site";

/**
 * The store buttons everyone recognises: black rounded rectangles (radius 10), the store mark on
 * the left (Google Play in its four colours, the Apple mark in white, as the official badges draw
 * them) and white text. Drawn in HTML with our own marks, not the stores' badge artwork. Each is a
 * link with a full accessible name and a visible focus ring, to the existing listing URLs.
 *
 * The two phone stores are black badges; the Windows download is the white WindowsButton, the
 * same size and radius, so the three read as one set (white Windows, black stores).
 *
 * Sizes: "badge" (190×54, the standard pair), "full" (full width, 54px, the one best option for
 * this device), "half" (two side by side in a card) and "small" (44px, one line: the other store,
 * above the full button).
 */
export type Store = "play" | "apple";

const BADGES = {
  play: { href: PLAY_STORE_URL, label: "Get StoreDesk Mobile on Google Play", small: "GET IT ON", big: "Google Play", Mark: GooglePlayIcon },
  apple: { href: APP_STORE, label: "Get StoreDesk Mobile on the App Store", small: "Download on the", big: "App Store", Mark: AppleIcon }
} as const;

const BLACK = "sd-badge-hover items-center rounded-[10px] border border-[#a6a6a6] bg-black text-white transition-colors hover:bg-[#1f1f1f] focus-visible:!outline-[var(--blue)]";

export function StoreBadge({ store, size = "badge" }: { store: Store; size?: "badge" | "full" | "half" | "small" }) {
  const { href, label, small, big, Mark } = BADGES[store];
  if (size === "small") {
    return (
      <a href={href} aria-label={label} className={`inline-flex h-11 gap-2 px-3.5 ${BLACK}`}>
        <Mark className="h-5 w-5 shrink-0" />
        <span className="text-[15px] font-semibold" aria-hidden>
          {big}
        </span>
      </a>
    );
  }
  if (size === "half") {
    // Two side by side in a card: the same badge, a little tighter, so both fit at 320px.
    return (
      <a href={href} aria-label={label} className={`flex h-[54px] w-full min-w-0 justify-center gap-2 px-2 ${BLACK}`}>
        <Mark className="h-6 w-6 shrink-0" />
        <span className="flex min-w-0 flex-col leading-none" aria-hidden>
          <span className="truncate text-[10px] font-medium tracking-wide">{small}</span>
          <span className="mt-0.5 truncate text-[16px] font-semibold tracking-[-0.01em]">{big}</span>
        </span>
      </a>
    );
  }
  return (
    <a
      href={href}
      aria-label={label}
      className={`${size === "full" ? "flex h-[54px] w-full justify-center" : "inline-flex h-[54px] w-[190px] shrink-0"} gap-3 whitespace-nowrap px-4 ${BLACK}`}
    >
      <Mark className="h-7 w-7 shrink-0" />
      <span className="flex flex-col leading-none" aria-hidden>
        <span className="text-[11px] font-medium tracking-wide">{small}</span>
        <span className="mt-1 text-[21px] font-semibold tracking-[-0.01em]">{big}</span>
      </span>
    </a>
  );
}

/** The standard pair, side by side (wrapping on a narrow screen). */
export function StoreBadges({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-3 ${className}`}>
      <li className="shrink-0">
        <StoreBadge store="play" />
      </li>
      <li className="shrink-0">
        <StoreBadge store="apple" />
      </li>
    </ul>
  );
}

/**
 * The Windows button: white, a 1px light border and a soft shadow, the four-colour Windows mark and
 * dark ink text, 54px tall with the store badges' radius. "badge" is at least 190px wide; "full"
 * fills its card. It goes to the Windows download (the file, or /download#desktop).
 */
export function WindowsButton({ href, label, size = "badge" }: { href: string; label: string; size?: "badge" | "full" }) {
  const internal = href.startsWith("/");
  const className = `${
    size === "full" ? "flex w-full" : "inline-flex min-w-[190px]"
  } sd-badge-hover h-[54px] items-center justify-center gap-3 whitespace-nowrap rounded-[10px] border border-[var(--line-strong)] bg-white px-4 text-[16px] font-bold text-[#17202a] shadow-[0_1px_2px_rgba(23,32,42,0.06),0_6px_16px_-8px_rgba(23,32,42,0.2)] transition-colors hover:bg-[var(--wash)]`;
  const body = (
    <>
      <WindowsColorIcon className="h-6 w-6 shrink-0" />
      {label}
    </>
  );
  return internal ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <a href={href} className={className}>
      {body}
    </a>
  );
}

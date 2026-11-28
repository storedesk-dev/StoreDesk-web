import { existsSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";
import { Ticket } from "lucide-react";

/**
 * Where StoreDesk Lottery will work first: the Georgia Lottery, marked "Coming soon". A quiet line,
 * not a hero badge.
 *
 * When `public/brand/georgia-lottery-transparent.png` exists (or `src` is passed), the official
 * logo shows, with no chip or box behind it (the file is transparent; its white letters are kept).
 * Otherwise our own neutral mark: a ticket and "GA". **The logo is the Georgia Lottery's trademark;
 * the owner supplied it (2026-11-27), and permission to use it is the owner's responsibility.**
 *
 * Server-only (it checks the file on disk when the page is built), like the rest of the public pages.
 */
const OFFICIAL_LOGO = "/brand/georgia-lottery-transparent.png";

function officialLogo(): string | null {
  try {
    return existsSync(join(process.cwd(), "public", OFFICIAL_LOGO)) ? OFFICIAL_LOGO : null;
  } catch {
    return null;
  }
}

export function GeorgiaLotteryBadge({
  lead = "",
  soon = true,
  logoOnly = false,
  src,
  className = ""
}: {
  /** The words before "Georgia Lottery". */
  lead?: string;
  /** StoreDesk Lottery is coming soon (owner, 2026-11-27): a "Coming soon" chip beside the name. */
  soon?: boolean;
  /** Only the logo (alt "Georgia Lottery"), where "Coming soon" is already said once nearby. */
  logoOnly?: boolean;
  /** The official logo, when permission is granted. Defaults to the file above if it exists. */
  src?: string;
  className?: string;
}) {
  const logo = src ?? officialLogo();
  return (
    <span className={`inline-flex items-center gap-2.5 text-[16px] font-semibold text-[var(--ink)] ${className}`}>
      {logo ? (
        // The transparent logo (no white box), inline at 32px.
        <Image src={logo} alt="Georgia Lottery" width={597} height={371} className="h-8 w-auto shrink-0 object-contain" />
      ) : (
        <span
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-[var(--line)] bg-white px-2 text-[12px] font-extrabold tracking-wide text-[var(--emerald-ink)]"
          aria-hidden
        >
          <Ticket className="h-3.5 w-3.5" />
          GA
        </span>
      )}
      {logoOnly && logo ? null : (
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
        {soon ? (
          <span className="sd-ink-reset rounded-full bg-[var(--amber-tint)] px-2.5 py-0.5 text-[13px] font-bold text-[var(--amber-ink-2)]">Coming soon</span>
        ) : null}
        <span>{lead ? `${lead} ` : ""}Georgia Lottery</span>
      </span>
      )}
    </span>
  );
}

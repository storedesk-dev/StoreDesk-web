import { ArrowRight, Check } from "lucide-react";
import { GeorgiaLotteryBadge } from "@/components/GeorgiaLotteryBadge";
import { LOTTERY_SOON, PACKAGES, contactMailto, type PackageId } from "@/lib/site";

/**
 * The packages a store can buy, as A, B and A+B:
 *
 *   [ Backoffice (A) ]  [ Lottery (B) ]          two glass cards side by side
 *   [ Backoffice + Lottery (A+B): bullets in a row ·········· Ask about pricing ]
 *
 * The full set is one full-width solid emerald card below the others, with a solid white button
 * (emerald text, 6:1); the others carry an outlined emerald button. StoreDesk Lottery is coming
 * soon, so the Lottery and full-set cards carry a "Coming soon" chip and "Tell me when it's ready";
 * Backoffice keeps "Ask us". On a phone: A, B, then A+B.
 * `only` picks the cards a page shows (Lottery: Lottery on top, the full set below). No prices on
 * the site for now.
 */
/** StoreDesk Lottery is coming soon: the packages that include it say so and ask to be told. */
const soon = (id: PackageId) => id !== "backoffice";

function SoonChip() {
  return <span className="rounded-full bg-[var(--amber-tint)] px-2.5 py-0.5 text-[13px] font-bold text-[var(--amber-ink-2)]">Coming soon</span>;
}

export function Packages({ only, className = "" }: { only?: readonly PackageId[]; className?: string }) {
  const shown = PACKAGES.filter((pack) => !only || only.includes(pack.id));
  const singles = shown.filter((pack) => !pack.featured);
  const combo = shown.find((pack) => pack.featured);
  return (
    <div className={`space-y-5 ${className}`}>
      {singles.length ? (
        <ul data-reveal="group" className="grid items-stretch gap-5 md:grid-cols-2">
          {singles.map((pack, i) => (
            <li key={pack.id} data-reveal-item style={{ ["--i" as string]: i }} className="sd-glass sd-hover-lift flex flex-col rounded-[24px] p-6 md:p-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-[24px] font-bold tracking-[-0.01em]">{pack.name}</h3>
                {soon(pack.id) ? <SoonChip /> : null}
              </div>
              <ul className="mt-4 space-y-3">
                {pack.points.map((point) => (
                  <li key={point} className="flex gap-2.5 text-[17px] font-semibold leading-snug">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--emerald)]" aria-hidden />
                    {point}
                  </li>
                ))}
              </ul>
              {pack.georgia ? (
                <p className="mt-4 flex items-center gap-2">
                  <GeorgiaLotteryBadge soon={false} logoOnly />
                  <span className="sr-only">Georgia first</span>
                </p>
              ) : null}
              {/* The spacer keeps both buttons on one line when the cards stretch. */}
              <span className="min-h-7 flex-1" aria-hidden />
              <a
                href={soon(pack.id) ? LOTTERY_SOON.href : contactMailto({ subject: `StoreDesk price: ${pack.name}` })}
                className="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[var(--emerald)] bg-white/70 text-[16px] font-bold text-[var(--emerald-ink)] transition-colors hover:bg-[var(--emerald-tint)]"
              >
                {soon(pack.id) ? LOTTERY_SOON.label : "Ask us"}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      {combo ? (
        <div data-reveal className="sd-on-emerald flex flex-col gap-5 rounded-[24px] bg-[linear-gradient(120deg,#047857_0%,#0b6f78_45%,#1747c8_100%)] p-6 text-white shadow-[var(--shadow-lift)] md:p-7 lg:flex-row lg:items-center lg:gap-8">
          <div className="shrink-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[13px] font-bold">The full set</span>
              <SoonChip />
            </span>
            <h3 className="mt-2 text-[24px] font-bold tracking-[-0.01em]">{combo.name}</h3>
          </div>
          <ul className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-6">
            {combo.points.map((point) => (
              <li key={point} className="flex gap-2.5 text-[17px] font-semibold leading-snug">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-white" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
          <a
            href={LOTTERY_SOON.href}
            className="inline-flex h-[52px] w-full shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-[16px] font-bold text-[var(--emerald-ink)] shadow-[0_1px_2px_rgba(0,0,0,0.12)] transition-colors hover:bg-[#ecfdf5] lg:w-auto"
          >
            {LOTTERY_SOON.label}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </a>
        </div>
      ) : null}
    </div>
  );
}

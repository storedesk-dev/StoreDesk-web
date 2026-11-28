import { GeorgiaLotteryBadge } from "@/components/GeorgiaLotteryBadge";
import { VerifoneBadge } from "@/components/VerifoneBadge";

/**
 * What StoreDesk works with, as a small row in the hero: the register it reads and the lottery it
 * supports, each on a white chip. Only logos we have the right to show; no customer counts or
 * testimonials.
 */
export function WorksWithRow({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${className}`}>
      <span className="text-[14px] font-semibold text-[var(--muted)]">Works with</span>
      <VerifoneBadge className="!min-h-11 !px-3 !py-1.5" />
      <span className="sd-ink-reset inline-flex min-h-11 items-center rounded-2xl border border-[var(--line)] bg-white px-2.5 py-1">
        <GeorgiaLotteryBadge lead="" />
      </span>
    </div>
  );
}

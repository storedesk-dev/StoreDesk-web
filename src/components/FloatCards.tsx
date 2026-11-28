import type { ReactNode } from "react";
import { Check } from "lucide-react";

/**
 * A small UI card that floats over a screenshot, like the app draws it. Each is an illustration of
 * a real feature, built in HTML from labels and figures on the screens beside them (the Corner
 * Market sample store): never a claim the screens don't make. Decorative, so aria-hidden; the
 * screenshot's alt text carries the content.
 */

function Chip({ tone, children }: { tone: "emerald" | "amber" | "violet" | "coral" | "blue"; children: ReactNode }) {
  const tones = {
    emerald: "bg-[var(--emerald-tint)] text-[var(--emerald-ink)]",
    amber: "bg-[var(--amber-tint)] text-[var(--amber-ink-2)]",
    violet: "bg-[var(--violet-tint)] text-[var(--violet-ink)]",
    coral: "bg-[var(--coral-tint)] text-[var(--coral-ink)]",
    blue: "bg-[var(--blue-tint)] text-[var(--blue-ink)]"
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-bold ${tones[tone]}`}>{children}</span>;
}

/** The register took the change: from Products and Register Changes. */
export function PriceSentCard({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`sd-float-card w-[200px] ${className}`}>
      <Chip tone="violet">Price sent</Chip>
      <p className="mt-1.5 text-[13px] font-semibold leading-tight text-[var(--ink)]">Coca-Cola 12 pk</p>
      <p className="sd-num text-[18px] font-extrabold leading-tight text-[var(--emerald-ink)]">$12.99</p>
      {/* Sending…, then On the register with the tick drawn (globals.css; still with reduced motion it just says On the register). */}
      <p className="relative mt-1 text-[12px] font-semibold">
        <span className="sd-status-sending absolute inset-0 flex items-center gap-1 text-[var(--muted)] opacity-0">Sending…</span>
        <span className="sd-status-done flex items-center gap-1 text-[var(--emerald-ink)]">
          <Check className="h-3.5 w-3.5" />
          On the register
        </span>
      </p>
    </div>
  );
}

